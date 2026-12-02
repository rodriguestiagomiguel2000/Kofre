import { apiFetch } from './apiFetch';
import { BankAccount, BankSyncConnection, Budget, CategoryRule, InvestmentAccount, InvestmentPosition, SavingsAccount, Transaction, TransactionCategory } from '../types/finance';
import type { EBSession } from './enableBanking';

export interface Snapshot {
  bankAccounts: BankAccount[];
  savingsAccounts: SavingsAccount[];
  transactions: Transaction[];
  budgets: Budget[];
  connections: BankSyncConnection[];
  rules: CategoryRule[];
  customCategories: TransactionCategory[];
  investmentAccounts: InvestmentAccount[];
  investmentPositions: InvestmentPosition[];
  ebSession: EBSession | null;
}

const META_KEY = 'kofre_sync_meta_v1';

/** Constrói sempre o snapshot com a mesma ordem de chaves (o hash depende disso). */
export function makeSnapshot(s: Partial<Snapshot>): Snapshot {
  return {
    bankAccounts: s.bankAccounts ?? [],
    savingsAccounts: s.savingsAccounts ?? [],
    transactions: s.transactions ?? [],
    budgets: s.budgets ?? [],
    connections: s.connections ?? [],
    rules: s.rules ?? [],
    customCategories: s.customCategories ?? [],
    investmentAccounts: s.investmentAccounts ?? [],
    investmentPositions: s.investmentPositions ?? [],
    ebSession: s.ebSession ?? null,
  };
}

export function isEmpty(s: Snapshot): boolean {
  return (
    s.bankAccounts.length === 0 &&
    s.savingsAccounts.length === 0 &&
    s.transactions.length === 0 &&
    s.budgets.length === 0 &&
    s.connections.length === 0 &&
    (s.investmentAccounts?.length ?? 0) === 0 &&
    (s.investmentPositions?.length ?? 0) === 0
  );
}

export function hashSnapshot(s: Snapshot): string {
  const str = JSON.stringify(s);
  let h = 0x811c9dc5;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return `${str.length}:${(h >>> 0).toString(16)}`;
}

function byId<T extends { id: string }>(remote: T[], local: T[]): T[] {
  const map = new Map<string, T>();
  for (const r of remote) map.set(r.id, r);
  for (const l of local) map.set(l.id, l);
  return [...map.values()];
}

/** Junta dois estados sem perder nada acrescentado em qualquer dos lados. */
export function mergeSnapshots(remote: Snapshot, local: Snapshot): Snapshot {
  const transactions = byId(remote.transactions, local.transactions).sort((a, b) =>
    a.date < b.date ? 1 : a.date > b.date ? -1 : 0,
  );

  const conns = new Map<string, BankSyncConnection>();
  for (const c of [...remote.connections, ...local.connections]) {
    const prev = conns.get(c.bankId);
    if (!prev || c.lastSync >= prev.lastSync) conns.set(c.bankId, c);
  }

  let ebSession = remote.ebSession;
  if (local.ebSession && (!ebSession || local.ebSession.connectedAt >= ebSession.connectedAt)) {
    ebSession = local.ebSession;
  }

  return makeSnapshot({
    bankAccounts: byId(remote.bankAccounts, local.bankAccounts),
    savingsAccounts: byId(remote.savingsAccounts, local.savingsAccounts),
    transactions,
    budgets: byId(remote.budgets, local.budgets),
    connections: [...conns.values()],
    rules: byId(remote.rules ?? [], local.rules ?? []),
    customCategories: byId(remote.customCategories ?? [], local.customCategories ?? []),
    investmentAccounts: byId(remote.investmentAccounts ?? [], local.investmentAccounts ?? []),
    investmentPositions: byId(remote.investmentPositions ?? [], local.investmentPositions ?? []),
    ebSession,
  });
}

export interface SyncMeta {
  version: number;
  hash: string;
}

export const CloudSync = {
  getMeta(): SyncMeta {
    try {
      const raw = localStorage.getItem(META_KEY);
      if (raw) return JSON.parse(raw) as SyncMeta;
    } catch {
      // ignore
    }
    return { version: 0, hash: '' };
  },

  setMeta(meta: SyncMeta) {
    try {
      localStorage.setItem(META_KEY, JSON.stringify(meta));
    } catch {
      // ignore
    }
  },

  async pull(): Promise<{ version: number; data: Snapshot | null }> {
    const res = await apiFetch('/api/state', { headers: { Accept: 'application/json' } });
    if (!res.ok) throw new Error(`Servidor respondeu ${res.status}`);
    const json = await res.json();
    return { version: json.version ?? 0, data: json.data ? makeSnapshot(json.data) : null };
  },

  async push(
    baseVersion: number,
    data: Snapshot,
  ): Promise<{ ok: true; version: number } | { ok: false; version: number; data: Snapshot | null }> {
    const res = await apiFetch('/api/state', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ baseVersion, data }),
    });
    if (res.status === 409) {
      const json = await res.json();
      return { ok: false, version: json.version ?? 0, data: json.data ? makeSnapshot(json.data) : null };
    }
    if (!res.ok) throw new Error(`Servidor respondeu ${res.status}`);
    const json = await res.json();
    return { ok: true, version: json.version };
  },
};
