import React, { useMemo, useState } from 'react';
import { X, Tag, Plus, Search } from 'lucide-react';
import { Transaction, TransactionCategory } from '../../types/finance';
import { countMatches, normalizeText, suggestPattern } from '../../services/categoryRules';

interface Props {
  transaction: Transaction;
  transactions: Transaction[];
  categories: TransactionCategory[];
  onClose: () => void;
  onCreateCategory: (name: string, color: string, type: 'expense' | 'income') => string;
  onSave: (categoryId: string, rulePattern: string | null) => void;
}

const COLORS = [
  '#0C6B4D',
  '#f59e0b',
  '#C8372D',
  '#ec4899',
  '#8b5cf6',
  '#3b82f6',
  '#06b6d4',
  '#10b981',
  '#84cc16',
  '#a16207',
];

export const CategoryEditModal: React.FC<Props> = ({
  transaction,
  transactions,
  categories,
  onClose,
  onCreateCategory,
  onSave,
}) => {
  const [categoryId, setCategoryId] = useState(transaction.categoryId);
  const [remember, setRemember] = useState(true);
  const [pattern, setPattern] = useState(() => suggestPattern(transaction.description));
  const [search, setSearch] = useState('');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newColor, setNewColor] = useState(COLORS[0]);

  const txType: 'expense' | 'income' = transaction.type === 'income' ? 'income' : 'expense';
  const options = categories
    .filter((c) => c.type === 'both' || c.type === transaction.type)
    .filter((c) => !search.trim() || normalizeText(c.name).includes(normalizeText(search)));
  const matches = useMemo(
    () => countMatches(pattern, transactions, transaction.id),
    [pattern, transactions, transaction.id],
  );
  const canRemember = pattern.trim().length >= 2;

  const handleCreate = () => {
    if (newName.trim().length < 2) return;
    const id = onCreateCategory(newName, newColor, txType);
    setCategoryId(id);
    setCreating(false);
    setNewName('');
    setSearch('');
  };

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-[#141513]/65 dark:bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-[#E4E0D8] dark:border-white/[0.12] bg-white dark:bg-[#151817] p-6 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#F0EDE5] dark:border-white/[0.08] mb-4">
          <div className="min-w-0">
            <h3 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9] flex items-center gap-2">
              <Tag className="h-4 w-4 text-[#0C6B4D] dark:text-[#34D399]" />
              <span>Mudar categoria</span>
            </h3>
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-0.5 truncate">
              {transaction.description}
            </p>
          </div>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-xl text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9] hover:bg-[#F0EDE5] dark:hover:bg-white/[0.06] transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        <div className="relative mb-3">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-[#8B877E]" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Procurar categoria…"
            className="w-full h-9 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] pl-9 pr-3 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 mb-3 max-h-60 overflow-y-auto pr-1">
          {options.map((c) => (
            <button
              key={c.id}
              type="button"
              onClick={() => setCategoryId(c.id)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2 text-left text-xs font-medium transition ${
                categoryId === c.id
                  ? 'border-[#0C6B4D] dark:border-[#34D399] bg-[#0C6B4D]/10 dark:bg-[#34D399]/15 text-[#141513] dark:text-white font-semibold'
                  : 'border-[#E4E0D8] dark:border-white/[0.08] bg-[#FAF9F6] dark:bg-[#0D0F0E] text-[#3E3C37] dark:text-[#D5D1C8] hover:border-[#C5BFB2] dark:hover:border-white/[0.2]'
              }`}
            >
              <span
                className="h-2.5 w-2.5 rounded-full shrink-0"
                style={{ backgroundColor: c.color }}
              />
              <span className="leading-tight truncate">{c.name}</span>
            </button>
          ))}
          {options.length === 0 && (
            <p className="col-span-2 text-xs text-[#6B6860] dark:text-[#9A968C] py-2">
              Nenhuma categoria encontrada.
            </p>
          )}
        </div>

        {!creating ? (
          <button
            type="button"
            onClick={() => {
              setCreating(true);
              setNewName(search.trim());
            }}
            className="mb-4 inline-flex items-center gap-1.5 text-xs font-semibold text-[#0C6B4D] dark:text-[#34D399] hover:text-[#084D37] dark:hover:text-[#52E0AC] transition"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Criar nova categoria</span>
          </button>
        ) : (
          <div className="mb-4 rounded-xl border border-[#E4E0D8] dark:border-white/[0.1] bg-[#FAF9F6] dark:bg-[#0D0F0E] p-3.5">
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nome (ex.: Padel, Café da manhã…)"
              maxLength={40}
              className="w-full h-9 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:outline-none"
            />
            <div className="mt-2.5 flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setNewColor(c)}
                  aria-label={`Cor ${c}`}
                  className={`h-6 w-6 rounded-full border-2 transition ${
                    newColor === c
                      ? 'border-[#141513] dark:border-white scale-110'
                      : 'border-transparent opacity-80 hover:opacity-100'
                  }`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setCreating(false)}
                className="h-8 px-3 text-xs font-medium text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-white"
              >
                Cancelar
              </button>
              <button
                type="button"
                onClick={handleCreate}
                disabled={newName.trim().length < 2}
                className="h-8 rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-3 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] disabled:opacity-40"
              >
                Criar e escolher
              </button>
            </div>
          </div>
        )}

        <label className="flex items-start gap-2.5 text-xs text-[#3E3C37] dark:text-[#D5D1C8] mb-2 cursor-pointer">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-[#0C6B4D] dark:accent-[#34D399]"
          />
          <span>Lembrar para todos os movimentos que contenham este texto (passados e futuros)</span>
        </label>

        {remember && (
          <div className="mb-4 pl-6">
            <input
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder="ex.: garrafeira"
              className="w-full h-9 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none font-mono"
            />
            <p className="text-[11px] text-[#6B6860] dark:text-[#9A968C] mt-1.5">
              {canRemember
                ? `Vai também atualizar ${matches} outro(s) movimento(s) já existente(s).`
                : 'Escreve pelo menos 2 letras do nome do comerciante.'}
            </p>
          </div>
        )}

        <div className="flex justify-end gap-2 pt-3 border-t border-[#F0EDE5] dark:border-white/[0.08]">
          <button
            type="button"
            onClick={onClose}
            className="h-9 rounded-xl px-4 text-xs font-semibold text-[#6B6860] dark:text-[#9A968C] hover:bg-[#F0EDE5] dark:hover:bg-white/[0.06] transition"
          >
            Cancelar
          </button>
          <button
            type="button"
            onClick={() => onSave(categoryId, remember && canRemember ? pattern : null)}
            className="h-9 rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-5 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition"
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
};
