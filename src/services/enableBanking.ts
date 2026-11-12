import { BankAccount, BankSyncConnection, Transaction } from '../types/finance';
import { detectCategory } from './bankSync';

const SESSION_KEY = 'kofre_eb_session_v1';
const STATE_KEY = 'kofre_eb_state_v1';

export interface EBSession {
  bankName: string;
  validUntil: string;
  connectedAt: string;
  accounts: { uid: string; name: string; iban: string; currency: string }[];
}

async function api<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(path, init);
  const text = await res.text();
  let data: any = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    // resposta não-JSON
  }
  if (!res.ok) {
    const msg =
      (typeof data?.error === 'string' ? data.error : data?.message) || `Erro ${res.status} do servidor.`;
    throw new Error(msg);
  }
  return data as T;
}

export const EnableBanking = {
  getSession(): EBSession | null {
    try {
      const raw = localStorage.getItem(SESSION_KEY);
      return raw ? (JSON.parse(raw) as EBSession) : null;
    } catch {
      return null;
    }
  },

  saveSession(session: EBSession | null) {
    try {
      if (session) localStorage.setItem(SESSION_KEY, JSON.stringify(session));
      else localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  },

  clearSession() {
    try {
      localStorage.removeItem(SESSION_KEY);
    } catch {
      // ignore
    }
  },

  /** Inicia a autorização: guarda o state e redireciona para o banco. */
  async startLinking(bankName: string): Promise<void> {
    const state = crypto.randomUUID();
    localStorage.setItem(STATE_KEY, state);
    const data = await api<{ url?: string }>('/api/enablebanking/auth', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ bankName, state }),
    });
    if (!data.url) throw new Error('O Enable Banking não devolveu o endereço de autorização.');
    window.location.href = data.url;
  },

  /** Se o URL traz o regresso do banco, devolve code/state e limpa o URL. */
  readCallback(): { code: string; state: string | null } | { error: string } | null {
    const params = new URLSearchParams(window.location.search);
    if (params.get('enablebanking_callback') !== 'true') return null;
    const code = params.get('code');
    const state = params.get('state');
    const err = params.get('error_description') || params.get('error');
    window.history.replaceState({}, '', window.location.pathname + '?tab=banks');
    if (err && !code) return { error: err };
    if (!code) return { error: 'O banco não devolveu o código de autorização.' };
    return { code, state };
  },

  async completeLinking(code: string, state: string | null): Promise<EBSession> {
    const expected = localStorage.getItem(STATE_KEY);
    localStorage.removeItem(STATE_KEY);
    if (!expected || expected !== state) {
      throw new Error('Autorização inválida ou expirada (state não coincide). Tenta ligar de novo.');
    }
    const data = await api<any>('/api/enablebanking/sessions', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ code }),
    });
    const accounts = (data.accounts || [])
      .filter((a: any) => a?.uid)
      .map((a: any) => ({
        uid: a.uid as string,
        name: (a.name || a.product || a.details || 'Conta') as string,
        iban: (a.account_id?.iban || '') as string,
        currency: (a.currency || 'EUR') as string,
      }));
    if (accounts.length === 0) throw new Error('A ligação foi autorizada, mas não foram devolvidas contas.');
    const session: EBSession = {
      bankName: data.aspsp?.name || 'Banco',
      validUntil: data.access?.valid_until || new Date(Date.now() + 89 * 86400000).toISOString(),
      connectedAt: new Date().toISOString(),
      accounts,
    };
    localStorage.setItem(SESSION_KEY, JSON.stringify(session));
    return session;
  },

  async fetchBalance(uid: string): Promise<number | null> {
    const data = await api<{ balances?: any[] }>(`/api/enablebanking/accounts/${uid}/balances`);
    const list = data.balances || [];
    const order = ['CLBD', 'ITBD', 'XPCD', 'CLAV', 'ITAV'];
    for (const t of order) {
      const b = list.find((x) => x.balance_type === t);
      if (b?.balance_amount?.amount != null) return parseFloat(b.balance_amount.amount);
    }
    const any = list[0]?.balance_amount?.amount;
    return any != null ? parseFloat(any) : null;
  },

  async fetchTransactions(uid: string, dateFrom: string): Promise<any[]> {
    const out: any[] = [];
    let key: string | undefined;
    for (let page = 0; page < 20; page++) {
      const qs = new URLSearchParams({ date_from: dateFrom });
      if (key) qs.set('continuation_key', key);
      const data = await api<{ transactions?: any[]; continuation_key?: string }>(
        `/api/enablebanking/accounts/${uid}/transactions?${qs}`,
      );
      out.push(...(data.transactions || []));
      key = data.continuation_key || undefined;
      if (!key) break;
    }
    return out;
  },
};

export function sessionToAccounts(session: EBSession, existing: BankAccount[]): BankAccount[] {
  return session.accounts.map((a) => {
    const prev = existing.find((x) => x.externalId === a.uid);
    const masked = a.iban ? `${a.iban.slice(0, 4)} **** ${a.iban.slice(-4)}` : 'Conta ligada';
    return {
      id: prev?.id || `acc-eb-${a.uid.slice(0, 8)}`,
      name: prev?.name || a.name,
      bankName: session.bankName,
      bankId: 'montepio',
      accountNumberMasked: masked,
      balance: prev?.balance ?? 0,
      type: 'checking',
      currency: a.currency,
      color: prev?.color || '#cc0033',
      isLinkedToBank: true,
      lastSyncedAt: prev?.lastSyncedAt,
      externalId: a.uid,
    } as BankAccount;
  });
}

export function sessionToConnection(session: EBSession, lastSync: string): BankSyncConnection {
  return {
    id: 'conn-montepio',
    bankId: 'montepio',
    status: 'connected',
    connectedAt: session.connectedAt,
    expiresAt: session.validUntil,
    lastSync,
    accountsLinkedCount: session.accounts.length,
  };
}

/** Converte movimentos do Enable Banking para o modelo do Kofre. */
export function mapTransactions(raw: any[], accountId: string, uid: string): Transaction[] {
  const seen = new Map<string, number>();
  const result: Transaction[] = [];
  for (const t of raw) {
    if (t.status && t.status !== 'BOOK') continue; // ignora pendentes
    const amount = Math.abs(parseFloat(t.transaction_amount?.amount ?? '0'));
    if (!amount) continue;
    const isIncome = t.credit_debit_indicator === 'CRDT';
    const date = (t.booking_date || t.value_date || t.transaction_date || '').slice(0, 10);
    if (!date) continue;
    const description =
      (Array.isArray(t.remittance_information) ? t.remittance_information.join(' ').trim() : '') ||
      (isIncome ? t.debtor?.name : t.creditor?.name) ||
      t.bank_transaction_code?.description ||
      t.note ||
      'Movimento bancário';

    const baseRef = t.entry_reference || t.transaction_id || `${date}|${isIncome ? '+' : '-'}${amount}|${description}`;
    const n = (seen.get(baseRef) || 0) + 1;
    seen.set(baseRef, n);
    const ref = `EB-${uid}-${baseRef}${n > 1 ? `#${n}` : ''}`;

    const guess = detectCategory(description);
    const categoryId = isIncome
      ? guess === 'salary' || guess === 'transfer'
        ? guess
        : 'other'
      : guess === 'salary'
        ? 'other'
        : guess;

    result.push({
      id: ref,
      description: description.slice(0, 120),
      amount,
      type: isIncome ? 'income' : 'expense',
      categoryId,
      accountId,
      date,
      paymentMethod: 'debit',
      isBankSynced: true,
      bankReference: ref,
    });
  }
  return result;
}
