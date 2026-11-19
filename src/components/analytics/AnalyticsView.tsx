import React, { useState, useMemo } from 'react';
import { ChevronLeft, ChevronRight } from 'lucide-react';
import { Transaction, TransactionCategory, Budget } from '../../types/finance';

interface AnalyticsViewProps {
  transactions: Transaction[];
  categories: TransactionCategory[];
  budgets: Budget[];
}

const WEEKDAY_LABELS = ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb', 'Dom'];
const WEEKDAY_FULL = [
  'Segunda-feira',
  'Terça-feira',
  'Quarta-feira',
  'Quinta-feira',
  'Sexta-feira',
  'Sábado',
  'Domingo',
];

const getPreviousMonthKey = (monthKey: string): string => {
  const [yStr, mStr] = monthKey.split('-');
  const y = parseInt(yStr, 10);
  const m = parseInt(mStr, 10);
  if (m <= 1) return `${y - 1}-12`;
  return `${y}-${String(m - 1).padStart(2, '0')}`;
};

const shiftMonthKey = (monthKey: string, delta: number): string => {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(parseInt(yStr, 10), parseInt(mStr, 10) - 1 + delta, 1);
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}`;
};

const formatMonthShort = (monthKey: string): string => {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(parseInt(yStr, 10), parseInt(mStr, 10) - 1, 1);
  return new Intl.DateTimeFormat('pt-PT', { month: 'short' })
    .format(d)
    .replace('.', '');
};

const formatMonthYear = (monthKey: string): string => {
  const [yStr, mStr] = monthKey.split('-');
  const d = new Date(parseInt(yStr, 10), parseInt(mStr, 10) - 1, 1);
  return new Intl.DateTimeFormat('pt-PT', { month: 'long', year: 'numeric' }).format(d);
};

const parseLocalWeekdayIndex = (isoDate: string): number => {
  const parts = isoDate.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return 0;
  const jsDay = new Date(parts[0], parts[1] - 1, parts[2]).getDay(); // 0=Sun..6=Sat
  return (jsDay + 6) % 7; // 0=Seg..6=Dom
};

const formatDateShort = (isoDate: string): string => {
  const parts = isoDate.split('-').map((n) => parseInt(n, 10));
  if (parts.length !== 3 || parts.some(Number.isNaN)) return isoDate;
  return new Intl.DateTimeFormat('pt-PT', {
    day: '2-digit',
    month: 'short',
  }).format(new Date(parts[0], parts[1] - 1, parts[2]));
};

export const AnalyticsView: React.FC<AnalyticsViewProps> = ({
  transactions,
  categories,
  budgets,
}) => {
  const [selectedMonth, setSelectedMonth] = useState<string>(() => {
    const now = new Date();
    return `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  });
  const [cashflowRange, setCashflowRange] = useState<6 | 12>(6);
  const [hoveredCashflowMonth, setHoveredCashflowMonth] = useState<string | null>(null);
  const [weekdayScope, setWeekdayScope] = useState<'month' | 'all'>('month');
  const [selectedYear, setSelectedYear] = useState<string>(() =>
    String(new Date().getFullYear())
  );

  const formatEuro = (val: number) =>
    new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
    }).format(val);

  const formatSignedEuro = (val: number) => {
    const absFormatted = formatEuro(Math.abs(val));
    if (val > 0.005) return `+${absFormatted}`;
    if (val < -0.005) return `−${absFormatted}`;
    return absFormatted;
  };

  const categoryMap = useMemo(
    () => new Map(categories.map((c) => [c.id, c])),
    [categories]
  );

  const previousMonth = useMemo(() => getPreviousMonthKey(selectedMonth), [selectedMonth]);
  const prevMonthLabel = useMemo(() => formatMonthShort(previousMonth), [previousMonth]);

  const monthTransactions = useMemo(
    () => transactions.filter((t) => t.date.startsWith(selectedMonth)),
    [transactions, selectedMonth]
  );

  const prevMonthTransactions = useMemo(
    () => transactions.filter((t) => t.date.startsWith(previousMonth)),
    [transactions, previousMonth]
  );

  // Current & previous month KPIs
  const totalIncome = useMemo(
    () =>
      monthTransactions
        .filter((t) => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0),
    [monthTransactions]
  );

  const totalExpense = useMemo(
    () =>
      monthTransactions
        .filter((t) => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0),
    [monthTransactions]
  );

  const prevIncome = useMemo(
    () =>
      prevMonthTransactions
        .filter((t) => t.type === 'income')
        .reduce((sum, t) => sum + t.amount, 0),
    [prevMonthTransactions]
  );

  const prevExpense = useMemo(
    () =>
      prevMonthTransactions
        .filter((t) => t.type === 'expense')
        .reduce((sum, t) => sum + t.amount, 0),
    [prevMonthTransactions]
  );

  const netSavings = totalIncome - totalExpense;
  const savingsRate =
    totalIncome > 0 ? Math.max(0, Math.round((netSavings / totalIncome) * 100)) : 0;

  const prevNetSavings = prevIncome - prevExpense;
  const prevSavingsRate =
    prevIncome > 0 ? Math.max(0, Math.round((prevNetSavings / prevIncome) * 100)) : 0;

  const hasPrevData = prevIncome > 0 || prevExpense > 0;

  const expenseMoMPct =
    prevExpense > 0 ? Math.round(((totalExpense - prevExpense) / prevExpense) * 100) : null;
  const expenseMoMDiff = totalExpense - prevExpense;

  const incomeMoMPct =
    prevIncome > 0 ? Math.round(((totalIncome - prevIncome) / prevIncome) * 100) : null;
  const incomeMoMDiff = totalIncome - prevIncome;

  const savingsRateDiffPp = savingsRate - prevSavingsRate;

  // Category breakdown + MoM comparison
  const categorySpending = useMemo(() => {
    return categories
      .filter((c) => c.type === 'expense' || c.type === 'both')
      .map((cat) => {
        const spent = monthTransactions
          .filter((t) => t.type === 'expense' && t.categoryId === cat.id)
          .reduce((sum, t) => sum + t.amount, 0);
        const prevSpent = prevMonthTransactions
          .filter((t) => t.type === 'expense' && t.categoryId === cat.id)
          .reduce((sum, t) => sum + t.amount, 0);
        const budget = budgets.find((b) => b.categoryId === cat.id)?.monthlyLimit || 0;
        const percentOfTotal = totalExpense > 0 ? Math.round((spent / totalExpense) * 100) : 0;
        const momDiff = spent - prevSpent;
        const momPct =
          prevSpent > 0 ? Math.round(((spent - prevSpent) / prevSpent) * 100) : null;
        return {
          ...cat,
          spent,
          prevSpent,
          momDiff,
          momPct,
          budget,
          percentOfTotal,
        };
      })
      .filter((c) => c.spent > 0 || c.budget > 0)
      .sort((a, b) => b.spent - a.spent);
  }, [categories, monthTransactions, prevMonthTransactions, budgets, totalExpense]);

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

  // Merchant aggregation for selected month (by value + by frequency)
  const merchantStats = useMemo(() => {
    const map = new Map<
      string,
      { name: string; amount: number; count: number; lastDate: string }
    >();

    monthTransactions
      .filter((t) => t.type === 'expense')
      .forEach((t) => {
        const cleanName = t.description.trim().replace(/\s+/g, ' ') || 'Sem descrição';
        const key = cleanName.toLowerCase();
        const existing = map.get(key);
        if (existing) {
          existing.amount += t.amount;
          existing.count += 1;
          if (t.date > existing.lastDate) existing.lastDate = t.date;
        } else {
          map.set(key, {
            name: cleanName,
            amount: t.amount,
            count: 1,
            lastDate: t.date,
          });
        }
      });

    const entries = Array.from(map.values()).map((m) => ({
      ...m,
      avgTicket: m.count > 0 ? m.amount / m.count : 0,
    }));

    const byValue = [...entries].sort((a, b) => b.amount - a.amount).slice(0, 6);
    const byFrequency = [...entries]
      .sort((a, b) => b.count - a.count || b.amount - a.amount)
      .slice(0, 6);

    return { byValue, byFrequency };
  }, [monthTransactions]);

  // 1. Income vs Expense Cashflow (6 or 12 months ending at selectedMonth)
  const cashflowSeries = useMemo(() => {
    const months = Array.from({ length: cashflowRange }, (_, idx) => {
      const key = shiftMonthKey(selectedMonth, idx - (cashflowRange - 1));
      const mTxs = transactions.filter((t) => t.date.startsWith(key));
      const income = mTxs
        .filter((t) => t.type === 'income')
        .reduce((s, t) => s + t.amount, 0);
      const expense = mTxs
        .filter((t) => t.type === 'expense')
        .reduce((s, t) => s + t.amount, 0);
      const net = income - expense;
      const rate = income > 0 ? Math.round((net / income) * 100) : null;
      return {
        key,
        shortLabel: formatMonthShort(key),
        fullLabel: formatMonthYear(key),
        income,
        expense,
        net,
        rate,
      };
    });

    const maxValue = Math.max(
      1,
      ...months.map((m) => Math.max(m.income, m.expense))
    );
    const totalRangeIncome = months.reduce((s, m) => s + m.income, 0);
    const totalRangeExpense = months.reduce((s, m) => s + m.expense, 0);

    return {
      months,
      maxValue,
      totalRangeIncome,
      totalRangeExpense,
      hasData: totalRangeIncome > 0 || totalRangeExpense > 0,
    };
  }, [transactions, selectedMonth, cashflowRange]);

  const activeCashflowItem = useMemo(() => {
    const targetKey = hoveredCashflowMonth ?? selectedMonth;
    return (
      cashflowSeries.months.find((m) => m.key === targetKey) ??
      cashflowSeries.months[cashflowSeries.months.length - 1]
    );
  }, [cashflowSeries.months, hoveredCashflowMonth, selectedMonth]);

  // 2. Spending by Weekday
  const weekdayStats = useMemo(() => {
    const sourceExpenses =
      weekdayScope === 'month'
        ? monthTransactions.filter((t) => t.type === 'expense')
        : transactions.filter((t) => t.type === 'expense');

    const buckets = Array.from({ length: 7 }, (_, i) => ({
      index: i,
      label: WEEKDAY_LABELS[i],
      fullLabel: WEEKDAY_FULL[i],
      total: 0,
      count: 0,
      uniqueDays: new Set<string>(),
    }));

    sourceExpenses.forEach((t) => {
      const idx = parseLocalWeekdayIndex(t.date);
      buckets[idx].total += t.amount;
      buckets[idx].count += 1;
      buckets[idx].uniqueDays.add(t.date);
    });

    const totalAll = buckets.reduce((s, b) => s + b.total, 0);
    const maxTotal = Math.max(1, ...buckets.map((b) => b.total));

    const enriched = buckets.map((b) => ({
      index: b.index,
      label: b.label,
      fullLabel: b.fullLabel,
      total: b.total,
      count: b.count,
      avgPerActiveDay: b.uniqueDays.size > 0 ? b.total / b.uniqueDays.size : 0,
      sharePct: totalAll > 0 ? Math.round((b.total / totalAll) * 100) : 0,
      barPct: totalAll > 0 ? Math.round((b.total / maxTotal) * 100) : 0,
    }));

    const peakDay =
      totalAll > 0
        ? [...enriched].sort((a, b) => b.total - a.total)[0]
        : null;

    const weekendTotal = enriched[5].total + enriched[6].total;
    const weekendShare = totalAll > 0 ? Math.round((weekendTotal / totalAll) * 100) : 0;

    return {
      days: enriched,
      totalAll,
      peakDay,
      weekendTotal,
      weekendShare,
    };
  }, [monthTransactions, transactions, weekdayScope]);

  // 3. Annual Summary ("Resumo do Ano")
  const availableYears = useMemo(() => {
    const years = new Set<string>([String(new Date().getFullYear()), selectedMonth.slice(0, 4)]);
    transactions.forEach((t) => {
      const y = t.date.slice(0, 4);
      if (/^\d{4}$/.test(y)) years.add(y);
    });
    return Array.from(years).sort();
  }, [transactions, selectedMonth]);

  const annualSummary = useMemo(() => {
    const yearTxs = transactions.filter((t) => t.date.startsWith(`${selectedYear}-`));
    const yearIncomes = yearTxs.filter((t) => t.type === 'income');
    const yearExpenses = yearTxs.filter((t) => t.type === 'expense');

    const totalYearIncome = yearIncomes.reduce((s, t) => s + t.amount, 0);
    const totalYearExpense = yearExpenses.reduce((s, t) => s + t.amount, 0);
    const netYear = totalYearIncome - totalYearExpense;
    const annualSavingsRate =
      totalYearIncome > 0
        ? Math.max(0, Math.round((netYear / totalYearIncome) * 100))
        : 0;

    // Per-month aggregation inside the year
    const monthsInYear = Array.from({ length: 12 }, (_, idx) => {
      const key = `${selectedYear}-${String(idx + 1).padStart(2, '0')}`;
      const inc = yearIncomes
        .filter((t) => t.date.startsWith(key))
        .reduce((s, t) => s + t.amount, 0);
      const exp = yearExpenses
        .filter((t) => t.date.startsWith(key))
        .reduce((s, t) => s + t.amount, 0);
      return {
        key,
        label: new Intl.DateTimeFormat('pt-PT', { month: 'long' }).format(
          new Date(parseInt(selectedYear, 10), idx, 1)
        ),
        income: inc,
        expense: exp,
        net: inc - exp,
        hasActivity: inc > 0 || exp > 0,
      };
    });

    const activeMonths = monthsInYear.filter((m) => m.hasActivity);
    const bestSavingsMonth =
      activeMonths.length > 0
        ? [...activeMonths].sort((a, b) => b.net - a.net)[0]
        : null;
    const highestExpenseMonth =
      activeMonths.filter((m) => m.expense > 0).length > 0
        ? [...activeMonths].sort((a, b) => b.expense - a.expense)[0]
        : null;

    // Top Category of the year
    const catTotals = new Map<string, number>();
    yearExpenses.forEach((t) => {
      catTotals.set(t.categoryId, (catTotals.get(t.categoryId) || 0) + t.amount);
    });
    const topCatEntry =
      catTotals.size > 0
        ? [...catTotals.entries()].sort((a, b) => b[1] - a[1])[0]
        : null;
    const topCategory = topCatEntry
      ? {
          name: categoryMap.get(topCatEntry[0])?.name || 'Outros',
          color: categoryMap.get(topCatEntry[0])?.color || '#34D399',
          amount: topCatEntry[1],
          sharePct:
            totalYearExpense > 0
              ? Math.round((topCatEntry[1] / totalYearExpense) * 100)
              : 0,
        }
      : null;

    // Most frequent merchant of the year
    const yearMerchants = new Map<string, { name: string; count: number; amount: number }>();
    yearExpenses.forEach((t) => {
      const cleanName = t.description.trim().replace(/\s+/g, ' ') || 'Sem descrição';
      const key = cleanName.toLowerCase();
      const prev = yearMerchants.get(key);
      if (prev) {
        prev.count += 1;
        prev.amount += t.amount;
      } else {
        yearMerchants.set(key, { name: cleanName, count: 1, amount: t.amount });
      }
    });
    const topMerchant =
      yearMerchants.size > 0
        ? [...yearMerchants.values()].sort(
            (a, b) => b.count - a.count || b.amount - a.amount
          )[0]
        : null;

    // Largest single expense
    const largestExpense =
      yearExpenses.length > 0
        ? [...yearExpenses].sort((a, b) => b.amount - a.amount)[0]
        : null;

    // Active expense days vs total days tracked in the year
    const distinctExpenseDays = new Set(yearExpenses.map((t) => t.date)).size;
    const now = new Date();
    const yearNum = parseInt(selectedYear, 10);
    const isCurrentYear = now.getFullYear() === yearNum;
    const isFutureYear = yearNum > now.getFullYear();
    const startOfYear = new Date(yearNum, 0, 1);
    const isLeapYear = (yearNum % 4 === 0 && yearNum % 100 !== 0) || yearNum % 400 === 0;
    const daysElapsed = isFutureYear
      ? 0
      : isCurrentYear
      ? Math.max(
          1,
          Math.floor((now.getTime() - startOfYear.getTime()) / (1000 * 60 * 60 * 24)) + 1
        )
      : isLeapYear
      ? 366
      : 365;
    const noSpendDays = Math.max(0, daysElapsed - distinctExpenseDays);

    return {
      totalCount: yearTxs.length,
      totalYearIncome,
      totalYearExpense,
      netYear,
      annualSavingsRate,
      activeMonthsCount: activeMonths.length,
      bestSavingsMonth,
      highestExpenseMonth,
      topCategory,
      topMerchant,
      largestExpense,
      noSpendDays,
      daysElapsed,
      avgMonthlyExpense:
        activeMonths.length > 0 ? totalYearExpense / activeMonths.length : 0,
    };
  }, [transactions, selectedYear, categoryMap]);

  const yearIndex = availableYears.indexOf(selectedYear);

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#141513] dark:text-[#F2EFE9]">
            Estatísticas
          </h1>
          <p className="text-sm text-[#6B6860] dark:text-[#9A968C] mt-1">
            Comparação mensal, fluxo de receitas e despesas, hábitos semanais e resumo anual.
          </p>
        </div>

        <input
          type="month"
          value={selectedMonth}
          onChange={(e) => {
            if (e.target.value) {
              setSelectedMonth(e.target.value);
              setSelectedYear(e.target.value.slice(0, 4));
            }
          }}
          className="h-9 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-3 text-xs font-mono text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:outline-none shrink-0 self-start sm:self-auto"
        />
      </div>

      {/* Architectural KPI Strip with MoM Comparison */}
      <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-[#E4E0D8] dark:bg-white/[0.08] grid grid-cols-1 sm:grid-cols-3 gap-px overflow-hidden">
        <div className="surface-obsidian bg-obsidian-grid p-6 text-[#F5F3EE]">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#B8B4AA]">Taxa de poupança</span>
            {hasPrevData && prevIncome > 0 && (
              <span
                className={`text-xs font-mono tabular-nums ${
                  savingsRateDiffPp >= 0 ? 'text-[#34D399]' : 'text-rose-400'
                }`}
              >
                {savingsRateDiffPp >= 0 ? `+${savingsRateDiffPp}` : `−${Math.abs(savingsRateDiffPp)}`} pp vs. {prevMonthLabel}
              </span>
            )}
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-[#34D399] tabular-nums">
            {savingsRate}%
          </p>
          <p className="mt-1.5 text-xs text-[#B8B4AA] font-mono tabular-nums">
            {formatEuro(Math.max(0, netSavings))} poupados
            {hasPrevData ? ` · ${formatSignedEuro(netSavings - prevNetSavings)} vs. ${prevMonthLabel}` : ''}
          </p>
        </div>

        <div className="bg-white dark:bg-[#151817] p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#6B6860] dark:text-[#9A968C]">
              Despesas do mês
            </span>
            {expenseMoMPct !== null && (
              <span
                className={`text-xs font-mono tabular-nums ${
                  expenseMoMPct > 0
                    ? 'text-[#C8372D] dark:text-rose-400'
                    : 'text-[#0C6B4D] dark:text-[#34D399]'
                }`}
              >
                {expenseMoMPct > 0 ? `+${expenseMoMPct}%` : `${expenseMoMPct}%`} vs. {prevMonthLabel}
              </span>
            )}
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-[#C8372D] dark:text-rose-400 tabular-nums">
            -{formatEuro(totalExpense)}
          </p>
          <p className="mt-1.5 text-xs text-[#6B6860] dark:text-[#9A968C] font-mono tabular-nums">
            {monthTransactions.filter((t) => t.type === 'expense').length} saídas
            {prevExpense > 0
              ? ` · ${formatSignedEuro(expenseMoMDiff)} vs. ${prevMonthLabel}`
              : ` · sem registo em ${prevMonthLabel}`}
          </p>
        </div>

        <div className="bg-white dark:bg-[#151817] p-6">
          <div className="flex items-center justify-between gap-2">
            <span className="text-xs font-medium text-[#6B6860] dark:text-[#9A968C]">
              Receitas do mês
            </span>
            {incomeMoMPct !== null && (
              <span
                className={`text-xs font-mono tabular-nums ${
                  incomeMoMPct >= 0
                    ? 'text-[#0C6B4D] dark:text-[#34D399]'
                    : 'text-[#C8372D] dark:text-rose-400'
                }`}
              >
                {incomeMoMPct > 0 ? `+${incomeMoMPct}%` : `${incomeMoMPct}%`} vs. {prevMonthLabel}
              </span>
            )}
          </div>
          <p className="mt-2 font-display text-3xl font-semibold text-[#0C6B4D] dark:text-[#34D399] tabular-nums">
            +{formatEuro(totalIncome)}
          </p>
          <p className="mt-1.5 text-xs text-[#6B6860] dark:text-[#9A968C] font-mono tabular-nums">
            {monthTransactions.filter((t) => t.type === 'income').length} entradas
            {prevIncome > 0
              ? ` · ${formatSignedEuro(incomeMoMDiff)} vs. ${prevMonthLabel}`
              : ` · sem registo em ${prevMonthLabel}`}
          </p>
        </div>
      </section>

      {/* Income vs Expense Multi-Month Evolution (6 or 12 months) */}
      <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] p-6 sm:p-8 space-y-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">
              Receitas vs. Despesas
            </h2>
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-0.5">
              Evolução dos últimos {cashflowRange} meses até {formatMonthYear(selectedMonth)}. Clica num mês para inspecionar.
            </p>
          </div>

          <div className="flex items-center gap-4 self-start sm:self-auto">
            <div className="hidden md:flex items-center gap-4 text-xs text-[#6B6860] dark:text-[#9A968C]">
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#0C6B4D] dark:bg-[#34D399]" />
                Receitas
              </span>
              <span className="inline-flex items-center gap-1.5">
                <span className="h-2.5 w-2.5 rounded-xs bg-[#C8372D] dark:bg-rose-400" />
                Despesas
              </span>
            </div>

            <div className="inline-flex items-center rounded-xl bg-[#F2EFE8] dark:bg-white/[0.06] p-1">
              <button
                type="button"
                onClick={() => setCashflowRange(6)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition whitespace-nowrap shrink-0 ${
                  cashflowRange === 6
                    ? 'bg-white dark:bg-[#1E211F] text-[#141513] dark:text-[#F2EFE9] shadow-xs'
                    : 'text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9]'
                }`}
              >
                6 meses
              </button>
              <button
                type="button"
                onClick={() => setCashflowRange(12)}
                className={`px-3 py-1.5 text-xs font-medium rounded-lg transition whitespace-nowrap shrink-0 ${
                  cashflowRange === 12
                    ? 'bg-white dark:bg-[#1E211F] text-[#141513] dark:text-[#F2EFE9] shadow-xs'
                    : 'text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9]'
                }`}
              >
                12 meses
              </button>
            </div>
          </div>
        </div>

        {/* Active / Hovered Month Live Telemetry Line */}
        {activeCashflowItem && (
          <div className="flex flex-wrap items-center justify-between gap-3 border-y border-[#F0EDE5] dark:border-white/[0.06] py-3 text-xs">
            <span className="font-semibold text-[#141513] dark:text-[#F2EFE9] first-letter:uppercase">
              {activeCashflowItem.fullLabel}
            </span>
            <div className="flex flex-wrap items-center gap-4 sm:gap-6 font-mono tabular-nums">
              <span className="text-[#0C6B4D] dark:text-[#34D399]">
                Receitas +{formatEuro(activeCashflowItem.income)}
              </span>
              <span className="text-[#C8372D] dark:text-rose-400">
                Despesas −{formatEuro(activeCashflowItem.expense)}
              </span>
              <span
                className={`font-semibold ${
                  activeCashflowItem.net >= 0
                    ? 'text-[#141513] dark:text-[#F2EFE9]'
                    : 'text-[#C8372D] dark:text-rose-400'
                }`}
              >
                Saldo {formatSignedEuro(activeCashflowItem.net)}
                {activeCashflowItem.rate !== null ? ` (${activeCashflowItem.rate}%)` : ''}
              </span>
            </div>
          </div>
        )}

        {!cashflowSeries.hasData ? (
          <p className="text-xs text-[#6B6860] dark:text-[#9A968C] py-8 text-center">
            Sem movimentos nos últimos {cashflowRange} meses para gerar comparação.
          </p>
        ) : (
          <div
            className="grid gap-1 sm:gap-3 pt-2"
            style={{
              gridTemplateColumns: `repeat(${cashflowSeries.months.length}, minmax(0, 1fr))`,
            }}
            onPointerLeave={() => setHoveredCashflowMonth(null)}
          >
            {cashflowSeries.months.map((m) => {
              const incH =
                m.income > 0
                  ? Math.max(6, Math.round((m.income / cashflowSeries.maxValue) * 100))
                  : 0;
              const expH =
                m.expense > 0
                  ? Math.max(6, Math.round((m.expense / cashflowSeries.maxValue) * 100))
                  : 0;
              const isSelected = m.key === selectedMonth;
              const isHovered = m.key === hoveredCashflowMonth;
              const barWidthClass =
                cashflowRange === 12 ? 'w-1.5 sm:w-3' : 'w-2.5 sm:w-3.5';

              return (
                <button
                  key={m.key}
                  type="button"
                  onClick={() => {
                    setSelectedMonth(m.key);
                    setSelectedYear(m.key.slice(0, 4));
                  }}
                  onPointerEnter={() => setHoveredCashflowMonth(m.key)}
                  onFocus={() => setHoveredCashflowMonth(m.key)}
                  title={`${m.fullLabel} — Receitas: ${formatEuro(m.income)} | Despesas: ${formatEuro(m.expense)}`}
                  className={`group flex flex-col items-center rounded-xl px-0.5 sm:px-1 py-2 transition focus:outline-none ${
                    isSelected
                      ? 'bg-[#F5F3EE] dark:bg-white/[0.06]'
                      : isHovered
                      ? 'bg-[#FAF9F6] dark:bg-white/[0.03]'
                      : ''
                  }`}
                >
                  <div className="h-36 w-full flex items-end justify-center gap-0.5 sm:gap-1.5 border-b border-[#E4E0D8] dark:border-white/[0.08] pb-1.5 px-0.5">
                    <div
                      className={`${barWidthClass} rounded-t-[3px] transition-all duration-200 ${
                        m.income > 0
                          ? 'bg-[#0C6B4D] dark:bg-[#34D399]'
                          : 'bg-[#E4E0D8] dark:bg-white/[0.08] h-[3px]'
                      } ${hoveredCashflowMonth && !isHovered && !isSelected ? 'opacity-65' : ''}`}
                      style={m.income > 0 ? { height: `${incH}%` } : undefined}
                    />
                    <div
                      className={`${barWidthClass} rounded-t-[3px] transition-all duration-200 ${
                        m.expense > 0
                          ? 'bg-[#C8372D] dark:bg-rose-400'
                          : 'bg-[#E4E0D8] dark:bg-white/[0.08] h-[3px]'
                      } ${hoveredCashflowMonth && !isHovered && !isSelected ? 'opacity-65' : ''}`}
                      style={m.expense > 0 ? { height: `${expH}%` } : undefined}
                    />
                  </div>
                  <span
                    className={`mt-2 text-[10px] sm:text-[11px] font-mono capitalize ${
                      isSelected
                        ? 'font-semibold text-[#0C6B4D] dark:text-[#34D399]'
                        : 'text-[#6B6860] dark:text-[#9A968C]'
                    }`}
                  >
                    {m.shortLabel}
                  </span>
                  <span
                    className={`hidden sm:block text-[10px] font-mono tabular-nums ${
                      m.net > 0
                        ? 'text-[#0C6B4D] dark:text-[#34D399]'
                        : m.net < 0
                        ? 'text-[#C8372D] dark:text-rose-400'
                        : 'text-[#9A968C]'
                    }`}
                  >
                    {m.income === 0 && m.expense === 0
                      ? '—'
                      : `${m.net >= 0 ? '+' : '−'}${Math.round(Math.abs(m.net))}€`}
                  </span>
                </button>
              );
            })}
          </div>
        )}
      </section>

      {/* Architectural Telemetry Workspace: Categories + MoM + Daily Pace + Top by Value */}
      <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-[#E4E0D8] dark:bg-white/[0.08] grid grid-cols-1 lg:grid-cols-12 gap-px overflow-hidden">
        {/* Category Donut + Breakdown Bars with MoM Delta */}
        <div className="lg:col-span-7 bg-white dark:bg-[#151817] p-6 sm:p-8">
          <div className="flex items-center justify-between mb-6 gap-3">
            <h2 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">
              Despesas por categoria
            </h2>
            <span className="text-xs font-mono text-[#6B6860] dark:text-[#9A968C]">
              % do total · vs. {prevMonthLabel}
            </span>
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

            {/* Category Bars with MoM */}
            <div className="sm:col-span-7">
              {categorySpending.length === 0 ? (
                <p className="text-xs text-[#6B6860] dark:text-[#9A968C] py-6 text-center sm:text-left">
                  Sem despesas registadas neste mês. Regista um movimento ou importa um extrato CSV.
                </p>
              ) : (
                <div className="space-y-3.5">
                  {categorySpending.map((item) => (
                    <div key={item.id} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="h-2.5 w-2.5 rounded-xs shrink-0"
                            style={{ backgroundColor: item.color || '#0C6B4D' }}
                          />
                          <span className="font-semibold text-[#141513] dark:text-[#F2EFE9] truncate">
                            {item.name}
                          </span>
                        </div>
                        <div className="flex items-center gap-2.5 font-mono tabular-nums shrink-0">
                          {item.momPct !== null ? (
                            <span
                              title={`${prevMonthLabel}: ${formatEuro(item.prevSpent)}`}
                              className={`text-[11px] ${
                                item.momPct > 0
                                  ? 'text-[#C8372D] dark:text-rose-400'
                                  : item.momPct < 0
                                  ? 'text-[#0C6B4D] dark:text-[#34D399]'
                                  : 'text-[#8B877E]'
                              }`}
                            >
                              {item.momPct > 0 ? `+${item.momPct}%` : `${item.momPct}%`}
                            </span>
                          ) : item.spent > 0 && prevExpense > 0 ? (
                            <span className="text-[11px] text-[#8B877E]">novo</span>
                          ) : null}
                          <span className="text-[#6B6860] dark:text-[#9A968C]">
                            {item.percentOfTotal}%
                          </span>
                          <span className="font-semibold text-[#141513] dark:text-[#F2EFE9]">
                            {formatEuro(item.spent)}
                          </span>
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

        {/* Daily Spending Pace + Top Merchants by Value */}
        <div className="lg:col-span-5 bg-[#FAF9F6] dark:bg-[#121413] p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div>
            <div className="flex items-center justify-between mb-3">
              <h2 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">
                Ritmo diário
              </h2>
              <span className="text-[11px] font-mono text-[#6B6860] dark:text-[#9A968C]">
                1 – {dailyPace.days.length}
              </span>
            </div>

            <div className="h-24 flex items-end gap-[3px] border-b border-[#E4E0D8] dark:border-white/[0.08] pb-1.5 pt-2">
              {dailyPace.days.map((d) => {
                const pct = dailyPace.hasData
                  ? Math.round((d.spent / dailyPace.maxSpent) * 100)
                  : 0;
                return (
                  <div
                    key={d.dateStr}
                    title={`${d.dateStr}: ${formatEuro(d.spent)}`}
                    className="flex-1 h-full flex items-end"
                  >
                    <div
                      className={`w-full rounded-t-[2px] transition-all duration-300 ${
                        d.spent > 0
                          ? 'bg-[#C8372D] dark:bg-rose-400'
                          : 'bg-[#DCD7CD] dark:bg-white/[0.1] h-[3px]'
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
              <h3 className="font-display text-base font-semibold text-[#141513] dark:text-[#F2EFE9]">
                Maiores despesas
              </h3>
              <span className="text-xs text-[#6B6860] dark:text-[#9A968C]">Por valor</span>
            </div>

            {merchantStats.byValue.length === 0 ? (
              <p className="text-xs text-[#6B6860] dark:text-[#9A968C] py-4 text-center">
                Nenhuma despesa registada neste mês.
              </p>
            ) : (
              <div className="divide-y divide-[#E4E0D8] dark:divide-white/[0.06]">
                {merchantStats.byValue.map((m, idx) => (
                  <div key={m.name} className="py-2.5 flex items-center justify-between gap-3 text-xs">
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="w-4 text-[#8B877E] font-mono tabular-nums shrink-0">
                        {idx + 1}.
                      </span>
                      <span className="font-semibold text-[#141513] dark:text-[#F2EFE9] truncate">
                        {m.name}
                      </span>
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

      {/* Weekday Habits + Top Entities by Frequency */}
      <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-[#E4E0D8] dark:bg-white/[0.08] grid grid-cols-1 lg:grid-cols-12 gap-px overflow-hidden">
        {/* Gastos por Dia da Semana */}
        <div className="lg:col-span-6 bg-white dark:bg-[#151817] p-6 sm:p-8 flex flex-col justify-between space-y-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div>
              <h2 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">
                Gastos por dia da semana
              </h2>
              <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-0.5">
                {weekdayStats.peakDay
                  ? `${weekdayStats.peakDay.fullLabel} concentra ${weekdayStats.peakDay.sharePct}% · Fim de semana ${weekdayStats.weekendShare}%`
                  : 'Distribuição semanal de saídas'}
              </p>
            </div>

            <div className="inline-flex items-center rounded-xl bg-[#F2EFE8] dark:bg-white/[0.06] p-1">
              <button
                type="button"
                onClick={() => setWeekdayScope('month')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition whitespace-nowrap shrink-0 ${
                  weekdayScope === 'month'
                    ? 'bg-white dark:bg-[#1E211F] text-[#141513] dark:text-[#F2EFE9] shadow-xs'
                    : 'text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9]'
                }`}
              >
                Este mês
              </button>
              <button
                type="button"
                onClick={() => setWeekdayScope('all')}
                className={`px-2.5 py-1 text-xs font-medium rounded-lg transition whitespace-nowrap shrink-0 ${
                  weekdayScope === 'all'
                    ? 'bg-white dark:bg-[#1E211F] text-[#141513] dark:text-[#F2EFE9] shadow-xs'
                    : 'text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9]'
                }`}
              >
                Histórico
              </button>
            </div>
          </div>

          {weekdayStats.totalAll === 0 ? (
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C] py-8 text-center">
              Sem despesas registadas para analisar dias da semana.
            </p>
          ) : (
            <div className="space-y-3">
              {weekdayStats.days.map((d) => {
                const isPeak = weekdayStats.peakDay?.index === d.index;
                const isWeekend = d.index >= 5;
                return (
                  <div key={d.label} className="space-y-1">
                    <div className="flex items-center justify-between text-xs gap-3">
                      <div className="flex items-center gap-2.5 min-w-0">
                        <span
                          className={`w-8 font-mono font-semibold shrink-0 ${
                            isPeak
                              ? 'text-[#0C6B4D] dark:text-[#34D399]'
                              : 'text-[#141513] dark:text-[#F2EFE9]'
                          }`}
                        >
                          {d.label}
                        </span>
                        <span className="text-[#6B6860] dark:text-[#9A968C] truncate">
                          {d.count} {d.count === 1 ? 'movimento' : 'movimentos'}
                          {d.avgPerActiveDay > 0
                            ? ` · média ${formatEuro(d.avgPerActiveDay)}/dia`
                            : ''}
                        </span>
                      </div>
                      <div className="flex items-center gap-3 font-mono tabular-nums shrink-0">
                        <span className="text-[#6B6860] dark:text-[#9A968C]">{d.sharePct}%</span>
                        <span className="font-semibold text-[#141513] dark:text-[#F2EFE9]">
                          {formatEuro(d.total)}
                        </span>
                      </div>
                    </div>
                    <div className="w-full bg-[#EFECE4] dark:bg-white/[0.08] rounded-full h-1.5 overflow-hidden">
                      <div
                        className={`h-1.5 rounded-full transition-all duration-300 ${
                          isPeak
                            ? 'bg-[#0C6B4D] dark:bg-[#34D399]'
                            : isWeekend
                            ? 'bg-[#D4AF63]'
                            : 'bg-[#8B877E] dark:bg-white/35'
                        }`}
                        style={{ width: `${Math.max(d.total > 0 ? 3 : 0, d.barPct)}%` }}
                      />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Top Entidades por Frequência */}
        <div className="lg:col-span-6 bg-[#FAF9F6] dark:bg-[#121413] p-6 sm:p-8 flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between mb-4 gap-3">
              <div>
                <h2 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">
                  Top entidades por frequência
                </h2>
                <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-0.5">
                  Onde fazes mais compras em {formatMonthYear(selectedMonth)}
                </p>
              </div>
              <span className="text-xs font-mono text-[#6B6860] dark:text-[#9A968C] shrink-0">
                Idas · Média
              </span>
            </div>

            {merchantStats.byFrequency.length === 0 ? (
              <p className="text-xs text-[#6B6860] dark:text-[#9A968C] py-8 text-center">
                Nenhuma despesa registada neste mês.
              </p>
            ) : (
              <div className="divide-y divide-[#E4E0D8] dark:divide-white/[0.06]">
                {merchantStats.byFrequency.map((m, idx) => (
                  <div
                    key={m.name}
                    className="py-3 flex items-center justify-between gap-4 text-xs"
                  >
                    <div className="flex items-start gap-3 min-w-0">
                      <span className="w-4 text-[#8B877E] font-mono tabular-nums shrink-0 pt-0.5">
                        {idx + 1}.
                      </span>
                      <div className="min-w-0">
                        <p className="font-semibold text-[#141513] dark:text-[#F2EFE9] truncate">
                          {m.name}
                        </p>
                        <p className="text-[11px] text-[#6B6860] dark:text-[#9A968C] font-mono tabular-nums mt-0.5">
                          {m.count} {m.count === 1 ? 'movimento' : 'movimentos'} · média{' '}
                          {formatEuro(m.avgTicket)}
                        </p>
                      </div>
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

      {/* Annual Summary ("Resumo do Ano") */}
      <section className="surface-obsidian bg-obsidian-grid rounded-2xl border border-[#262927] text-[#F5F3EE] overflow-hidden shadow-[0_24px_48px_-24px_rgba(20,21,19,0.35)]">
        <div className="p-6 sm:p-8 border-b border-white/[0.1] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <p className="text-xs font-mono text-[#D4AF63]">Resumo anual · {selectedYear}</p>
            <h2 className="mt-1 font-display text-2xl font-semibold tracking-tight text-white">
              O teu ano financeiro em números
            </h2>
          </div>

          <div className="inline-flex items-center gap-1 rounded-xl border border-white/[0.14] bg-white/[0.06] p-1 self-start sm:self-auto">
            <button
              type="button"
              aria-label="Ano anterior"
              disabled={yearIndex <= 0}
              onClick={() => yearIndex > 0 && setSelectedYear(availableYears[yearIndex - 1])}
              className="p-1.5 rounded-lg text-[#B8B4AA] hover:text-white hover:bg-white/[0.08] disabled:opacity-30 disabled:pointer-events-none transition"
            >
              <ChevronLeft className="h-4 w-4" />
            </button>
            <span className="px-3 text-xs font-mono font-semibold text-white tabular-nums">
              {selectedYear}
            </span>
            <button
              type="button"
              aria-label="Ano seguinte"
              disabled={yearIndex === -1 || yearIndex >= availableYears.length - 1}
              onClick={() =>
                yearIndex >= 0 &&
                yearIndex < availableYears.length - 1 &&
                setSelectedYear(availableYears[yearIndex + 1])
              }
              className="p-1.5 rounded-lg text-[#B8B4AA] hover:text-white hover:bg-white/[0.08] disabled:opacity-30 disabled:pointer-events-none transition"
            >
              <ChevronRight className="h-4 w-4" />
            </button>
          </div>
        </div>

        {annualSummary.totalCount === 0 ? (
          <div className="p-8 text-center text-xs text-[#A39F95]">
            Sem movimentos registados em {selectedYear}. Seleciona outro ano ou importa o teu extrato bancário.
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-px bg-white/[0.08]">
            {/* 1. Balanço anual */}
            <div className="bg-[#131514]/95 p-6">
              <span className="text-[11px] font-medium text-[#A39F95]">Balanço líquido anual</span>
              <p
                className={`mt-2 font-display text-2xl font-semibold tabular-nums ${
                  annualSummary.netYear >= 0 ? 'text-[#34D399]' : 'text-rose-400'
                }`}
              >
                {formatSignedEuro(annualSummary.netYear)}
              </p>
              <p className="mt-2 text-xs text-[#B8B4AA] font-mono tabular-nums">
                +{formatEuro(annualSummary.totalYearIncome)} / −{formatEuro(annualSummary.totalYearExpense)}
              </p>
            </div>

            {/* 2. Taxa de poupança & média mensal */}
            <div className="bg-[#131514]/95 p-6">
              <span className="text-[11px] font-medium text-[#A39F95]">
                Taxa de poupança anual
              </span>
              <p className="mt-2 font-display text-2xl font-semibold text-white tabular-nums">
                {annualSummary.annualSavingsRate}%
              </p>
              <p className="mt-2 text-xs text-[#B8B4AA] font-mono tabular-nums">
                Média {formatEuro(annualSummary.avgMonthlyExpense)}/mês · {annualSummary.activeMonthsCount}{' '}
                {annualSummary.activeMonthsCount === 1 ? 'mês ativo' : 'meses ativos'}
              </p>
            </div>

            {/* 3. Melhor mês de poupança */}
            <div className="bg-[#131514]/95 p-6">
              <span className="text-[11px] font-medium text-[#A39F95]">Melhor mês do ano</span>
              <p className="mt-2 font-display text-2xl font-semibold text-white capitalize truncate">
                {annualSummary.bestSavingsMonth ? annualSummary.bestSavingsMonth.label : '—'}
              </p>
              <p className="mt-2 text-xs text-[#34D399] font-mono tabular-nums">
                {annualSummary.bestSavingsMonth
                  ? `${formatSignedEuro(annualSummary.bestSavingsMonth.net)} de saldo`
                  : 'Sem dados'}
              </p>
            </div>

            {/* 4. Mês de maior despesa */}
            <div className="bg-[#131514]/95 p-6">
              <span className="text-[11px] font-medium text-[#A39F95]">Mês de maior gasto</span>
              <p className="mt-2 font-display text-2xl font-semibold text-white capitalize truncate">
                {annualSummary.highestExpenseMonth
                  ? annualSummary.highestExpenseMonth.label
                  : '—'}
              </p>
              <p className="mt-2 text-xs text-rose-400 font-mono tabular-nums">
                {annualSummary.highestExpenseMonth
                  ? `−${formatEuro(annualSummary.highestExpenseMonth.expense)} gastos`
                  : 'Sem despesas'}
              </p>
            </div>

            {/* 5. Categoria nº 1 */}
            <div className="bg-[#131514]/95 p-6">
              <span className="text-[11px] font-medium text-[#A39F95]">Categoria nº 1 do ano</span>
              <div className="mt-2 flex items-center gap-2 min-w-0">
                {annualSummary.topCategory && (
                  <span
                    className="h-2.5 w-2.5 rounded-xs shrink-0"
                    style={{ backgroundColor: annualSummary.topCategory.color }}
                  />
                )}
                <p className="font-display text-xl font-semibold text-white truncate">
                  {annualSummary.topCategory ? annualSummary.topCategory.name : '—'}
                </p>
              </div>
              <p className="mt-2 text-xs text-[#B8B4AA] font-mono tabular-nums">
                {annualSummary.topCategory
                  ? `${formatEuro(annualSummary.topCategory.amount)} · ${annualSummary.topCategory.sharePct}% do ano`
                  : 'Sem despesas'}
              </p>
            </div>

            {/* 6. Entidade mais visitada */}
            <div className="bg-[#131514]/95 p-6">
              <span className="text-[11px] font-medium text-[#A39F95]">Entidade mais frequente</span>
              <p className="mt-2 font-display text-xl font-semibold text-white truncate">
                {annualSummary.topMerchant ? annualSummary.topMerchant.name : '—'}
              </p>
              <p className="mt-2 text-xs text-[#B8B4AA] font-mono tabular-nums">
                {annualSummary.topMerchant
                  ? `${annualSummary.topMerchant.count} ${
                      annualSummary.topMerchant.count === 1 ? 'ida' : 'idas'
                    } · ${formatEuro(annualSummary.topMerchant.amount)}`
                  : 'Sem dados'}
              </p>
            </div>

            {/* 7. Maior compra única */}
            <div className="bg-[#131514]/95 p-6">
              <span className="text-[11px] font-medium text-[#A39F95]">Maior compra única</span>
              <p className="mt-2 font-display text-xl font-semibold text-white tabular-nums">
                {annualSummary.largestExpense
                  ? formatEuro(annualSummary.largestExpense.amount)
                  : '—'}
              </p>
              <p className="mt-2 text-xs text-[#B8B4AA] truncate">
                {annualSummary.largestExpense
                  ? `${annualSummary.largestExpense.description} · ${formatDateShort(
                      annualSummary.largestExpense.date
                    )}`
                  : 'Sem despesas'}
              </p>
            </div>

            {/* 8. Dias sem gastar */}
            <div className="bg-[#131514]/95 p-6">
              <span className="text-[11px] font-medium text-[#A39F95]">Dias sem gastar</span>
              <p className="mt-2 font-display text-2xl font-semibold text-[#D4AF63] tabular-nums">
                {annualSummary.noSpendDays}
              </p>
              <p className="mt-2 text-xs text-[#B8B4AA] font-mono tabular-nums">
                em {annualSummary.daysElapsed} dias de {selectedYear} · {annualSummary.totalCount} mov.
              </p>
            </div>
          </div>
        )}
      </section>

      {/* Budgets Section (rendered only if budgets exist) */}
      {budgets.length > 0 && (
        <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] p-6 space-y-4">
          <h2 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">
            Orçamentos mensais
          </h2>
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
                    <span className="font-semibold text-[#141513] dark:text-[#F2EFE9]">
                      {cat?.name || b.categoryId}
                    </span>
                    <div className="flex items-center gap-3 font-mono tabular-nums">
                      <span className="text-[#6B6860] dark:text-[#9A968C]">
                        {formatEuro(spent)} / {formatEuro(b.monthlyLimit)}
                      </span>
                      <span
                        className={
                          isOver
                            ? 'text-[#C8372D] dark:text-rose-400 font-semibold'
                            : 'text-[#0C6B4D] dark:text-[#34D399] font-semibold'
                        }
                      >
                        {percent}%
                      </span>
                    </div>
                  </div>
                  <div className="w-full bg-[#EFECE4] dark:bg-white/[0.08] rounded-full h-1.5 overflow-hidden">
                    <div
                      className={`h-1.5 rounded-full ${
                        isOver
                          ? 'bg-[#C8372D] dark:bg-rose-400'
                          : percent > 85
                          ? 'bg-amber-600 dark:bg-amber-400'
                          : 'bg-[#0C6B4D] dark:bg-[#34D399]'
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
