import { apiFetch } from '../../services/apiFetch';
import React, { useState, useEffect, useMemo } from 'react';
import {
  Plus,
  Upload,
  RefreshCw,
  Pencil,
  Trash2,
  TrendingUp,
  ArrowUpRight,
  ArrowDownRight,
} from 'lucide-react';
import {
  AssetClass,
  InvestmentAccount,
  InvestmentPosition,
} from '../../types/finance';
import {
  ASSET_CLASS_META,
  SUPPORTED_BROKERS,
  Trading212SyncPayload,
  getPortfolioTotals,
  getPositionMetrics,
  mapTrading212SyncResponse,
  parseBrokerCSV,
} from '../../services/investments';
import { BankSymbol, resolveBankId } from '../common/BankSymbol';

interface InvestmentsViewProps {
  accounts: InvestmentAccount[];
  positions: InvestmentPosition[];
  onAddAccount: (acc: Omit<InvestmentAccount, 'id'>) => InvestmentAccount;
  onUpdateAccount: (id: string, patch: Partial<InvestmentAccount>) => void;
  onDeleteAccount: (id: string) => void;
  onAddPosition: (pos: Omit<InvestmentPosition, 'id'>) => void;
  onUpdatePosition: (id: string, patch: Partial<InvestmentPosition>) => void;
  onDeletePosition: (id: string) => void;
  onImportPositions: (accountId: string, imported: InvestmentPosition[], replaceSource?: 'csv' | 'trading212', cashUpdate?: { cashBalance: number; syncedAt: string; currency: string }) => void;
}

const CARD_FINISHES = ['card-obsidian', 'card-forest', 'card-slate'];

export const InvestmentsView: React.FC<InvestmentsViewProps> = ({
  accounts,
  positions,
  onAddAccount,
  onUpdateAccount,
  onDeleteAccount,
  onAddPosition,
  onUpdatePosition,
  onDeletePosition,
  onImportPositions,
}) => {
  const [filterAccountId, setFilterAccountId] = useState<string>('all');
  const [filterClass, setFilterClass] = useState<string>('all');

  // Trading 212 server status
  const [t212Status, setT212Status] = useState<{
    configured: boolean;
    env: 'live' | 'demo';
  }>({ configured: false, env: 'live' });
  const [isSyncingT212, setIsSyncingT212] = useState(false);
  const [statusBanner, setStatusBanner] = useState<{
    ok: boolean;
    text: string;
  } | null>(null);

  // Account Modal
  const [isAccModalOpen, setIsAccModalOpen] = useState(false);
  const [editingAccount, setEditingAccount] = useState<InvestmentAccount | null>(null);
  const [accBrokerId, setAccBrokerId] = useState('trading212');
  const [accName, setAccName] = useState('');
  const [accBrokerName, setAccBrokerName] = useState('Trading 212');
  const [accCash, setAccCash] = useState('0');
  const [accNotes, setAccNotes] = useState('');
  const [confirmDeleteAccId, setConfirmDeleteAccId] = useState<string | null>(null);

  // Position Modal
  const [isPosModalOpen, setIsPosModalOpen] = useState(false);
  const [editingPos, setEditingPos] = useState<InvestmentPosition | null>(null);
  const [posAccountId, setPosAccountId] = useState('');
  const [posSymbol, setPosSymbol] = useState('');
  const [posName, setPosName] = useState('');
  const [posIsin, setPosIsin] = useState('');
  const [posClass, setPosClass] = useState<AssetClass>('etf');
  const [posQuantity, setPosQuantity] = useState('');
  const [posAvgPrice, setPosAvgPrice] = useState('');
  const [posCurPrice, setPosCurPrice] = useState('');

  // Import CSV Modal
  const [isCsvModalOpen, setIsCsvModalOpen] = useState(false);
  const [csvAccountId, setCsvAccountId] = useState('');
  const [csvText, setCsvText] = useState('');
  const [csvReplaceExisting, setCsvReplaceExisting] = useState(false);
  const [csvFeedback, setCsvFeedback] = useState<{ error?: string; ok?: string } | null>(
    null
  );

  useEffect(() => {
    apiFetch('/api/trading212/status')
      .then((r) => r.json())
      .then((data) => {
        setT212Status({
          configured: !!data.configured,
          env: data.env === 'demo' ? 'demo' : 'live',
        });
      })
      .catch(() => setT212Status({ configured: false, env: 'live' }));
  }, []);

  useEffect(() => {
    if (!posAccountId && accounts[0]?.id) setPosAccountId(accounts[0].id);
    if (!csvAccountId && accounts[0]?.id) setCsvAccountId(accounts[0].id);
  }, [accounts, posAccountId, csvAccountId]);

  const formatEuro = (val: number) =>
    new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
    }).format(val);

  const formatSignedEuro = (val: number) => {
    const abs = formatEuro(Math.abs(val));
    if (val > 0.005) return `+${abs}`;
    if (val < -0.005) return `−${abs}`;
    return abs;
  };

  const formatShares = (val: number) =>
    new Intl.NumberFormat('pt-PT', {
      minimumFractionDigits: 0,
      maximumFractionDigits: 4,
    }).format(val);

  const totals = useMemo(
    () => getPortfolioTotals(accounts, positions),
    [accounts, positions]
  );

  // Asset class allocation
  const allocationRows = useMemo(() => {
    const map = new Map<AssetClass, number>();
    for (const pos of positions) {
      const m = getPositionMetrics(pos);
      map.set(pos.assetClass, (map.get(pos.assetClass) || 0) + m.marketValue);
    }

    const rows = Array.from(map.entries())
      .map(([cls, value]) => ({
        key: cls,
        label: ASSET_CLASS_META[cls].plural,
        color: ASSET_CLASS_META[cls].color,
        value,
        pct: totals.totalValue > 0 ? Math.round((value / totals.totalValue) * 100) : 0,
      }))
      .sort((a, b) => b.value - a.value);

    if (totals.cashBalance > 0) {
      rows.push({
        key: 'other' as AssetClass,
        label: 'Liquidez em corretora',
        color: '#6B6860',
        value: totals.cashBalance,
        pct:
          totals.totalValue > 0
            ? Math.round((totals.cashBalance / totals.totalValue) * 100)
            : 0,
      });
    }
    return rows;
  }, [positions, totals.totalValue, totals.cashBalance]);

  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts]
  );

  const filteredPositions = useMemo(() => {
    return positions
      .filter((p) => {
        if (filterAccountId !== 'all' && p.accountId !== filterAccountId) return false;
        if (filterClass !== 'all' && p.assetClass !== filterClass) return false;
        return true;
      })
      .sort((a, b) => getPositionMetrics(b).marketValue - getPositionMetrics(a).marketValue);
  }, [positions, filterAccountId, filterClass]);

  const openCreateAccountModal = (presetBrokerId?: string) => {
    const broker = SUPPORTED_BROKERS.find((b) => b.id === presetBrokerId) || SUPPORTED_BROKERS[0];
    setEditingAccount(null);
    setAccBrokerId(broker.id);
    setAccBrokerName(broker.name);
    setAccName(broker.id === 'manual' ? '' : `${broker.name}`);
    setAccCash('0');
    setAccNotes('');
    setIsAccModalOpen(true);
  };

  const openEditAccountModal = (acc: InvestmentAccount) => {
    setEditingAccount(acc);
    setAccBrokerId(acc.brokerId);
    setAccBrokerName(acc.brokerName);
    setAccName(acc.name);
    setAccCash(String(acc.cashBalance));
    setAccNotes(acc.notes || '');
    setIsAccModalOpen(true);
  };

  const handleSaveAccount = (e: React.FormEvent) => {
    e.preventDefault();
    if (!accName.trim()) return;
    const cashNum = Math.max(0, parseFloat(accCash.replace(',', '.')) || 0);
    const chosen = SUPPORTED_BROKERS.find((b) => b.id === accBrokerId);
    const resolvedBrokerName = accBrokerName.trim() || chosen?.name || 'Corretora';
    const resolvedId = resolveBankId(accBrokerId, resolvedBrokerName);

    if (editingAccount) {
      onUpdateAccount(editingAccount.id, {
        name: accName.trim(),
        brokerId: resolvedId,
        brokerName: resolvedBrokerName,
        cashBalance: cashNum,
        notes: accNotes.trim() || undefined,
      });
    } else {
      onAddAccount({
        name: accName.trim(),
        brokerId: resolvedId,
        brokerName: resolvedBrokerName,
        cashBalance: cashNum,
        currency: 'EUR',
        apiProvider: resolvedId === 'trading212' ? 'trading212' : undefined,
        notes: accNotes.trim() || undefined,
      });
    }
    setIsAccModalOpen(false);
  };

  const openCreatePositionModal = (accountId?: string) => {
    setEditingPos(null);
    setPosAccountId(accountId || accounts[0]?.id || 'new-default');
    setPosSymbol('');
    setPosName('');
    setPosIsin('');
    setPosClass('etf');
    setPosQuantity('');
    setPosAvgPrice('');
    setPosCurPrice('');
    setIsPosModalOpen(true);
  };

  const openEditPositionModal = (pos: InvestmentPosition) => {
    setEditingPos(pos);
    setPosAccountId(pos.accountId);
    setPosSymbol(pos.symbol);
    setPosName(pos.name);
    setPosIsin(pos.isin || '');
    setPosClass(pos.assetClass);
    setPosQuantity(String(pos.quantity));
    setPosAvgPrice(String(pos.averagePrice));
    setPosCurPrice(String(pos.currentPrice));
    setIsPosModalOpen(true);
  };

  const handleSavePosition = (e: React.FormEvent) => {
    e.preventDefault();
    const qty = parseFloat(posQuantity.replace(',', '.'));
    const avg = parseFloat(posAvgPrice.replace(',', '.'));
    const cur = parseFloat(posCurPrice.replace(',', '.'));
    const sym = posSymbol.trim().toUpperCase();
    const nm = posName.trim() || sym;
    if (!sym || Number.isNaN(qty) || qty <= 0) return;

    const safeCur = !Number.isNaN(cur) && cur >= 0 ? cur : !Number.isNaN(avg) ? avg : 0;
    const safeAvg = !Number.isNaN(avg) && avg >= 0 ? avg : safeCur;

    let targetAccountId = posAccountId;
    if (!targetAccountId || targetAccountId === 'new-default') {
      const created = onAddAccount({
        name: 'Carteira Principal',
        brokerId: 'traderepublic',
        brokerName: 'Trade Republic',
        cashBalance: 0,
        currency: 'EUR',
      });
      targetAccountId = created.id;
    }

    if (editingPos) {
      onUpdatePosition(editingPos.id, {
        accountId: targetAccountId,
        symbol: sym,
        name: nm,
        isin: posIsin.trim() || undefined,
        assetClass: posClass,
        quantity: qty,
        averagePrice: safeAvg,
        currentPrice: safeCur,
        unrealizedPnl: undefined, // recalculate dynamically from edited prices
        source: 'manual',
        updatedAt: new Date().toISOString(),
      });
    } else {
      onAddPosition({
        accountId: targetAccountId,
        symbol: sym,
        name: nm,
        isin: posIsin.trim() || undefined,
        assetClass: posClass,
        quantity: qty,
        averagePrice: safeAvg,
        currentPrice: safeCur,
        currency: 'EUR',
        source: 'manual',
        updatedAt: new Date().toISOString(),
      });
    }
    setIsPosModalOpen(false);
  };

  const handleSyncTrading212 = async () => {
    setIsSyncingT212(true);
    setStatusBanner(null);
    try {
      const res = await apiFetch('/api/trading212/sync', { method: 'POST' });
      const data = (await res.json()) as Trading212SyncPayload & { error?: string };
      if (!res.ok) {
        setStatusBanner({
          ok: false,
          text: data.error || `Erro ao sincronizar Trading 212 (${res.status}).`,
        });
        return;
      }

      let t212Account = accounts.find((a) => a.brokerId === 'trading212');
      if (!t212Account) {
        t212Account = onAddAccount({
          name: data.env === 'demo' ? 'Trading 212 (Demo)' : 'Trading 212',
          brokerId: 'trading212',
          brokerName: 'Trading 212',
          cashBalance: 0,
          currency: 'EUR',
          isApiLinked: true,
          apiProvider: 'trading212',
        });
      }

      const mapped = mapTrading212SyncResponse(data, t212Account.id);
      onImportPositions(t212Account.id, mapped.positions, 'trading212', {
        cashBalance: mapped.cashBalance,
        syncedAt: mapped.syncedAt,
        currency: mapped.currency,
      });

      setStatusBanner({
        ok: true,
        text: `Trading 212 sincronizada: ${mapped.positions.length} posições e ${formatEuro(
          mapped.cashBalance
        )} em liquidez.`,
      });
    } catch (err: any) {
      setStatusBanner({
        ok: false,
        text: err?.message || 'Erro de rede ao contactar /api/trading212/sync.',
      });
    } finally {
      setIsSyncingT212(false);
    }
  };

  const handleCsvFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = (ev) => setCsvText((ev.target?.result as string) || '');
    reader.readAsText(file);
  };

  const handleProcessCsvImport = () => {
    let targetId = csvAccountId || accounts[0]?.id;
    if (!targetId) {
      const created = onAddAccount({
        name: 'Trading 212',
        brokerId: 'trading212',
        brokerName: 'Trading 212',
        cashBalance: 0,
        currency: 'EUR',
      });
      targetId = created.id;
    }

    const res = parseBrokerCSV(csvText, targetId);
    if (res.error) {
      setCsvFeedback({ error: res.error });
      return;
    }

    onImportPositions(
      targetId,
      res.positions,
      csvReplaceExisting ? 'csv' : undefined
    );
    setCsvFeedback({
      ok: `${res.positions.length} ${
        res.positions.length === 1 ? 'posição importada' : 'posições importadas'
      } com sucesso.`,
    });

    setTimeout(() => {
      setIsCsvModalOpen(false);
      setCsvText('');
      setCsvFeedback(null);
    }, 1000);
  };

  const isPositivePnl = totals.unrealizedPnl >= 0;

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#141513] dark:text-[#F2EFE9]">
            Investimentos
          </h1>
          <p className="text-sm text-[#6B6860] dark:text-[#9A968C] mt-1">
            ETFs, ações, criptomoedas e corretoras (Trading 212, Trade Republic, DEGIRO) incluídos no teu património total.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {t212Status.configured && (
            <button
              type="button"
              onClick={handleSyncTrading212}
              disabled={isSyncingT212}
              className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#0C6B4D]/40 dark:border-[#34D399]/40 bg-[#0C6B4D]/10 dark:bg-[#34D399]/15 px-3.5 text-xs font-semibold text-[#0C6B4D] dark:text-[#34D399] hover:bg-[#0C6B4D]/15 transition disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncingT212 ? 'animate-spin' : ''}`} />
              <span>{isSyncingT212 ? 'A sincronizar…' : 'Sincronizar Trading 212'}</span>
            </button>
          )}

          <button
            type="button"
            onClick={() => setIsCsvModalOpen(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-3.5 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#FAF9F6] dark:hover:bg-[#1E211F] transition whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5 text-[#0C6B4D] dark:text-[#34D399]" />
            <span>Importar CSV</span>
          </button>

          <button
            type="button"
            onClick={() => openCreateAccountModal()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-3.5 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#FAF9F6] dark:hover:bg-[#1E211F] transition whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5 text-[#0C6B4D] dark:text-[#34D399]" />
            <span>Nova corretora</span>
          </button>

          <button
            type="button"
            onClick={() => openCreatePositionModal()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-4 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5 text-[#34D399] dark:text-[#0C6B4D]" />
            <span>Nova posição</span>
          </button>
        </div>
      </div>

      {statusBanner && (
        <div
          className={`px-4 py-3 rounded-xl border text-xs font-medium ${
            statusBanner.ok
              ? 'bg-[#0C6B4D]/10 dark:bg-[#34D399]/15 border-[#0C6B4D]/25 dark:border-[#34D399]/30 text-[#0C6B4D] dark:text-[#34D399]'
              : 'bg-[#C8372D]/10 dark:bg-rose-400/15 border-[#C8372D]/25 dark:border-rose-400/30 text-[#C8372D] dark:text-rose-300'
          }`}
        >
          {statusBanner.text}
        </div>
      )}

      {/* Portfolio Obsidian Hero */}
      <section className="surface-obsidian bg-obsidian-grid rounded-2xl border border-[#262927] text-[#F5F3EE] overflow-hidden shadow-[0_24px_48px_-24px_rgba(20,21,19,0.35)]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/[0.1]">
            <div>
              <div className="flex items-center justify-between gap-4">
                <p className="text-xs font-medium text-[#B8B4AA]">
                  Carteira total · {positions.length}{' '}
                  {positions.length === 1 ? 'posição' : 'posições'} · {accounts.length}{' '}
                  {accounts.length === 1 ? 'corretora' : 'corretoras'}
                </p>
                <span className="text-xs font-mono text-[#D4AF63]">EUR</span>
              </div>

              <p className="mt-3 font-display text-4xl sm:text-5xl font-semibold tracking-tight text-white tabular-nums">
                {formatEuro(totals.totalValue)}
              </p>

              <div className="mt-6 pt-5 border-t border-white/[0.1] grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-6">
                <div>
                  <span className="text-[11px] font-medium text-[#A39F95] block">
                    Capital investido
                  </span>
                  <p className="mt-1 font-display text-xl font-semibold text-white tabular-nums">
                    {formatEuro(totals.costBasis)}
                  </p>
                  <span className="text-[11px] text-[#8B877E]">Custo médio acumulado</span>
                </div>

                <div className="sm:border-l sm:border-white/[0.08] sm:pl-6">
                  <span className="text-[11px] font-medium text-[#A39F95] block">
                    Mais / menos-valia
                  </span>
                  <p
                    className={`mt-1 font-display text-xl font-semibold tabular-nums flex items-center gap-1 ${
                      isPositivePnl ? 'text-[#34D399]' : 'text-rose-400'
                    }`}
                  >
                    {isPositivePnl ? (
                      <ArrowUpRight className="h-4 w-4 shrink-0" />
                    ) : (
                      <ArrowDownRight className="h-4 w-4 shrink-0" />
                    )}
                    <span>{formatSignedEuro(totals.unrealizedPnl)}</span>
                  </p>
                  <span
                    className={`text-[11px] font-mono tabular-nums ${
                      isPositivePnl ? 'text-[#34D399]' : 'text-rose-400'
                    }`}
                  >
                    {totals.unrealizedPnlPct >= 0 ? '+' : ''}
                    {totals.unrealizedPnlPct.toFixed(2)}% face ao custo
                  </span>
                </div>

                <div className="sm:border-l sm:border-white/[0.08] sm:pl-6">
                  <span className="text-[11px] font-medium text-[#A39F95] block">
                    Liquidez em corretora
                  </span>
                  <p className="mt-1 font-display text-xl font-semibold text-white tabular-nums">
                    {formatEuro(totals.cashBalance)}
                  </p>
                  <span className="text-[11px] text-[#8B877E]">Saldo não investido</span>
                </div>
              </div>
            </div>
          </div>

          {/* Right 5 cols: Asset Class Allocation */}
          <div className="lg:col-span-5 bg-[#0D0F0E] p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between mb-4">
                <h2 className="font-display text-base font-semibold text-white">
                  Alocação da carteira
                </h2>
                <span className="text-xs font-mono text-[#B8B4AA]">% do valor</span>
              </div>

              {allocationRows.length === 0 ? (
                <div className="py-8 text-xs text-[#8B877E] leading-relaxed">
                  Adiciona uma corretora (Trading 212, Trade Republic, DEGIRO) ou importa um extrato CSV para veres a distribuição por classe de ativo.
                </div>
              ) : (
                <>
                  <div className="flex h-3 gap-[2px] overflow-hidden rounded-full bg-white/[0.08]">
                    {allocationRows.map((r) => (
                      <div
                        key={r.label}
                        style={{ flex: Math.max(r.value, 0.01), backgroundColor: r.color }}
                        title={`${r.label}: ${formatEuro(r.value)} (${r.pct}%)`}
                      />
                    ))}
                  </div>

                  <ul className="mt-5 divide-y divide-white/[0.08]">
                    {allocationRows.map((r) => (
                      <li
                        key={r.label}
                        className="py-2.5 flex items-center justify-between gap-3 text-xs"
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <span
                            className="h-2.5 w-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: r.color }}
                          />
                          <span className="text-[#E5E2DA] truncate">{r.label}</span>
                        </div>
                        <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                          <span className="text-[#8B877E]">{r.pct}%</span>
                          <span className="font-semibold text-white">
                            {formatEuro(r.value)}
                          </span>
                        </div>
                      </li>
                    ))}
                  </ul>
                </>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Brokerage Accounts & API Matrix */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">
            Corretoras & Integrações
          </h2>
          <button
            type="button"
            onClick={() => openCreateAccountModal()}
            className="text-xs font-semibold text-[#0C6B4D] dark:text-[#34D399] hover:text-[#084D37] transition inline-flex items-center gap-1"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Adicionar corretora</span>
          </button>
        </div>

        {accounts.length > 0 && (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {accounts.map((acc, idx) => {
              const accPositions = positions.filter((p) => p.accountId === acc.id);
              const accTotals = getPortfolioTotals([acc], accPositions);
              const finishClass = CARD_FINISHES[idx % CARD_FINISHES.length];

              return (
                <div
                  key={acc.id}
                  className={`relative ${finishClass} rounded-2xl border border-black/15 dark:border-white/[0.12] p-6 text-[#F5F3EE] flex flex-col justify-between min-h-[176px] overflow-hidden shadow-[0_14px_30px_-16px_rgba(20,21,19,0.4)]`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <BankSymbol
                        bankId={acc.brokerId}
                        bankName={acc.brokerName}
                        size={32}
                        className="ring-1 ring-white/15 rounded-lg"
                      />
                      <div className="min-w-0">
                        <p className="text-xs text-white/65 truncate">{acc.brokerName}</p>
                        <h3 className="text-base font-semibold text-white mt-0.5 truncate">
                          {acc.name}
                        </h3>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      {acc.brokerId === 'trading212' && t212Status.configured && (
                        <button
                          type="button"
                          onClick={handleSyncTrading212}
                          disabled={isSyncingT212}
                          title="Sincronizar Trading 212"
                          className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/[0.1] transition"
                        >
                          <RefreshCw
                            className={`h-3.5 w-3.5 ${isSyncingT212 ? 'animate-spin' : ''}`}
                          />
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => openEditAccountModal(acc)}
                        title="Editar corretora"
                        className="p-1.5 rounded-lg text-white/70 hover:text-white hover:bg-white/[0.1] transition"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setConfirmDeleteAccId(acc.id)}
                        title="Remover corretora"
                        className="p-1.5 rounded-lg text-white/70 hover:text-rose-300 hover:bg-white/[0.1] transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  {confirmDeleteAccId === acc.id ? (
                    <div className="mt-6 pt-4 border-t border-white/[0.14] flex items-center justify-between gap-2 text-xs">
                      <span className="text-white/80">Remover corretora e posições?</span>
                      <div className="flex items-center gap-2 shrink-0">
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteAccId(null)}
                          className="px-2.5 py-1 rounded-lg bg-white/[0.1] hover:bg-white/[0.16] text-white"
                        >
                          Não
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            onDeleteAccount(acc.id);
                            setConfirmDeleteAccId(null);
                          }}
                          className="px-2.5 py-1 rounded-lg bg-rose-500/80 hover:bg-rose-500 text-white font-semibold"
                        >
                          Remover
                        </button>
                      </div>
                    </div>
                  ) : (
                    <div className="mt-8 flex items-end justify-between gap-3">
                      <div className="min-w-0">
                        <span className="text-xs font-mono text-white/70 block">
                          {accPositions.length}{' '}
                          {accPositions.length === 1 ? 'ativo' : 'ativos'} · liq.{' '}
                          {formatEuro(acc.cashBalance)}
                        </span>
                        <span
                          className={`text-[11px] font-mono tabular-nums ${
                            accTotals.unrealizedPnl >= 0 ? 'text-[#34D399]' : 'text-rose-300'
                          }`}
                        >
                          {formatSignedEuro(accTotals.unrealizedPnl)} (
                          {accTotals.unrealizedPnlPct >= 0 ? '+' : ''}
                          {accTotals.unrealizedPnlPct.toFixed(1)}%)
                        </span>
                      </div>
                      <span className="font-display text-2xl font-semibold text-white tabular-nums shrink-0">
                        {formatEuro(accTotals.totalValue)}
                      </span>
                    </div>
                  )}
                </div>
              );
            })}
          </div>
        )}

        {/* Supported Brokers & Real API Reality Card */}
        <div className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] p-6 space-y-4">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
            <div>
              <h3 className="font-display text-base font-semibold text-[#141513] dark:text-[#F2EFE9]">
                Corretoras suportadas e ligação por API
              </h3>
              <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-0.5">
                A <strong>Trading 212</strong> disponibiliza API pública oficial (configurável no servidor com{' '}
                <code className="font-mono text-[11px]">TRADING212_API_KEY</code> e{' '}
                <code className="font-mono text-[11px]">TRADING212_API_SECRET</code>). A{' '}
                <strong>Trade Republic</strong> não oferece API pública oficial — usa importação CSV ou registo manual.
              </p>
            </div>
            <span
              className={`text-xs font-mono shrink-0 ${
                t212Status.configured
                  ? 'text-[#0C6B4D] dark:text-[#34D399] font-semibold'
                  : 'text-[#6B6860] dark:text-[#9A968C]'
              }`}
            >
              {t212Status.configured
                ? `Trading 212 API ativa (${t212Status.env})`
                : 'Trading 212 API: configurar no servidor'}
            </span>
          </div>

          <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
            {SUPPORTED_BROKERS.map((b) => (
              <button
                key={b.id}
                type="button"
                onClick={() => openCreateAccountModal(b.id)}
                className="flex flex-col justify-between p-3.5 rounded-xl border border-[#E4E0D8] dark:border-white/[0.08] bg-[#FAF9F6] dark:bg-[#101211] hover:border-[#0C6B4D]/45 dark:hover:border-[#34D399]/40 text-left transition min-h-[96px]"
              >
                <div className="flex items-center justify-between gap-2 w-full">
                  <BankSymbol bankId={b.id} bankName={b.name} size={28} />
                  <span className="text-[10px] font-mono text-[#6B6860] dark:text-[#8B877E]">
                    {b.apiSupport === 'official_server' ? 'API + CSV' : 'CSV / Manual'}
                  </span>
                </div>
                <div className="mt-2.5">
                  <span className="text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] block truncate">
                    {b.name}
                  </span>
                  <span className="text-[11px] text-[#6B6860] dark:text-[#9A968C] line-clamp-1 mt-0.5 block">
                    {b.capabilityNote}
                  </span>
                </div>
              </button>
            ))}
          </div>
        </div>
      </section>

      {/* Positions Ledger */}
      <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] overflow-hidden">
        <div className="p-6 border-b border-[#F0EDE5] dark:border-white/[0.08] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">
              Posições em carteira
            </h2>
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-0.5">
              Atualiza o preço atual ou quantidade a qualquer momento para recalcular o teu património.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            {accounts.length > 0 && (
              <select
                value={filterAccountId}
                onChange={(e) => setFilterAccountId(e.target.value)}
                className="h-9 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] focus:outline-none"
              >
                <option value="all">Todas as corretoras</option>
                {accounts.map((a) => (
                  <option key={a.id} value={a.id}>
                    {a.name}
                  </option>
                ))}
              </select>
            )}

            <select
              value={filterClass}
              onChange={(e) => setFilterClass(e.target.value)}
              className="h-9 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] focus:outline-none"
            >
              <option value="all">Todas as classes</option>
              {(Object.keys(ASSET_CLASS_META) as AssetClass[]).map((cls) => (
                <option key={cls} value={cls}>
                  {ASSET_CLASS_META[cls].plural}
                </option>
              ))}
            </select>
          </div>
        </div>

        {filteredPositions.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <TrendingUp className="h-8 w-8 mx-auto text-[#8B877E] mb-3" strokeWidth={1.5} />
            <p className="font-display text-base font-semibold text-[#141513] dark:text-[#F2EFE9]">
              Ainda sem posições registadas
            </p>
            <p className="mt-1.5 text-xs text-[#6B6860] dark:text-[#9A968C] max-w-md mx-auto leading-relaxed">
              Adiciona manualmente um ETF, ação ou criptomoeda, importa o CSV da Trading 212 / Trade Republic ou sincroniza via API.
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2.5">
              <button
                type="button"
                onClick={() => openCreatePositionModal()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-4 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] transition"
              >
                <Plus className="h-3.5 w-3.5 text-[#34D399] dark:text-[#0C6B4D]" />
                <span>Adicionar posição</span>
              </button>
              <button
                type="button"
                onClick={() => setIsCsvModalOpen(true)}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#1A1D1B] px-4 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#F0EDE5] transition"
              >
                <Upload className="h-3.5 w-3.5 text-[#0C6B4D] dark:text-[#34D399]" />
                <span>Importar CSV</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-[#F0EDE5] dark:divide-white/[0.06]">
            {filteredPositions.map((pos) => {
              const m = getPositionMetrics(pos);
              const acc = accountMap.get(pos.accountId);
              const clsMeta = ASSET_CLASS_META[pos.assetClass];
              const isGain = m.pnl >= 0;

              return (
                <div
                  key={pos.id}
                  className="px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 hover:bg-[#FAF9F6] dark:hover:bg-white/[0.02] transition-colors"
                >
                  <div className="flex items-start gap-3.5 min-w-0">
                    {acc ? (
                      <BankSymbol bankId={acc.brokerId} bankName={acc.brokerName} size={32} className="mt-0.5" />
                    ) : (
                      <span
                        className="h-8 w-8 rounded-lg flex items-center justify-center text-xs font-mono font-semibold text-white shrink-0 mt-0.5"
                        style={{ backgroundColor: clsMeta.color }}
                      >
                        {pos.symbol.slice(0, 3)}
                      </span>
                    )}
                    <div className="min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-[#0C6B4D] dark:text-[#34D399]">
                          {pos.symbol}
                        </span>
                        <span className="text-sm font-semibold text-[#141513] dark:text-[#F2EFE9] truncate">
                          {pos.name}
                        </span>
                      </div>
                      <p className="mt-0.5 text-xs text-[#6B6860] dark:text-[#9A968C] font-mono tabular-nums">
                        {clsMeta.label}
                        {acc ? ` · ${acc.name}` : ''}
                        {pos.isin ? ` · ${pos.isin}` : ''}
                        {' · '}
                        {formatShares(pos.quantity)} unid. · médio {formatEuro(pos.averagePrice)} · atual{' '}
                        {formatEuro(pos.currentPrice)}
                      </p>
                    </div>
                  </div>

                  <div className="flex items-center justify-between sm:justify-end gap-4 shrink-0">
                    <div className="text-left sm:text-right font-mono tabular-nums">
                      <p className="text-sm font-semibold text-[#141513] dark:text-[#F2EFE9]">
                        {formatEuro(m.marketValue)}
                      </p>
                      <p
                        className={`text-xs ${
                          isGain
                            ? 'text-[#0C6B4D] dark:text-[#34D399]'
                            : 'text-[#C8372D] dark:text-rose-400'
                        }`}
                      >
                        {formatSignedEuro(m.pnl)} ({m.pnlPct >= 0 ? '+' : ''}
                        {m.pnlPct.toFixed(2)}%)
                      </p>
                    </div>

                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEditPositionModal(pos)}
                        title="Editar posição / preço"
                        className="p-2 rounded-lg text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-white hover:bg-[#EFECE4] dark:hover:bg-white/[0.06] transition"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => onDeletePosition(pos.id)}
                        title="Apagar posição"
                        className="p-2 rounded-lg text-[#6B6860] dark:text-[#9A968C] hover:text-[#C8372D] dark:hover:text-rose-400 hover:bg-[#C8372D]/10 transition"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* Broker Account Modal */}
      {isAccModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141513]/65 dark:bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E4E0D8] dark:border-white/[0.12] bg-white dark:bg-[#151817] p-6 shadow-2xl">
            <h3 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">
              {editingAccount ? 'Editar corretora' : 'Adicionar corretora'}
            </h3>
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-1 mb-5">
              Define a corretora e o saldo em numerário (liquidez ainda não investida).
            </p>

            <form onSubmit={handleSaveAccount} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Corretora / Plataforma
                </label>
                <div className="flex items-center gap-2.5">
                  <BankSymbol bankId={accBrokerId} bankName={accBrokerName} size={34} />
                  <select
                    value={accBrokerId}
                    onChange={(e) => {
                      const next = e.target.value;
                      setAccBrokerId(next);
                      const found = SUPPORTED_BROKERS.find((b) => b.id === next);
                      if (found) {
                        setAccBrokerName(found.name);
                        if (!editingAccount && next !== 'manual') setAccName(found.name);
                      }
                    }}
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] focus:outline-none"
                  >
                    {SUPPORTED_BROKERS.map((b) => (
                      <option key={b.id} value={b.id}>
                        {b.name}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Nome da carteira *
                </label>
                <input
                  type="text"
                  value={accName}
                  onChange={(e) => setAccName(e.target.value)}
                  placeholder="Ex: Trading 212 ETFs, Trade Republic..."
                  className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] focus:outline-none"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Liquidez disponível não investida (€)
                </label>
                <input
                  type="text"
                  value={accCash}
                  onChange={(e) => setAccCash(e.target.value)}
                  placeholder="0.00"
                  className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs font-mono text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] focus:outline-none"
                />
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Notas (opcional)
                </label>
                <input
                  type="text"
                  value={accNotes}
                  onChange={(e) => setAccNotes(e.target.value)}
                  placeholder="Ex: Plano de reforço mensal em VWCE"
                  className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#F0EDE5] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsAccModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-[#6B6860] dark:text-[#9A968C] hover:bg-[#F0EDE5] dark:hover:bg-white/[0.06]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-5 py-2 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926]"
                >
                  {editingAccount ? 'Guardar alterações' : 'Adicionar corretora'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Position Modal */}
      {isPosModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141513]/65 dark:bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl border border-[#E4E0D8] dark:border-white/[0.12] bg-white dark:bg-[#151817] p-6 my-8 shadow-2xl">
            <h3 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">
              {editingPos ? 'Editar posição' : 'Nova posição de investimento'}
            </h3>
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-1 mb-5">
              Regista ou atualiza a quantidade, preço médio de compra e preço atual em euros.
            </p>

            <form onSubmit={handleSavePosition} className="space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                    Corretora
                  </label>
                  <select
                    value={posAccountId}
                    onChange={(e) => setPosAccountId(e.target.value)}
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] focus:outline-none"
                  >
                    {accounts.length === 0 && (
                      <option value="new-default">Criar carteira Trade Republic</option>
                    )}
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                    Classe de ativo
                  </label>
                  <select
                    value={posClass}
                    onChange={(e) => setPosClass(e.target.value as AssetClass)}
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] focus:outline-none"
                  >
                    {(Object.keys(ASSET_CLASS_META) as AssetClass[]).map((cls) => (
                      <option key={cls} value={cls}>
                        {ASSET_CLASS_META[cls].label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                    Ticker / Símbolo *
                  </label>
                  <input
                    type="text"
                    value={posSymbol}
                    onChange={(e) => setPosSymbol(e.target.value)}
                    placeholder="Ex: VWCE, AAPL, BTC"
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs font-mono uppercase text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] focus:outline-none"
                    required
                  />
                </div>
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                    Nome do ativo
                  </label>
                  <input
                    type="text"
                    value={posName}
                    onChange={(e) => setPosName(e.target.value)}
                    placeholder="Ex: Vanguard FTSE All-World UCITS ETF"
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                    Quantidade *
                  </label>
                  <input
                    type="text"
                    value={posQuantity}
                    onChange={(e) => setPosQuantity(e.target.value)}
                    placeholder="Ex: 12.5"
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs font-mono text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] focus:outline-none"
                    required
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                    Preço médio (€)
                  </label>
                  <input
                    type="text"
                    value={posAvgPrice}
                    onChange={(e) => setPosAvgPrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs font-mono text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                    Preço atual (€) *
                  </label>
                  <input
                    type="text"
                    value={posCurPrice}
                    onChange={(e) => setPosCurPrice(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs font-mono text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] focus:outline-none"
                    required
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  ISIN (opcional)
                </label>
                <input
                  type="text"
                  value={posIsin}
                  onChange={(e) => setPosIsin(e.target.value)}
                  placeholder="Ex: IE00BK5BQT80"
                  className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs font-mono uppercase text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#F0EDE5] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsPosModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-[#6B6860] dark:text-[#9A968C] hover:bg-[#F0EDE5] dark:hover:bg-white/[0.06]"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-5 py-2 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926]"
                >
                  {editingPos ? 'Guardar posição' : 'Adicionar posição'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Import Broker CSV Modal */}
      {isCsvModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141513]/65 dark:bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl border border-[#E4E0D8] dark:border-white/[0.12] bg-white dark:bg-[#151817] p-6 my-8 shadow-2xl">
            <h3 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">
              Importar CSV de corretora
            </h3>
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-1 mb-5">
              Compatível com o histórico exportado da <strong>Trading 212</strong> ou tabelas CSV com Ticker, Nome, Quantidade e Preço (ex.: Trade Republic / DEGIRO).
            </p>

            {csvFeedback?.error && (
              <div className="mb-4 p-3 rounded-xl bg-[#C8372D]/10 dark:bg-rose-400/15 border border-[#C8372D]/20 text-xs text-[#C8372D] dark:text-rose-300 font-medium">
                {csvFeedback.error}
              </div>
            )}

            {csvFeedback?.ok && (
              <div className="mb-4 p-3 rounded-xl bg-[#0C6B4D]/10 dark:bg-[#34D399]/15 border border-[#0C6B4D]/25 text-xs text-[#0C6B4D] dark:text-[#34D399] font-medium">
                {csvFeedback.ok}
              </div>
            )}

            <div className="space-y-4">
              {accounts.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                    Associar à corretora
                  </label>
                  <select
                    value={csvAccountId}
                    onChange={(e) => setCsvAccountId(e.target.value)}
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] focus:outline-none"
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="flex flex-col items-center justify-center p-6 border border-dashed border-[#C5BFB2] dark:border-white/[0.2] hover:border-[#0C6B4D] dark:hover:border-[#34D399] rounded-xl cursor-pointer bg-[#FAF9F6] dark:bg-[#0D0F0E] transition">
                  <Upload className="h-6 w-6 text-[#6B6860] dark:text-[#9A968C] mb-2" />
                  <span className="text-xs font-semibold text-[#141513] dark:text-[#F2EFE9]">
                    Selecionar ficheiro CSV
                  </span>
                  <span className="text-[11px] text-[#6B6860] dark:text-[#9A968C] mt-1">
                    Exportação Trading 212 ou CSV padrão
                  </span>
                  <input
                    type="file"
                    accept=".csv,.txt"
                    onChange={handleCsvFileUpload}
                    className="hidden"
                  />
                </label>
              </div>

              <label className="flex items-center gap-2 text-xs text-[#3E3C37] dark:text-[#D5D1C8] cursor-pointer">
                <input
                  type="checkbox"
                  checked={csvReplaceExisting}
                  onChange={(e) => setCsvReplaceExisting(e.target.checked)}
                  className="rounded border-[#DCD7CD] text-[#0C6B4D] focus:ring-[#0C6B4D]"
                />
                <span>Substituir posições anteriores importadas por CSV nesta corretora</span>
              </label>

              {csvText && (
                <pre className="max-h-28 overflow-y-auto p-3 bg-[#FAF9F6] dark:bg-[#0D0F0E] rounded-xl text-[11px] font-mono text-[#5A5750] dark:text-[#9A968C] border border-[#E4E0D8] dark:border-white/[0.08]">
                  {csvText.slice(0, 400)}
                </pre>
              )}

              <div className="flex items-center justify-end gap-2.5 pt-3 border-t border-[#F0EDE5] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsCsvModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-[#6B6860] dark:text-[#9A968C] hover:bg-[#F0EDE5] dark:hover:bg-white/[0.06]"
                >
                  Fechar
                </button>
                <button
                  type="button"
                  onClick={handleProcessCsvImport}
                  disabled={!csvText}
                  className="rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-5 py-2 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] disabled:opacity-40"
                >
                  Importar posições
                </button>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
