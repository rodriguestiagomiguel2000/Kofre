import React, { useState } from 'react';
import { Transaction, TransactionCategory } from '../../types/finance';

interface Props {
  transactions: Transaction[];
  categories: TransactionCategory[];
}

const RAMP = ['#0C6B4D', '#2A8F6B', '#D4AF63', '#5A5750', '#9A968C'];

const euro = (v: number) =>
  new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(v);

export const SpendingInsights: React.FC<Props> = ({ transactions, categories }) => {
  const [active, setActive] = useState<number | null>(null);

  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const today = now.getDate();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  const expenses = transactions.filter((t) => t.type === 'expense' && t.date.startsWith(month));
  if (expenses.length === 0) return null;

  const perDay: number[] = Array.from({ length: daysInMonth }, () => 0);
  const items: Transaction[][] = Array.from({ length: daysInMonth }, () => []);
  expenses.forEach((t) => {
    const d = parseInt(t.date.slice(8, 10), 10);
    if (d >= 1 && d <= daysInMonth) {
      perDay[d - 1] += t.amount;
      items[d - 1].push(t);
    }
  });

  const total = perDay.reduce((a, b) => a + b, 0);
  const average = total / Math.max(today, 1);
  const max = Math.max(...perDay, 1);
  const avgPct = (average / max) * 100;

  // por omissão: hoje, ou o último dia com gastos se hoje ainda não houve
  let latest = today;
  while (latest > 1 && perDay[latest - 1] === 0) latest--;
  const shown = active ?? latest;
  const shownDate = new Date(now.getFullYear(), now.getMonth(), shown);
  const dateLabel = new Intl.DateTimeFormat('pt-PT', {
    weekday: 'long',
    day: 'numeric',
    month: 'long',
  }).format(shownDate);
  const shownItems = [...items[shown - 1]].sort((a, b) => b.amount - a.amount);
  const shownTotal = perDay[shown - 1];
  const diff = shownTotal - average;

  const byCat = new Map<string, number>();
  expenses.forEach((t) => byCat.set(t.categoryId, (byCat.get(t.categoryId) || 0) + t.amount));
  const sorted = [...byCat.entries()].sort((a, b) => b[1] - a[1]);
  const top = sorted.slice(0, 4);
  const rest = sorted.slice(4).reduce((s, [, v]) => s + v, 0);
  const catName = (id: string) => categories.find((c) => c.id === id)?.name || 'Outros';
  const rows = [
    ...top.map(([id, v], i) => ({ name: catName(id), value: v, color: RAMP[i] })),
    ...(rest > 0 ? [{ name: 'Outras categorias', value: rest, color: RAMP[4] }] : []),
  ];

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
      {/* Daily Spending Pulse */}
      <section className="lg:col-span-7 rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] p-6">
        <div className="flex items-baseline justify-between mb-1">
          <h2 className="font-display text-base font-semibold text-[#141513] dark:text-[#F2EFE9]">
            Gasto por dia
          </h2>
          <span className="text-xs font-mono text-[#6B6860] dark:text-[#9A968C]">
            média {euro(average)}
          </span>
        </div>

        {/* Live day readout */}
        <div className="min-h-[82px] mb-3" aria-live="polite">
          <div className="text-xs text-[#6B6860] dark:text-[#9A968C] first-letter:uppercase">
            {dateLabel}
          </div>
          <div className="flex flex-wrap items-baseline gap-2.5 mt-0.5">
            <span className="font-display text-2xl sm:text-3xl font-semibold tracking-tight text-[#141513] dark:text-[#F2EFE9] tabular-nums">
              {euro(shownTotal)}
            </span>
            {shown <= today && shownTotal > 0 && (
              <span
                className={`text-xs font-mono font-medium ${
                  diff > 0
                    ? 'text-[#C8372D] dark:text-rose-400'
                    : 'text-[#0C6B4D] dark:text-[#34D399]'
                }`}
              >
                {diff > 0 ? '+' : '−'}
                {euro(Math.abs(diff))} que a média
              </span>
            )}
          </div>
          <div className="mt-1 text-xs text-[#6B6860] dark:text-[#9A968C] truncate">
            {shownItems.length === 0
              ? shown > today
                ? 'Ainda não chegou'
                : 'Sem gastos registados'
              : shownItems
                  .slice(0, 3)
                  .map((t) => `${t.description} ${euro(t.amount)}`)
                  .join(' · ') + (shownItems.length > 3 ? ` · +${shownItems.length - 3}` : '')}
          </div>
        </div>

        <div
          className="relative flex items-end gap-[3px] h-28 border-b border-[#E4E0D8] dark:border-white/[0.08] pb-1"
          onPointerLeave={() => setActive(null)}
        >
          <div
            className="pointer-events-none absolute inset-x-0 border-t border-dashed border-[#B8B4AA] dark:border-white/25"
            style={{ bottom: `${avgPct}%` }}
          />
          {perDay.map((v, i) => {
            const day = i + 1;
            const isActive = active === day;
            const isToday = day === today;
            const future = day > today;
            const height = Math.max((v / max) * 100, v > 0 ? 5 : 2);
            return (
              <button
                key={day}
                type="button"
                aria-label={`${day}: ${euro(v)}`}
                onPointerEnter={() => setActive(day)}
                onFocus={() => setActive(day)}
                onBlur={() => setActive(null)}
                onClick={() => setActive(day)}
                className="group relative flex h-full flex-1 items-end focus:outline-none"
              >
                <span
                  className={`block w-full rounded-t-[2px] transition-colors duration-150 ${
                    isActive || (day === latest && active === null)
                      ? 'bg-[#0C6B4D] dark:bg-[#34D399]'
                      : active !== null
                      ? 'bg-[#DCD7CD]/70 dark:bg-white/[0.12]'
                      : 'bg-[#C8C2B6] dark:bg-white/[0.22]'
                  } ${future && !isActive ? 'opacity-30' : ''}`}
                  style={{ height: `${height}%` }}
                />
              </button>
            );
          })}
        </div>

        <div className="mt-2 flex justify-between text-[11px] font-mono text-[#7A766D] dark:text-[#8B877E]">
          <span>1</span>
          <span>{Math.round(daysInMonth / 2)}</span>
          <span>{daysInMonth}</span>
        </div>
      </section>

      {/* Where the Money Went */}
      <section className="lg:col-span-5 rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] p-6 flex flex-col justify-between">
        <div>
          <div className="flex items-baseline justify-between mb-4">
            <h2 className="font-display text-base font-semibold text-[#141513] dark:text-[#F2EFE9]">
              Para onde foi o dinheiro
            </h2>
            <span className="text-xs font-mono font-medium text-[#6B6860] dark:text-[#9A968C] tabular-nums">
              {euro(total)}
            </span>
          </div>

          <div
            className="flex h-3 gap-[2px] overflow-hidden rounded-full bg-[#EFECE4] dark:bg-white/[0.08]"
            role="img"
            aria-label="Gasto do mês por categoria"
          >
            {rows.map((r) => (
              <div key={r.name} style={{ flex: r.value, backgroundColor: r.color }} />
            ))}
          </div>

          <ul className="mt-5 divide-y divide-[#F0EDE5] dark:divide-white/[0.06]">
            {rows.map((r) => (
              <li
                key={r.name}
                className="flex min-h-9 items-center gap-2.5 py-2 text-xs text-[#3E3C37] dark:text-[#D5D1C8]"
              >
                <span
                  className="h-2.5 w-2.5 shrink-0 rounded-xs"
                  style={{ backgroundColor: r.color }}
                />
                <span className="truncate font-medium">{r.name}</span>
                <span className="ml-auto font-mono font-semibold text-[#141513] dark:text-[#F2EFE9] tabular-nums shrink-0">
                  {euro(r.value)}
                </span>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </div>
  );
};
