import React, { useMemo } from 'react';
import {
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeftRight,
  Plus,
  ChevronRight,
  Upload,
  PiggyBank,
} from 'lucide-react';
import { BankAccount, SavingsAccount, Transaction, TransactionCategory, Budget, InvestmentAccount, InvestmentPosition } from '../../types/finance';
import { SpendingInsights } from './SpendingInsights';
import { BankSymbol } from '../common/BankSymbol';
import { getPortfolioTotals, getPositionMetrics } from '../../services/investments';

interface OverviewProps {
  bankAccounts: BankAccount[];
  savingsAccounts: SavingsAccount[];
  investmentAccounts: InvestmentAccount[];
  investmentPositions: InvestmentPosition[];
  transactions: Transaction[];
  categories: TransactionCategory[];
  budgets: Budget[];
  onOpenNewTransaction: (type?: 'expense' | 'income' | 'transfer') => void;
  onOpenTransferToSavings: (savingsId?: string) => void;
  onOpenNewSavings: () => void;
  onOpenNewAccount: () => void;
  onNavigateToTab: (tab: string) => void;
}

const CARD_FINISHES = ['card-obsidian', 'card-forest', 'card-slate'];

export const Overview: React.FC<OverviewProps> = ({
  bankAccounts,
  savingsAccounts,
  investmentAccounts,
  investmentPositions,
  transactions,
  categories,
  onOpenNewTransaction,
  onOpenTransferToSavings,
  onOpenNewSavings,
  onOpenNewAccount,
  onNavigateToTab,
}) => {
  const totalCheckingBalance = bankAccounts.reduce((sum, acc) => sum + acc.balance, 0);
  const totalSavingsBalance = savingsAccounts.reduce((sum, acc) => sum + acc.currentAmount, 0);
  const portfolioTotals = useMemo(
    () => getPortfolioTotals(investmentAccounts, investmentPositions),
    [investmentAccounts, investmentPositions]
  );
  const netWorth = totalCheckingBalance + totalSavingsBalance + portfolioTotals.totalValue;

  const now = new Date();
  const currentMonthStr = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const currentMonthTransactions = transactions.filter((t) => t.date.startsWith(currentMonthStr));

  const monthIncome = currentMonthTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const monthExpenses = currentMonthTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const monthNetFlow = monthIncome - monthExpenses;

  // Real 14-day daily activity volume for dual SVG telemetry bars
  const dailyActivity = useMemo(() => {
    const days: { date: string; income: number; expense: number }[] = [];
    for (let i = 13; i >= 0; i--) {
      const d = new Date(Date.now() - i * 86400000).toISOString().split('T')[0];
      const dayTxs = transactions.filter((t) => t.date === d);
      days.push({
        date: d,
        income: dayTxs.filter((t) => t.type === 'income').reduce((s, t) => s + t.amount, 0),
        expense: dayTxs.filter((t) => t.type === 'expense').reduce((s, t) => s + t.amount, 0),
      });
    }
    const maxVal = Math.max(1, ...days.map((d) => Math.max(d.income, d.expense)));
    return { days, maxVal, hasData: transactions.length > 0 };
  }, [transactions]);

  const formatEuro = (val: number) =>
    new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
    }).format(val);

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const recentTransactions = [...transactions]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 7);

  return (
    <div className="space-y-10 pb-12">
      {/* 1. Signature Obsidian Vault Hero */}
      <section className="relative bg-[#131514] surface-obsidian bg-obsidian-grid rounded-2xl border border-[#262927] text-[#F5F3EE] overflow-hidden shadow-[0_24px_48px_-24px_rgba(20,21,19,0.35)]">
        <div className="grid grid-cols-1 lg:grid-cols-12">
          {/* Left 7 cols: Patrimony Readout & Tactical Actions */}
          <div className="lg:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-between border-b lg:border-b-0 lg:border-r border-white/[0.1]">
            <div>
              <div className="flex items-center justify-between gap-4">
                <p className="text-xs font-medium text-[#B8B4AA]">
                  Saldo à ordem · {bankAccounts.length} {bankAccounts.length === 1 ? 'conta' : 'contas'}
                </p>
                <span className="text-xs font-mono text-[#D4AF63]">EUR</span>
              </div>

              <h1 className="mt-3 font-display text-4xl sm:text-5xl lg:text-[3.75rem] leading-[1.04] font-semibold tracking-tight text-white tabular-nums">
                {formatEuro(totalCheckingBalance)}
              </h1>

              <div className="mt-6 pt-5 border-t border-white/[0.1] grid grid-cols-1 sm:grid-cols-3 gap-4 sm:gap-5">
                <div>
                  <span className="text-[11px] font-medium text-[#A39F95] block">
                    Património líquido total
                  </span>
                  <p className="mt-1 font-display text-xl sm:text-2xl font-semibold text-white tabular-nums">
                    {formatEuro(netWorth)}
                  </p>
                  <span className="text-[11px] text-[#8B877E]">À ordem + Poupanças + Invest.</span>
                </div>

                <div className="sm:border-l sm:border-white/[0.08] sm:pl-5">
                  <span className="text-[11px] font-medium text-[#A39F95] block">
                    Poupanças · {savingsAccounts.length} {savingsAccounts.length === 1 ? 'cofre' : 'cofres'}
                  </span>
                  <p className="mt-1 font-display text-xl sm:text-2xl font-semibold text-[#34D399] tabular-nums">
                    {formatEuro(totalSavingsBalance)}
                  </p>
                  <span className="text-[11px] text-[#8B877E]">Capital guardado</span>
                </div>

                <button
                  type="button"
                  onClick={() => onNavigateToTab('investments')}
                  className="text-left sm:border-l sm:border-white/[0.08] sm:pl-5 group focus:outline-none"
                >
                  <span className="text-[11px] font-medium text-[#A39F95] group-hover:text-white transition block">
                    Investimentos · {investmentPositions.length} {investmentPositions.length === 1 ? 'ativo' : 'ativos'}
                  </span>
                  <p className="mt-1 font-display text-xl sm:text-2xl font-semibold text-[#D4AF63] tabular-nums">
                    {formatEuro(portfolioTotals.totalValue)}
                  </p>
                  <span className="text-[11px] font-mono text-[#8B877E] tabular-nums">
                    {investmentPositions.length > 0
                      ? `${portfolioTotals.unrealizedPnl >= 0 ? '+' : '−'}${formatEuro(Math.abs(portfolioTotals.unrealizedPnl))} (${portfolioTotals.unrealizedPnlPct >= 0 ? '+' : ''}${portfolioTotals.unrealizedPnlPct.toFixed(1)}%)`
                      : 'Gerir carteira'}
                  </span>
                </button>
              </div>
            </div>

            {/* Tactical Action Strip */}
            <div className="mt-8 pt-6 border-t border-white/[0.1] flex flex-wrap items-center gap-2.5">
              <button
                onClick={() => onOpenNewTransaction('expense')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.16] bg-white/[0.08] px-3.5 text-xs font-medium text-[#F5F3EE] hover:bg-white/[0.14] transition whitespace-nowrap shrink-0"
              >
                <ArrowUpRight className="h-3.5 w-3.5 text-rose-400" />
                <span>Nova despesa</span>
              </button>
              <button
                onClick={() => onOpenNewTransaction('income')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.16] bg-white/[0.08] px-3.5 text-xs font-medium text-[#F5F3EE] hover:bg-white/[0.14] transition whitespace-nowrap shrink-0"
              >
                <ArrowDownRight className="h-3.5 w-3.5 text-[#34D399]" />
                <span>Nova receita</span>
              </button>
              <button
                onClick={() => onOpenTransferToSavings()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-white/[0.16] bg-white/[0.08] px-3.5 text-xs font-medium text-[#F5F3EE] hover:bg-white/[0.14] transition whitespace-nowrap shrink-0"
              >
                <ArrowLeftRight className="h-3.5 w-3.5 text-[#B8B4AA]" />
                <span>Transferir</span>
              </button>
              <button
                onClick={() => onNavigateToTab('banks')}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#34D399] px-4 text-xs font-bold text-[#09120E] hover:bg-[#52E0AC] transition whitespace-nowrap shrink-0"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Importar CSV</span>
              </button>
            </div>
          </div>

          {/* Right 5 cols: Monthly Flow & 14-Day Telemetry */}
          <div className="lg:col-span-5 bg-[#0D0F0E] p-6 sm:p-8 lg:p-10 flex flex-col justify-between">
            <div>
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-semibold text-white">Fluxo mensal</h2>
                <span className="text-xs text-[#B8B4AA] capitalize">
                  {new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric' }).format(now)}
                </span>
              </div>

              {/* 14-Day Activity Telemetry */}
              <div className="mt-5">
                <div className="flex items-center justify-between text-[11px] text-[#A39F95] mb-2">
                  <span>Atividade diária (14 dias)</span>
                  <span className="font-mono">{currentMonthTransactions.length} mov.</span>
                </div>
                <div className="h-16 flex items-end gap-1.5 pt-2 border-b border-white/[0.1] pb-1.5">
                  {dailyActivity.days.map((d) => {
                    const incomePct = dailyActivity.hasData ? Math.round((d.income / dailyActivity.maxVal) * 100) : 0;
                    const expensePct = dailyActivity.hasData ? Math.round((d.expense / dailyActivity.maxVal) * 100) : 0;
                    const heightPct = Math.max(incomePct, expensePct);
                    const isNetPositive = d.income >= d.expense && d.income > 0;
                    return (
                      <div
                        key={d.date}
                        title={`${d.date}: +${formatEuro(d.income)} / -${formatEuro(d.expense)}`}
                        className="flex-1 h-full flex items-end"
                      >
                        <div
                          className={`w-full rounded-t-[2px] transition-all duration-300 ${
                            heightPct === 0
                              ? 'bg-white/[0.1] h-[3px]'
                              : isNetPositive
                              ? 'bg-[#34D399]'
                              : 'bg-rose-400'
                          }`}
                          style={heightPct > 0 ? { height: `${Math.max(12, heightPct)}%` } : undefined}
                        />
                      </div>
                    );
                  })}
                </div>
              </div>
            </div>

            <div className="mt-6 divide-y divide-white/[0.08]">
              <div className="flex items-center justify-between py-2.5">
                <span className="text-xs text-[#A39F95]">Entradas</span>
                <span className="text-sm font-medium text-[#34D399] font-mono tabular-nums">
                  +{formatEuro(monthIncome)}
                </span>
              </div>
              <div className="flex items-center justify-between py-2.5">
                <span className="text-xs text-[#A39F95]">Saídas</span>
                <span className="text-sm font-medium text-rose-400 font-mono tabular-nums">
                  -{formatEuro(monthExpenses)}
                </span>
              </div>
              <div className="flex items-center justify-between pt-3">
                <span className="text-xs font-medium text-white">Balanço líquido</span>
                <span
                  className={`font-display text-lg font-semibold tabular-nums ${
                    monthNetFlow >= 0 ? 'text-[#34D399]' : 'text-rose-400'
                  }`}
                >
                  {monthNetFlow >= 0 ? '+' : ''}
                  {formatEuro(monthNetFlow)}
                </span>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Spending Insights (Daily Spend & Category Distribution) */}
      <SpendingInsights transactions={transactions} categories={categories} />

      {/* 2. Physical-Grade Bank Cards Showcase */}
      <section className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">Contas bancárias</h2>
          <button
            onClick={onOpenNewAccount}
            className="text-xs font-semibold text-[#0C6B4D] dark:text-[#34D399] hover:text-[#084D37] dark:hover:text-[#52E0AC] transition inline-flex items-center gap-1 whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Adicionar conta</span>
          </button>
        </div>

        {bankAccounts.length === 0 ? (
          <div className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] grid grid-cols-1 md:grid-cols-12 overflow-hidden">
            {/* Wireframe Card Studio Blueprint */}
            <div className="md:col-span-5 p-8 border-b md:border-b-0 md:border-r border-[#E4E0D8] dark:border-white/[0.08] flex items-center justify-center bg-stone-grid">
              <div className="w-full max-w-[290px] aspect-[1.65/1] rounded-2xl border border-dashed border-[#C5BFB2] dark:border-white/[0.2] bg-[#FAF9F6]/90 dark:bg-[#191C1A]/90 p-5 flex flex-col justify-between">
                <div className="flex items-center justify-between">
                  <svg width="28" height="20" viewBox="0 0 28 20" fill="none" aria-hidden="true" className="text-[#8B877E] dark:text-[#9A968C]">
                    <rect x="0.75" y="0.75" width="26.5" height="18.5" rx="3.25" stroke="currentColor" strokeWidth="1.2" />
                    <path d="M9 1V19M19 1V19M1 10H9M19 10H27" stroke="currentColor" strokeWidth="1" strokeOpacity="0.6" />
                  </svg>
                  <span className="text-[11px] font-mono text-[#7A766D] dark:text-[#9A968C]">EUR</span>
                </div>
                <div>
                  <p className="text-xs font-mono text-[#8B877E] dark:text-[#8B877E]">PT50 ···· ····</p>
                  <p className="mt-1 font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9] tabular-nums">
                    0,00 €
                  </p>
                </div>
              </div>
            </div>

            {/* Inviting Setup CTA */}
            <div className="md:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
              <h3 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">
                Adiciona a tua primeira conta
              </h3>
              <p className="mt-2 text-sm text-[#6B6860] dark:text-[#9A968C] max-w-md leading-relaxed">
                Regista o saldo inicial manualmente ou importa o extrato CSV do teu banco (CGD, Millennium, ActivoBank, Santander, Revolut) para acompanhar cada movimento.
              </p>
              <div className="mt-6 flex flex-wrap items-center gap-3">
                <button
                  onClick={onOpenNewAccount}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-5 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition whitespace-nowrap shrink-0"
                >
                  <Plus className="h-3.5 w-3.5 text-[#34D399] dark:text-[#0C6B4D]" />
                  <span>Adicionar conta</span>
                </button>
                <button
                  onClick={() => onNavigateToTab('banks')}
                  className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#1A1D1B] px-4 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#F0EDE5] dark:hover:bg-[#222623] transition whitespace-nowrap shrink-0"
                >
                  <Upload className="h-3.5 w-3.5 text-[#0C6B4D] dark:text-[#34D399]" />
                  <span>Importar extrato CSV</span>
                </button>
              </div>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-5">
            {bankAccounts.map((acc, idx) => {
              const finishClass = CARD_FINISHES[idx % CARD_FINISHES.length];
              return (
                <div
                  key={acc.id}
                  className={`relative ${finishClass} rounded-2xl border border-black/15 dark:border-white/[0.12] p-6 text-[#F5F3EE] flex flex-col justify-between min-h-[176px] overflow-hidden shadow-[0_14px_30px_-16px_rgba(20,21,19,0.4)]`}
                >
                  {/* Subtle Guilloché Curve Motif */}
                  <svg
                    className="pointer-events-none absolute -right-10 -bottom-10 h-44 w-44 text-white/[0.06]"
                    viewBox="0 0 200 200"
                    fill="none"
                    aria-hidden="true"
                  >
                    <circle cx="100" cy="100" r="85" stroke="currentColor" strokeWidth="1" />
                    <circle cx="100" cy="100" r="65" stroke="currentColor" strokeWidth="1" />
                    <circle cx="100" cy="100" r="45" stroke="currentColor" strokeWidth="1" />
                  </svg>

                  <div className="relative flex items-start justify-between gap-3">
                    <div className="flex items-center gap-2.5 min-w-0">
                      <BankSymbol bankId={acc.bankId} bankName={acc.bankName} size={30} className="ring-1 ring-white/15 rounded-lg" />
                      <div className="min-w-0">
                        <p className="text-xs text-white/65 truncate">{acc.bankName}</p>
                        <h3 className="text-base font-semibold text-white mt-0.5 truncate">
                          {acc.name}
                        </h3>
                      </div>
                    </div>
                    <svg width="28" height="20" viewBox="0 0 28 20" fill="none" aria-hidden="true" className="text-[#D4AF63]/80 shrink-0">
                      <rect x="0.75" y="0.75" width="26.5" height="18.5" rx="3.25" stroke="currentColor" strokeWidth="1.2" />
                      <path d="M9 1V19M19 1V19M1 10H9M19 10H27" stroke="currentColor" strokeWidth="1" strokeOpacity="0.65" />
                    </svg>
                  </div>

                  <div className="relative mt-8 flex items-end justify-between gap-3">
                    <span className="text-xs font-mono text-white/60 truncate">
                      {acc.accountNumberMasked}
                    </span>
                    <span className="font-display text-2xl font-semibold text-white tabular-nums shrink-0">
                      {formatEuro(acc.balance)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>

      {/* 3. Asymmetric Ledger & Savings Workspace */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start">
        {/* Recent Movements Ledger */}
        <section className="lg:col-span-7 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">Últimos movimentos</h2>
            {transactions.length > 0 && (
              <button
                onClick={() => onNavigateToTab('transactions')}
                className="text-xs font-semibold text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9] transition inline-flex items-center gap-0.5"
              >
                <span>Ver todos ({transactions.length})</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            )}
          </div>

          {recentTransactions.length === 0 ? (
            <div className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] px-6 py-12 text-center">
              <p className="font-display text-base font-semibold text-[#141513] dark:text-[#F2EFE9]">Sem movimentos registados</p>
              <p className="mt-1.5 text-xs text-[#6B6860] dark:text-[#9A968C] max-w-sm mx-auto leading-relaxed">
                Regista manualmente uma despesa ou importa um extrato CSV para veres o histórico.
              </p>
              <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                <button
                  onClick={() => onOpenNewTransaction('expense')}
                  className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-4 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition"
                >
                  <Plus className="h-3.5 w-3.5 text-[#34D399] dark:text-[#0C6B4D]" />
                  <span>Registar movimento</span>
                </button>
              </div>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] divide-y divide-[#F0EDE5] dark:divide-white/[0.06]">
              {recentTransactions.map((tx) => {
                const cat = categoryMap.get(tx.categoryId);
                const isIncome = tx.type === 'income';
                const isTransfer = tx.type === 'transfer';

                return (
                  <div
                    key={tx.id}
                    className="flex items-center justify-between gap-4 px-5 py-3.5 hover:bg-[#FAF9F6] dark:hover:bg-white/[0.03] transition-colors"
                  >
                    <div className="flex items-center gap-3.5 min-w-0">
                      <span
                        className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                          isIncome
                            ? 'bg-[#0C6B4D]/10 dark:bg-[#34D399]/15 text-[#0C6B4D] dark:text-[#34D399]'
                            : isTransfer
                            ? 'bg-[#EFECE4] dark:bg-white/[0.08] text-[#5A5750] dark:text-[#B8B4AA]'
                            : 'bg-[#C8372D]/10 dark:bg-rose-400/15 text-[#C8372D] dark:text-rose-400'
                        }`}
                      >
                        {isIncome ? (
                          <ArrowDownRight className="h-4 w-4" />
                        ) : isTransfer ? (
                          <ArrowLeftRight className="h-4 w-4" />
                        ) : (
                          <ArrowUpRight className="h-4 w-4" />
                        )}
                      </span>
                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#141513] dark:text-[#F2EFE9] truncate">{tx.description}</p>
                        <div className="mt-0.5 flex items-center gap-1.5 text-xs text-[#6B6860] dark:text-[#9A968C]">
                          <span className="truncate">{cat?.name || 'Geral'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="shrink-0">
                            {new Intl.DateTimeFormat('pt-PT', {
                              day: 'numeric',
                              month: 'short',
                            }).format(new Date(tx.date))}
                          </span>
                        </div>
                      </div>
                    </div>

                    <span
                      className={`text-sm font-semibold font-mono tabular-nums shrink-0 ${
                        isIncome
                          ? 'text-[#0C6B4D] dark:text-[#34D399]'
                          : isTransfer
                          ? 'text-[#5A5750] dark:text-[#B8B4AA]'
                          : 'text-[#141513] dark:text-[#F2EFE9]'
                      }`}
                    >
                      {isIncome ? '+' : isTransfer ? '' : '-'}
                      {formatEuro(tx.amount)}
                    </span>
                  </div>
                );
              })}
            </div>
          )}
        </section>

        {/* Savings Vaults with Concentric Radial Rings */}
        <section className="lg:col-span-5 space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">Cofres de poupança</h2>
            <div className="flex items-center gap-3">
              <button
                onClick={onOpenNewSavings}
                className="text-xs font-semibold text-[#0C6B4D] dark:text-[#34D399] hover:text-[#084D37] dark:hover:text-[#52E0AC] transition inline-flex items-center gap-1"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>Nova</span>
              </button>
              {savingsAccounts.length > 0 && (
                <button
                  onClick={() => onNavigateToTab('savings')}
                  className="text-xs font-semibold text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9] transition inline-flex items-center gap-0.5"
                >
                  <span>Gerir</span>
                  <ChevronRight className="h-3.5 w-3.5" />
                </button>
              )}
            </div>
          </div>

          {savingsAccounts.length === 0 ? (
            <div className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] px-6 py-12 text-center">
              <p className="font-display text-base font-semibold text-[#141513] dark:text-[#F2EFE9]">Sem cofres de poupança</p>
              <p className="mt-1.5 text-xs text-[#6B6860] dark:text-[#9A968C] max-w-xs mx-auto leading-relaxed">
                Cria um objetivo para fundo de emergência, férias ou habitação.
              </p>
              <button
                onClick={onOpenNewSavings}
                className="mt-5 inline-flex h-9 items-center rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#1A1D1B] px-4 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#F0EDE5] dark:hover:bg-[#222623] transition"
              >
                Criar primeira poupança
              </button>
            </div>
          ) : (
            <div className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] divide-y divide-[#F0EDE5] dark:divide-white/[0.06]">
              {savingsAccounts.map((sav) => {
                const hasGoal = sav.targetAmount > 0;
                const percent = hasGoal
                  ? Math.min(100, Math.round((sav.currentAmount / sav.targetAmount) * 100))
                  : 0;
                const radius = 19;
                const circumference = 2 * Math.PI * radius;
                const strokeDashoffset = circumference - (percent / 100) * circumference;

                return (
                  <div key={sav.id} className="px-5 py-4 flex items-center justify-between gap-4">
                    <div className="flex items-center gap-3.5 min-w-0">
                      {hasGoal ? (
                        <div className="relative h-12 w-12 shrink-0 flex items-center justify-center">
                          <svg className="h-12 w-12 -rotate-90" viewBox="0 0 48 48" aria-hidden="true">
                            <circle
                              cx="24"
                              cy="24"
                              r={radius}
                              fill="none"
                              className="stroke-[#EAE6DC] dark:stroke-white/[0.1]"
                              strokeWidth="3.5"
                            />
                            <circle
                              cx="24"
                              cy="24"
                              r={radius}
                              fill="none"
                              className="stroke-[#0C6B4D] dark:stroke-[#34D399]"
                              strokeWidth="3.5"
                              strokeLinecap="round"
                              strokeDasharray={circumference}
                              strokeDashoffset={strokeDashoffset}
                            />
                          </svg>
                          <span className="absolute text-[10px] font-mono font-semibold text-[#141513] dark:text-[#F2EFE9]">
                            {percent}%
                          </span>
                        </div>
                      ) : (
                        <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0C6B4D]/10 dark:bg-[#34D399]/15 text-[#0C6B4D] dark:text-[#34D399]">
                          <PiggyBank className="h-5 w-5" />
                        </div>
                      )}

                      <div className="min-w-0">
                        <p className="text-sm font-semibold text-[#141513] dark:text-[#F2EFE9] truncate">{sav.name}</p>
                        <p className="text-xs text-[#6B6860] dark:text-[#9A968C] font-mono tabular-nums mt-0.5">
                          {hasGoal
                            ? `${formatEuro(sav.currentAmount)} / ${formatEuro(sav.targetAmount)}`
                            : `${formatEuro(sav.currentAmount)} · ${!sav.annualInterestRate ? 'Sem juros' : `${sav.annualInterestRate}%`}`}
                        </p>
                      </div>
                    </div>

                    <button
                      onClick={() => onOpenTransferToSavings(sav.id)}
                      className="text-xs font-semibold text-[#0C6B4D] dark:text-[#34D399] hover:text-[#084D37] dark:hover:text-[#52E0AC] transition shrink-0"
                    >
                      Reforçar
                    </button>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>

      {/* 4. Investments Portfolio Summary */}
      {(investmentAccounts.length > 0 || investmentPositions.length > 0) && (
        <section className="space-y-3">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">
              Carteira de investimentos
            </h2>
            <button
              onClick={() => onNavigateToTab('investments')}
              className="text-xs font-semibold text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9] transition inline-flex items-center gap-0.5"
            >
              <span>Gerir investimentos</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] divide-y divide-[#F0EDE5] dark:divide-white/[0.06]">
            {investmentAccounts.map((acc) => {
              const accPositions = investmentPositions.filter((p) => p.accountId === acc.id);
              const accTotals = getPortfolioTotals([acc], accPositions);
              const isGain = accTotals.unrealizedPnl >= 0;

              return (
                <div
                  key={acc.id}
                  className="px-5 py-4 flex items-center justify-between gap-4"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <BankSymbol bankId={acc.brokerId} bankName={acc.brokerName} size={32} />
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#141513] dark:text-[#F2EFE9] truncate">
                        {acc.name}
                      </p>
                      <p className="text-xs text-[#6B6860] dark:text-[#9A968C] font-mono tabular-nums mt-0.5">
                        {acc.brokerName} · {accPositions.length}{' '}
                        {accPositions.length === 1 ? 'posição' : 'posições'} · liq.{' '}
                        {formatEuro(acc.cashBalance)}
                      </p>
                    </div>
                  </div>
                  <div className="text-right font-mono tabular-nums shrink-0">
                    <p className="text-sm font-semibold text-[#141513] dark:text-[#F2EFE9]">
                      {formatEuro(accTotals.totalValue)}
                    </p>
                    <p
                      className={`text-xs ${
                        isGain
                          ? 'text-[#0C6B4D] dark:text-[#34D399]'
                          : 'text-[#C8372D] dark:text-rose-400'
                      }`}
                    >
                      {accTotals.unrealizedPnl >= 0 ? '+' : '−'}
                      {formatEuro(Math.abs(accTotals.unrealizedPnl))} (
                      {accTotals.unrealizedPnlPct >= 0 ? '+' : ''}
                      {accTotals.unrealizedPnlPct.toFixed(1)}%)
                    </p>
                  </div>
                </div>
              );
            })}

            {investmentAccounts.length === 0 &&
              investmentPositions.slice(0, 4).map((pos) => {
                const m = getPositionMetrics(pos);
                return (
                  <div
                    key={pos.id}
                    className="px-5 py-3.5 flex items-center justify-between gap-4"
                  >
                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#141513] dark:text-[#F2EFE9] truncate">
                        {pos.symbol} · {pos.name}
                      </p>
                    </div>
                    <span className="text-sm font-semibold font-mono tabular-nums text-[#141513] dark:text-[#F2EFE9]">
                      {formatEuro(m.marketValue)}
                    </span>
                  </div>
                );
              })}
          </div>
        </section>
      )}
    </div>
  );
};
