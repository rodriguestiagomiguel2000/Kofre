import React from 'react';
import {
  Wallet,
  PiggyBank,
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeftRight,
  Plus,
  Landmark,
  ShieldCheck,
  ChevronRight,
  TrendingUp,
  Receipt,
  Sparkles,
} from 'lucide-react';
import { SpendingInsights } from './SpendingInsights';
import { BankAccount, SavingsAccount, Transaction, TransactionCategory, Budget } from '../../types/finance';

interface OverviewProps {
  bankAccounts: BankAccount[];
  savingsAccounts: SavingsAccount[];
  transactions: Transaction[];
  categories: TransactionCategory[];
  budgets: Budget[];
  onOpenNewTransaction: (type?: 'expense' | 'income' | 'transfer') => void;
  onOpenTransferToSavings: (savingsId?: string) => void;
  onOpenNewSavings: () => void;
  onOpenNewAccount: () => void;
  onNavigateToTab: (tab: string) => void;
  onSyncBanks: () => void;
  isSyncing: boolean;
}

export const Overview: React.FC<OverviewProps> = ({
  bankAccounts,
  savingsAccounts,
  transactions,
  categories,
  budgets,
  onOpenNewTransaction,
  onOpenTransferToSavings,
  onOpenNewSavings,
  onOpenNewAccount,
  onNavigateToTab,
  onSyncBanks,
  isSyncing,
}) => {
  // Financial calculations
  const totalCheckingBalance = bankAccounts.reduce((sum, acc) => sum + acc.balance, 0);
  const totalSavingsBalance = savingsAccounts.reduce((sum, acc) => sum + acc.currentAmount, 0);
  const netWorth = totalCheckingBalance + totalSavingsBalance;

  // Current month transactions calculation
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

  // Format currency
  const formatEuro = (val: number) => {
    return new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
    }).format(val);
  };

  // Category mapping
  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  // Recent transactions (last 6)
  const recentTransactions = [...transactions]
    .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
    .slice(0, 6);

  return (
    <div className="space-y-6 pb-12">
      {/* 1. Global Balance & Flow Hero Bento */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        {/* Main Net Worth & Checking Balance Card */}
        <div className="md:col-span-2 azulejo overflow-hidden rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-xl">
          <div className="flex items-center justify-between gap-4 mb-4">
            <span className="text-xs font-semibold text-slate-400">
              Património Financeiro Total
            </span>
            <div className="flex items-center gap-1.5 text-xs text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-md border border-emerald-500/20">
              <ShieldCheck className="h-3.5 w-3.5" />
              <span>Contas Integradas</span>
            </div>
          </div>

          <div className="flex flex-wrap items-baseline gap-3 mb-6">
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight text-white font-mono tabular-nums">
              {formatEuro(netWorth)}
            </h1>
            <span className="text-xs text-slate-400">
              (Ordem + Poupanças)
            </span>
          </div>

          <div className="grid grid-cols-2 gap-4 border-t border-slate-800/80 pt-4">
            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
                <Wallet className="h-3.5 w-3.5 text-cyan-400" />
                <span>Disponível à Ordem</span>
              </div>
              <div className="text-xl font-bold text-white font-mono tabular-nums">
                {formatEuro(totalCheckingBalance)}
              </div>
              <span className="text-[11px] text-slate-400">
                {bankAccounts.length} {bankAccounts.length === 1 ? 'conta bancária' : 'contas bancárias'}
              </span>
            </div>

            <div>
              <div className="flex items-center gap-1.5 text-xs text-slate-400 mb-1">
                <PiggyBank className="h-3.5 w-3.5 text-emerald-400" />
                <span>Acumulado em Poupanças</span>
              </div>
              <div className="text-xl font-bold text-emerald-400 font-mono tabular-nums">
                {formatEuro(totalSavingsBalance)}
              </div>
              <span className="text-[11px] text-slate-400">
                {savingsAccounts.length} {savingsAccounts.length === 1 ? 'cofre ativo' : 'cofres ativos'}
              </span>
            </div>
          </div>
        </div>

        {/* Monthly Cash Flow Card */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-6 flex flex-col justify-between shadow-xl">
          <div>
            <div className="flex items-center justify-between mb-4">
              <span className="text-xs font-semibold text-slate-400">
                Fluxo Mensal
              </span>
              <span className="text-xs text-slate-400">
                {new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric' }).format(now)}
              </span>
            </div>

            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <div className="p-1.5 rounded-lg bg-emerald-500/10 text-emerald-400">
                    <ArrowDownRight className="h-4 w-4" />
                  </div>
                  <span>Entradas / Receitas</span>
                </div>
                <span className="text-sm font-semibold text-emerald-400 font-mono tabular-nums">
                  +{formatEuro(monthIncome)}
                </span>
              </div>

              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 text-xs text-slate-300">
                  <div className="p-1.5 rounded-lg bg-rose-500/10 text-rose-400">
                    <ArrowUpRight className="h-4 w-4" />
                  </div>
                  <span>Saídas / Despesas</span>
                </div>
                <span className="text-sm font-semibold text-rose-400 font-mono tabular-nums">
                  -{formatEuro(monthExpenses)}
                </span>
              </div>
            </div>
          </div>

          <div className="border-t border-slate-800/80 pt-4 mt-4">
            <div className="flex items-center justify-between">
              <span className="text-xs text-slate-400 font-medium">Balanço do Mês:</span>
              <span
                className={`text-base font-bold font-mono tabular-nums ${
                  monthNetFlow >= 0 ? 'text-emerald-400' : 'text-rose-400'
                }`}
              >
                {monthNetFlow >= 0 ? '+' : ''}
                {formatEuro(monthNetFlow)}
              </span>
            </div>
          </div>
        </div>
      </div>

      <SpendingInsights transactions={transactions} categories={categories} />

      {/* 2. Quick Action Buttons Bar */}
      <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
        <button
          onClick={() => onOpenNewTransaction('expense')}
          className="flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-3.5 text-xs font-semibold text-slate-200 hover:border-slate-700 hover:bg-slate-800 hover:text-white transition shadow-sm"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-rose-500/15 text-rose-400">
            <ArrowUpRight className="h-4 w-4" />
          </div>
          <span>Nova Despesa</span>
        </button>

        <button
          onClick={() => onOpenNewTransaction('income')}
          className="flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-3.5 text-xs font-semibold text-slate-200 hover:border-slate-700 hover:bg-slate-800 hover:text-white transition shadow-sm"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-emerald-500/15 text-emerald-400">
            <ArrowDownRight className="h-4 w-4" />
          </div>
          <span>Nova Receita</span>
        </button>

        <button
          onClick={() => onOpenTransferToSavings()}
          className="flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-3.5 text-xs font-semibold text-slate-200 hover:border-slate-700 hover:bg-slate-800 hover:text-white transition shadow-sm"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-cyan-500/15 text-cyan-400">
            <PiggyBank className="h-4 w-4" />
          </div>
          <span>Reforçar Poupança</span>
        </button>

        <button
          onClick={() => onNavigateToTab('banks')}
          className="flex items-center justify-center gap-2 rounded-xl border border-slate-800 bg-slate-900/80 p-3.5 text-xs font-semibold text-slate-200 hover:border-slate-700 hover:bg-slate-800 hover:text-white transition shadow-sm"
        >
          <div className="flex h-7 w-7 items-center justify-center rounded-lg bg-amber-500/15 text-amber-400">
            <Landmark className="h-4 w-4" />
          </div>
          <span>Ligar Novo Banco</span>
        </button>
      </div>

      {/* 3. Bank Accounts Section (Saldo da Conta Bancária) */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 sm:p-6 shadow-lg">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Landmark className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">Contas Bancárias à Ordem</h2>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={onOpenNewAccount}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-medium transition flex items-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Adicionar Conta</span>
            </button>
          </div>
        </div>

        {bankAccounts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-8 text-center space-y-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400 mx-auto">
              <Landmark className="h-6 w-6" />
            </div>
            <h3 className="text-sm font-semibold text-white">Adiciona a tua primeira conta</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Regista uma conta à ordem manualmente ou importa um extrato CSV do teu banco para acompanhares o teu saldo real.
            </p>
            <div className="flex flex-wrap items-center justify-center gap-3 pt-2">
              <button
                onClick={onOpenNewAccount}
                className="rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition"
              >
                Adicionar Conta
              </button>
              <button
                onClick={() => onNavigateToTab('banks')}
                className="rounded-lg border border-slate-800 bg-slate-900 px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
              >
                Importar Extrato (CSV)
              </button>
            </div>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
            {bankAccounts.map((acc) => (
              <div
                key={acc.id}
                className="relative rounded-xl border border-slate-800/90 bg-slate-900/80 p-4 transition hover:border-slate-700 flex flex-col justify-between"
              >
                <div>
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-2">
                      <div
                        className="h-3 w-3 rounded-full"
                        style={{ backgroundColor: acc.color || '#10b981' }}
                      />
                      <span className="text-xs font-medium text-slate-300">{acc.bankName}</span>
                    </div>
                    <span className="text-[10px] text-slate-400">Manual</span>
                  </div>

                  <div className="text-sm font-semibold text-white mb-1 truncate">{acc.name}</div>
                  <div className="text-xs text-slate-400 font-mono mb-3">{acc.accountNumberMasked}</div>
                </div>

                <div className="border-t border-slate-800/80 pt-3 flex items-baseline justify-between">
                  <span className="text-xs text-slate-400">Saldo Disponível</span>
                  <span className="text-lg font-bold text-white font-mono tabular-nums">
                    {formatEuro(acc.balance)}
                  </span>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>

      {/* 4. Savings Accounts (Contas Poupança) Glance */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 sm:p-6 shadow-lg">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <PiggyBank className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">Contas Poupança & Objetivos</h2>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={onOpenNewSavings}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-medium transition flex items-center gap-1"
            >
              <Plus className="h-3.5 w-3.5" />
              <span>Nova Poupança</span>
            </button>
            <button
              onClick={() => onNavigateToTab('savings')}
              className="text-xs text-slate-400 hover:text-slate-200 font-medium transition flex items-center gap-0.5"
            >
              <span>Ver todas</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>

        {savingsAccounts.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-6 text-center space-y-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-cyan-500/10 text-cyan-400 mx-auto">
              <PiggyBank className="h-5 w-5" />
            </div>
            <h3 className="text-sm font-semibold text-white">Sem contas poupança criadas</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Cria um cofre ou define um objetivo de poupança (ex: Fundo de Emergência, Férias) para começares a poupar.
            </p>
            <button
              onClick={onOpenNewSavings}
              className="mt-1 rounded-lg bg-slate-800 hover:bg-slate-700 px-3.5 py-1.5 text-xs font-medium text-slate-200 transition"
            >
              + Criar Primeira Poupança
            </button>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            {savingsAccounts.map((sav) => {
              const percent = Math.min(100, Math.round((sav.currentAmount / sav.targetAmount) * 100));
              return (
                <div
                  key={sav.id}
                  className="rounded-xl border border-slate-800 bg-slate-900/80 p-4 flex flex-col justify-between hover:border-slate-700 transition"
                >
                  <div>
                    <div className="flex items-center justify-between mb-2">
                      <span className="text-xs font-semibold text-slate-300 truncate max-w-[180px]">
                        {sav.name}
                      </span>
                      <span className="text-xs font-bold text-emerald-400 font-mono">
                        {percent}%
                      </span>
                    </div>

                    <div className="flex items-baseline justify-between mb-2">
                      <span className="text-lg font-bold text-white font-mono tabular-nums">
                        {formatEuro(sav.currentAmount)}
                      </span>
                      <span className="text-xs text-slate-400 font-mono">
                        meta: {formatEuro(sav.targetAmount)}
                      </span>
                    </div>

                    {/* Progress bar */}
                    <div className="w-full bg-slate-800 rounded-full h-2 mb-3 overflow-hidden">
                      <div
                        className="h-2 rounded-full transition-all duration-500"
                        style={{
                          width: `${percent}%`,
                          backgroundColor: sav.color || '#10b981',
                        }}
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                    <span className="text-[11px] text-slate-400">
                      Faltam {formatEuro(Math.max(0, sav.targetAmount - sav.currentAmount))}
                    </span>
                    <button
                      onClick={() => onOpenTransferToSavings(sav.id)}
                      className="text-xs text-emerald-400 hover:text-emerald-300 font-medium px-2 py-1 rounded bg-emerald-500/10 hover:bg-emerald-500/20 transition"
                    >
                      + Depositar
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* 5. Recent Movements Ledger Glance */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 sm:p-6 shadow-lg">
        <div className="flex items-center justify-between mb-4">
          <div className="flex items-center gap-2">
            <Receipt className="h-5 w-5 text-emerald-400" />
            <h2 className="text-base font-semibold text-white">Últimos Movimentos</h2>
          </div>
          {transactions.length > 0 && (
            <button
              onClick={() => onNavigateToTab('transactions')}
              className="text-xs text-emerald-400 hover:text-emerald-300 font-medium transition flex items-center gap-0.5"
            >
              <span>Ver todos os movimentos ({transactions.length})</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </button>
          )}
        </div>

        {recentTransactions.length === 0 ? (
          <div className="rounded-xl border border-dashed border-slate-800 bg-slate-950/40 p-6 text-center space-y-2">
            <p className="text-xs text-slate-400">Sem movimentos registados ainda.</p>
            <button
              onClick={() => onOpenNewTransaction('expense')}
              className="rounded-lg bg-emerald-500/15 text-emerald-400 hover:bg-emerald-500/25 px-3 py-1.5 text-xs font-semibold transition"
            >
              + Registar Movimento
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/60">
            {recentTransactions.map((tx) => {
              const cat = categoryMap.get(tx.categoryId);
              const isIncome = tx.type === 'income';
              const isTransfer = tx.type === 'transfer';

              return (
                <div
                  key={tx.id}
                  className="py-3.5 flex items-center justify-between gap-3 hover:bg-slate-800/20 px-2 rounded-lg transition"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: `${cat?.color || '#64748b'}20`, color: cat?.color || '#cbd5e1' }}
                    >
                      {isIncome ? (
                        <ArrowDownRight className="h-5 w-5 text-emerald-400" />
                      ) : isTransfer ? (
                        <ArrowLeftRight className="h-5 w-5 text-cyan-400" />
                      ) : (
                        <ArrowUpRight className="h-5 w-5 text-rose-400" />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{tx.description}</p>
                      <div className="flex items-center gap-2 text-xs text-slate-400">
                        <span>{cat?.name || 'Geral'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'short' }).format(new Date(tx.date))}</span>
                      </div>
                    </div>
                  </div>

                  <div className="text-right shrink-0">
                    <p
                      className={`text-sm font-semibold font-mono tabular-nums ${
                        isIncome
                          ? 'text-emerald-400'
                          : isTransfer
                          ? 'text-cyan-400'
                          : 'text-slate-200'
                      }`}
                    >
                      {isIncome ? '+' : isTransfer ? '' : '-'}
                      {formatEuro(tx.amount)}
                    </p>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
