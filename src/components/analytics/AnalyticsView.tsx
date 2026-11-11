import React, { useState } from 'react';
import { PieChart, TrendingUp, DollarSign, Wallet, ArrowUpRight, ArrowDownRight, Target } from 'lucide-react';
import { Transaction, TransactionCategory, Budget } from '../../types/finance';

interface AnalyticsViewProps {
  transactions: Transaction[];
  categories: TransactionCategory[];
  budgets: Budget[];
}

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  transactions,
  categories,
  budgets,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });

  const formatEuro = (val: number) => {
    return new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
    }).format(val);
  };

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  // Transactions for selected month
  const monthTransactions = transactions.filter((t) => t.date.startsWith(selectedMonth));

  const totalIncome = monthTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = monthTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const netSavings = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Math.max(0, Math.round((netSavings / totalIncome) * 100)) : 0;

  // Spending by category
  const categorySpending = categories
    .filter((c) => c.type === 'expense' || c.type === 'both')
    .map((cat) => {
      const spent = monthTransactions
        .filter((t) => t.type === 'expense' && t.categoryId === cat.id)
        .reduce((sum, t) => sum + t.amount, 0);
      const budget = budgets.find((b) => b.categoryId === cat.id)?.monthlyLimit || 0;
      const percentOfTotal = totalExpense > 0 ? Math.round((spent / totalExpense) * 100) : 0;
      return {
        ...cat,
        spent,
        budget,
        percentOfTotal,
      };
    })
    .filter((c) => c.spent > 0 || c.budget > 0)
    .sort((a, b) => b.spent - a.spent);

  // Top spending merchants / descriptions
  const merchantMap = new Map<string, number>();
  monthTransactions
    .filter((t) => t.type === 'expense')
    .forEach((t) => {
      const current = merchantMap.get(t.description) || 0;
      merchantMap.set(t.description, current + t.amount);
    });

  const topMerchants = Array.from(merchantMap.entries())
    .map(([name, amount]) => ({ name, amount }))
    .sort((a, b) => b.amount - a.amount)
    .slice(0, 5);

  return (
    <div className="space-y-6 pb-12">
      {/* Header with Month Selector */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Análise & Estatísticas</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Métricas de despesas, taxa de poupança e cumprimento de orçamentos mensais.
          </p>
        </div>

        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="h-9 rounded-xl border border-slate-800 bg-slate-900 px-3 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none shrink-0"
        />
      </div>

      {/* KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 shadow-xl">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Taxa de Poupança do Mês
          </span>
          <div className="flex items-baseline gap-2 mt-2">
            <span className="text-3xl font-extrabold text-emerald-400 font-mono">
              {savingsRate}%
            </span>
            <span className="text-xs text-slate-400">do rendimento guardado</span>
          </div>
          <p className="mt-3 text-xs text-slate-400">
            Poupaste {formatEuro(Math.max(0, netSavings))} dos {formatEuro(totalIncome)} auferidos.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 shadow-xl">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Total Despesas do Mês
          </span>
          <p className="text-3xl font-extrabold text-rose-400 font-mono mt-2 tabular-nums">
            -{formatEuro(totalExpense)}
          </p>
          <p className="mt-3 text-xs text-slate-400">
            {monthTransactions.filter((t) => t.type === 'expense').length} transações de débito registadas.
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 shadow-xl">
          <span className="text-xs font-semibold uppercase tracking-wider text-slate-400">
            Total Receitas do Mês
          </span>
          <p className="text-3xl font-extrabold text-emerald-400 font-mono mt-2 tabular-nums">
            +{formatEuro(totalIncome)}
          </p>
          <p className="mt-3 text-xs text-slate-400">
            {monthTransactions.filter((t) => t.type === 'income').length} créditos e vencimentos recebidos.
          </p>
        </div>
      </div>

      {/* Category Breakdown & Orçamentos */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Despesas por Categoria */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 sm:p-6 shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-white">Despesas por Categoria</h2>
            <span className="text-xs text-slate-400">Proporção no Total</span>
          </div>

          {categorySpending.length === 0 ? (
            <p className="text-xs text-slate-500 py-8 text-center">Sem despesas registadas neste mês.</p>
          ) : (
            <div className="space-y-4">
              {categorySpending.map((item) => (
                <div key={item.id} className="space-y-1.5">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-slate-300">{item.name}</span>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-slate-400">{item.percentOfTotal}%</span>
                      <span className="font-semibold text-white font-mono tabular-nums">
                        {formatEuro(item.spent)}
                      </span>
                    </div>
                  </div>

                  <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div
                      className="h-2 rounded-full transition-all duration-500"
                      style={{
                        width: `${item.percentOfTotal}%`,
                        backgroundColor: item.color || '#10b981',
                      }}
                    />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        {/* Cumprimento de Orçamentos Mensais */}
        <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 sm:p-6 shadow-lg">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-semibold text-white">Acompanhamento de Orçamentos</h2>
            <Target className="h-4 w-4 text-emerald-400" />
          </div>

          <div className="space-y-4">
            {budgets.map((b) => {
              const cat = categoryMap.get(b.categoryId);
              const spent = monthTransactions
                .filter((t) => t.type === 'expense' && t.categoryId === b.categoryId)
                .reduce((sum, t) => sum + t.amount, 0);
              const percent = Math.min(150, Math.round((spent / b.monthlyLimit) * 100));
              const isOver = spent > b.monthlyLimit;

              return (
                <div key={b.id} className="space-y-1.5 p-3 rounded-xl bg-slate-900/60 border border-slate-800/80">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-medium text-white">{cat?.name || b.categoryId}</span>
                    <div className="flex items-center gap-2">
                      <span className="text-slate-400">
                        {formatEuro(spent)} / {formatEuro(b.monthlyLimit)}
                      </span>
                      <span
                        className={`font-bold font-mono text-[11px] ${
                          isOver ? 'text-rose-400' : 'text-emerald-400'
                        }`}
                      >
                        {percent}%
                      </span>
                    </div>
                  </div>

                  <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                    <div
                      className={`h-2 rounded-full transition-all duration-500 ${
                        isOver ? 'bg-rose-500' : percent > 85 ? 'bg-amber-500' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${Math.min(100, percent)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </div>

      {/* Top Merchants */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-5 sm:p-6 shadow-lg">
        <h2 className="text-base font-semibold text-white mb-4">Maiores Despesas por Estabelecimento</h2>
        <div className="divide-y divide-slate-800/60">
          {topMerchants.map((m, idx) => (
            <div key={idx} className="py-2.5 flex items-center justify-between text-xs">
              <div className="flex items-center gap-2.5">
                <span className="flex h-5 w-5 items-center justify-center rounded-md bg-slate-800 text-[10px] font-bold text-slate-400 font-mono">
                  {idx + 1}
                </span>
                <span className="font-medium text-white">{m.name}</span>
              </div>
              <span className="font-bold text-slate-200 font-mono tabular-nums">
                {formatEuro(m.amount)}
              </span>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
