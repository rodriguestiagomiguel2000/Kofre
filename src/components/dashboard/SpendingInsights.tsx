import React from 'react';
import { Transaction, TransactionCategory } from '../../types/finance';

interface Props {
  transactions: Transaction[];
  categories: TransactionCategory[];
}

const RAMP = ['#3b63d6', '#7c9dff', '#a9bfff', '#f0b63a', '#8e9ab8'];

const euro = (v: number) =>
  new Intl.NumberFormat('pt-PT', { style: 'currency', currency: 'EUR' }).format(v);

export const SpendingInsights: React.FC<Props> = ({ transactions, categories }) => {
  const now = new Date();
  const month = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
  const today = now.getDate();
  const daysInMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0).getDate();

  const expenses = transactions.filter((t) => t.type === 'expense' && t.date.startsWith(month));
  if (expenses.length === 0) return null;

  // gasto por dia
  const perDay: number[] = Array.from({ length: daysInMonth }, () => 0);
  expenses.forEach((t) => {
    const d = parseInt(t.date.slice(8, 10), 10);
    if (d >= 1 && d <= daysInMonth) perDay[d - 1] += t.amount;
  });
  const total = perDay.reduce((a, b) => a + b, 0);
  const average = total / Math.max(today, 1);
  const max = Math.max(...perDay, 1);
  const bestDay = perDay.indexOf(Math.max(...perDay)) + 1;

  // gasto por categoria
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
    <div className="grid grid-cols-1 md:grid-cols-5 gap-4">
      <section className="md:col-span-3 rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-xl">
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-200">Gasto por dia</h2>
          <span className="text-xs text-slate-400">média {euro(average)} por dia</span>
        </div>
        <div
          className="relative flex items-end gap-[3px] h-28"
          role="img"
          aria-label={`Gasto diário este mês. Total ${euro(total)}. Dia mais caro: ${bestDay}.`}
        >
          {perDay.map((v, i) => {
            const day = i + 1;
            const isToday = day === today;
            const future = day > today;
            return (
              <div key={day} className="flex-1 h-full flex items-end" title={`${day}: ${euro(v)}`}>
                <div
                  className={`w-full rounded-[3px] ${isToday ? 'bg-emerald-400' : 'bg-slate-700'} ${future ? 'opacity-30' : ''}`}
                  style={{ height: `${Math.max((v / max) * 100, v > 0 ? 4 : 1.5)}%` }}
                />
              </div>
            );
          })}
        </div>
        <div className="mt-2 flex justify-between text-[11px] text-slate-400">
          <span>1</span>
          <span>{Math.round(daysInMonth / 2)}</span>
          <span>{daysInMonth}</span>
        </div>
      </section>

      <section className="md:col-span-2 rounded-2xl border border-slate-800 bg-slate-900 p-5 shadow-xl">
        <div className="flex items-baseline justify-between mb-4">
          <h2 className="text-sm font-semibold text-slate-200">Para onde foi o dinheiro</h2>
          <span className="text-xs text-slate-400">{euro(total)}</span>
        </div>
        <div className="flex h-3.5 gap-[2px] overflow-hidden rounded-full" role="img" aria-label="Gasto do mês por categoria">
          {rows.map((r) => (
            <div key={r.name} style={{ flex: r.value, background: r.color }} />
          ))}
        </div>
        <ul className="mt-4 space-y-1">
          {rows.map((r) => (
            <li key={r.name} className="flex min-h-8 items-center gap-2.5 text-sm text-slate-300">
              <span className="h-2.5 w-2.5 shrink-0 rounded-[3px]" style={{ background: r.color }} />
              <span className="truncate">{r.name}</span>
              <span className="ml-auto font-medium text-slate-100">{euro(r.value)}</span>
            </li>
          ))}
        </ul>
      </section>
    </div>
  );
};
