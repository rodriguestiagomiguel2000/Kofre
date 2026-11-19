import React, { useState, useMemo } from 'react';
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

  const formatEuro = (val: number) =>
    new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
    }).format(val);

  const categoryMap = new Map(categories.map((c) => [c.id, c]));

  const monthTransactions = transactions.filter((t) => t.date.startsWith(selectedMonth));

  const totalIncome = monthTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = monthTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const netSavings = totalIncome - totalExpense;
  const savingsRate = totalIncome > 0 ? Math.max(0, Math.round((netSavings / totalIncome) * 100)) : 0;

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

  // Real-data SVG Donut Geometry
  const donutSegments = useMemo(() => {
    const radius = 62;
    const circumference = 2 * Math.PI * radius;
    const spentItems = categorySpending.filter((c) => c.spent > 0);
    if (spentItems.length === 0 || totalExpense <= 0) {
      return { radius, circumference, segments: [] };
    }

    let cumulativeRatio = 0;
    const segments = spentItems.map((item) => {
      const ratio = item.spent / totalExpense;
      const dashLength = ratio * circumference;
      const dashOffset = -cumulativeRatio * circumference;
      cumulativeRatio += ratio;
      return {
        id: item.id,
        name: item.name,
        color: item.color || '#0C6B4D',
        dashArray: `${Math.max(2, dashLength - 2)} ${circumference}`,
        dashOffset,
      };
    });

    return { radius, circumference, segments };
  }, [categorySpending, totalExpense]);

  // Daily Spending Pace across selected month
  const dailyPace = useMemo(() => {
    const [yearStr, monthStr] = selectedMonth.split('-');
    const year = parseInt(yearStr, 10) || new Date().getFullYear();
    const monthIdx = (parseInt(monthStr, 10) || 1) - 1;
    const daysInMonth = new Date(year, monthIdx + 1, 0).getDate();

    const days = Array.from({ length: daysInMonth }, (_, i) => {
      const dayNum = String(i + 1).padStart(2, '0');
      const dateStr = `${selectedMonth}-${dayNum}`;
      const spent = monthTransactions
        .filter((t) => t.type === 'expense' && t.date === dateStr)
        .reduce((s, t) => s + t.amount, 0);
      return { day: i + 1, dateStr, spent };
    });

    const maxSpent = Math.max(1, ...days.map((d) => d.spent));
    return { days, maxSpent, hasData: totalExpense > 0 };
  }, [selectedMonth, monthTransactions, totalExpense]);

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
    .slice(0, 6);

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#141513] dark:text-[#F2EFE9]">
            Estatísticas
          </h1>
          <p className="text-sm text-[#6B6860] dark:text-[#9A968C] mt-1">
            Distribuição por categoria, ritmo diário de despesa e principais entidades do mês.
          </p>
        </div>

        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => setSelectedMonth(e.target.value)}
          className="h-9 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-3 text-xs font-mono text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:outline-none shrink-0 self-start sm:self-auto"
        />
      </div>

      {/* Architectural KPI Strip */}
      <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-[#E4E0D8] dark:bg-white/[0.08] grid grid-cols-1 sm:grid-cols-3 gap-px overflow-hidden">
        <div className="surface-obsidian bg-obsidian-grid p-6 text-[#F5F3EE]">
          <span className="text-xs font-medium text-[#B8B4AA]">Taxa de poupança</span>
          <p className="mt-2 font-display text-3xl font-semibold text-[#34D399] tabular-nums">
            {savingsRate}%
          </p>
          <p className="mt-1.5 text-xs text-[#B8B4AA] font-mono tabular-nums">
            {formatEuro(Math.max(0, netSavings))} poupados
          </p>
        </div>

        <div className="bg-white dark:bg-[#151817] p-6">
          <span className="text-xs font-medium text-[#6B6860] dark:text-[#9A968C]">Despesas do mês</span>
          <p className="mt-2 font-display text-3xl font-semibold text-[#C8372D] dark:text-rose-400 tabular-nums">
            -{formatEuro(totalExpense)}
          </p>
          <p className="mt-1.5 text-xs text-[#6B6860] dark:text-[#9A968C]">
            {monthTransactions.filter((t) => t.type === 'expense').length} movimentos de saída
          </p>
        </div>

        <div className="bg-white dark:bg-[#151817] p-6">
          <span className="text-xs font-medium text-[#6B6860] dark:text-[#9A968C]">Receitas do mês</span>
          <p className="mt-2 font-display text-3xl font-semibold text-[#0C6B4D] dark:text-[#34D399] tabular-nums">
            +{formatEuro(totalIncome)}
          </p>
          <p className="mt-1.5 text-xs text-[#6B6860] dark:text-[#9A968C]">
            {monthTransactions.filter((t) => t.type === 'income').length} movimentos de entrada
          </p>
        </div>
      </section>

      {/* Architectural Telemetry Workspace */}
      <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-[#E4E0D8] dark:bg-white/[0.08] grid grid-cols-1 lg:grid-cols-12 gap-px overflow-hidden">
        {/* Category Donut + Breakdown Bars */}
        <div className="lg:col-span-7 bg-white dark:bg-[#151817] p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6">
            <h2 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">Despesas por categoria</h2>
            <span className="text-xs font-mono text-[#6B6860] dark:text-[#9A968C]">% do total</span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-12 gap-6 items-center">
            {/* SVG Donut Ring */}
            <div className="sm:col-span-5 flex items-center justify-center">
              <div className="relative h-44 w-44 flex items-center justify-center">
                <svg className="h-44 w-44 -rotate-90" viewBox="0 0 176 176" aria-hidden="true">
                  <circle
                    cx="88"
                    cy="88"
                    r={donutSegments.radius}
                    fill="none"
                    className="stroke-[#EFECE4] dark:stroke-white/[0.08]"
                    strokeWidth="13"
                  />
                  {donutSegments.segments.map((seg) => (
                    <circle
                      key={seg.id}
                      cx="88"
                      cy="88"
                      r={donutSegments.radius}
                      fill="none"
                      stroke={seg.color}
                      strokeWidth="13"
                      strokeDasharray={seg.dashArray}
                      strokeDashoffset={seg.dashOffset}
                    />
                  ))}
                </svg>
                <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-4">
                  <span className="text-[11px] text-[#6B6860] dark:text-[#9A968C]">Total gasto</span>
                  <span className="mt-0.5 font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9] tabular-nums">
                    {formatEuro(totalExpense)}
                  </span>
                </div>
              </div>
            </div>

            {/* Category Bars */}
            <div className="sm:col-span-7">
              {categorySpending.length === 0 ? (
                <p className="text-xs text-[#6B6860] dark:text-[#9A968C] py-6 text-center sm:text-left">
                  Sem despesas registadas neste mês. Regista um movimento ou importa um extrato CSV.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {categorySpending.map((item) => (
                    <div key={item.id} className="space-y-1.5">
                      <div className="flex items-center justify-between text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2.5 w-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: item.color || '#0C6B4D' }}
                          />
                          <span className="font-semibold text-[#141513] dark:text-[#F2EFE9] truncate">{item.name}</span>
                        </div>
                        <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                          <span className="text-[#6B6860] dark:text-[#9A968C]">{item.percentOfTotal}%</span>
                          <span className="font-semibold text-[#141513] dark:text-[#F2EFE9]">{formatEuro(item.spent)}</span>
                        </div>
                      </div>
                      <div className="w-full bg-[#EFECE4] dark:bg-white/[0.08] rounded-full h-1.5 overflow-hidden">
                        <div
                          className="h-1.5 rounded-full transition-all duration-300"
                          style={{
                            width: `${item.percentOfTotal}%`,
                            backgroundColor: item.color || '#0C6B4D',
                          }}
                        />
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Daily Spending Pace + Top Merchants */}
        <div className="lg:col-span-5 bg-[#FAF9F6] dark:bg-[#121413] p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">Ritmo diário</h2>
              <span className="text-[11px] font-mono text-[#6B6860] dark:text-[#9A968C]">
                1 – {dailyPace.days.length}
              </span>
            </div>

            <div className="h-24 flex items-end gap-[3px] border-b border-[#E4E0D8] dark:border-white/[0.08] pb-1.5 pt-2">
              {dailyPace.days.map((d) => {
                const pct = dailyPace.hasData ? Math.round((d.spent / dailyPace.maxSpent) * 100) : 0;
                return (
                  <div
                    key={d.dateStr}
                    title={`${d.dateStr}: ${formatEuro(d.spent)}`}
                    className="flex-1 h-full flex items-end"
                  >
                    <div
                      className={`w-full rounded-t-[2px] transition-all duration-300 ${
                        d.spent > 0 ? 'bg-[#C8372D] dark:bg-rose-400' : 'bg-[#DCD7CD] dark:bg-white/[0.1] h-[3px]'
                      }`}
                      style={d.spent > 0 ? { height: `${Math.max(10, pct)}%` } : undefined}
                    />
                  </div>
                );
              })}
            </div>
          </div>

          <div>
            <div className="flex items-center justify-between mb-3">
              <h3 className="font-display text-base font-semibold text-[#141513] dark:text-[#F2EFE9]">Maiores despesas</h3>
              <span className="text-xs text-[#6B6860] dark:text-[#9A968C]">Por entidade</span>
            </div>

            {topMerchants.length === 0 ? (
              <p className="text-xs text-[#6B6860] dark:text-[#9A968C] py-4 text-center">
                Nenhuma despesa registada neste mês.
              </p>
            ) : (
              <div className="divide-y divide-[#E4E0D8] dark:divide-white/[0.06]">
                {topMerchants.map((m, idx) => (
                  <div key={m.name} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-4 text-[#8B877E] font-mono tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <span className="font-semibold text-[#141513] dark:text-[#F2EFE9] truncate">{m.name}</span>
                    </div>
                    <span className="font-semibold text-[#141513] dark:text-[#F2EFE9] font-mono tabular-nums shrink-0">
                      {formatEuro(m.amount)}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </section>

      {/* Budgets Section (rendered only if budgets exist) */}
      {budgets.length > 0 && (
        <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">Orçamentos mensais</h2>
          <div className="divide-y divide-[#F0EDE5] dark:divide-white/[0.06]">
            {budgets.map((b) => {
              const cat = categoryMap.get(b.categoryId);
              const spent = monthTransactions
                .filter((t) => t.type === 'expense' && t.categoryId === b.categoryId)
                .reduce((sum, t) => sum + t.amount, 0);
              const percent = Math.min(150, Math.round((spent / b.monthlyLimit) * 100));
              const isOver = spent > b.monthlyLimit;

              return (
                <div key={b.id} className="py-3.5 space-y-2">
                  <div className="flex items-center justify-between text-xs">
                    <span className="font-semibold text-[#141513] dark:text-[#F2EFE9]">{cat?.name || b.categoryId}</span>
                    <div className="flex items-center gap-3 font-mono tabular-nums">
                      <span className="text-[#6B6860] dark:text-[#9A968C]">
                        {formatEuro(spent)} / {formatEuro(b.monthlyLimit)}
                      </span>
                      <span className={isOver ? 'text-[#C8372D] dark:text-rose-400 font-semibold' : 'text-[#0C6B4D] dark:text-[#34D399] font-semibold'}>
                        {percent}%
                      </span>
                    </div>
                  </div>
                  <div className="w-full bg-[#EFECE4] dark:bg-white/[0.08] rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-1.5 rounded-full ${
                        isOver ? 'bg-[#C8372D] dark:bg-rose-400' : percent > 85 ? 'bg-amber-600 dark:bg-amber-400' : 'bg-[#0C6B4D] dark:bg-[#34D399]'
                      }`}
                      style={{ width: `${Math.min(100, percent)}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </section>
      )}
    </div>
  );
};
