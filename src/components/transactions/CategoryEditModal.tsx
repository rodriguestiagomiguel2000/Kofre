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

const COLORS = ['#f59e0b', '#f43f5e', '#ec4899', '#a855f7', '#6366f1', '#3b82f6', '#06b6d4', '#10b981', '#84cc16', '#a16207'];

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
  const matches = useMemo(() => countMatches(pattern, transactions, transaction.id), [pattern, transactions, transaction.id]);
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
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/80 backdrop-blur-sm p-4">
      <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0f172a] p-5 shadow-2xl max-h-[92vh] overflow-y-auto">
        <div className="flex items-start justify-between gap-3 mb-3">
          <div className="min-w-0">
            <h3 className="text-base font-bold text-white flex items-center gap-2">
              <Tag className="h-4 w-4 text-emerald-400" /> Mudar categoria
            </h3>
            <p className="text-xs text-slate-400 mt-1 truncate">{transaction.description}</p>
          </div>
          <button onClick={onClose} aria-label="Fechar" className="p-1 text-slate-400 hover:text-white">
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="relative mb-3">
          <Search className="absolute left-3 top-2.5 h-4 w-4 text-slate-500" />
          <input
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Procurar categoria…"
            className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950 pl-9 pr-3 text-sm text-white focus:border-emerald-500 focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-2 gap-2 mb-3 max-h-64 overflow-y-auto pr-1">
          {options.map((c) => (
            <button
              key={c.id}
              onClick={() => setCategoryId(c.id)}
              className={`flex items-center gap-2 rounded-xl border px-3 py-2.5 text-left text-xs font-medium transition ${
                categoryId === c.id
                  ? 'border-emerald-500 bg-emerald-500/10 text-white'
                  : 'border-slate-800 bg-slate-950/60 text-slate-300 hover:border-slate-700'
              }`}
            >
              <span className="h-2.5 w-2.5 rounded-full shrink-0" style={{ backgroundColor: c.color }} />
              <span className="leading-tight">{c.name}</span>
            </button>
          ))}
          {options.length === 0 && <p className="col-span-2 text-xs text-slate-400 py-2">Nenhuma categoria encontrada.</p>}
        </div>

        {!creating ? (
          <button
            onClick={() => {
              setCreating(true);
              setNewName(search.trim());
            }}
            className="mb-4 flex items-center gap-1.5 text-xs font-medium text-emerald-400 hover:text-emerald-300"
          >
            <Plus className="h-3.5 w-3.5" /> Criar nova categoria
          </button>
        ) : (
          <div className="mb-4 rounded-xl border border-slate-800 bg-slate-950/60 p-3">
            <input
              autoFocus
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nome (ex.: Padel, Café da manhã…)"
              maxLength={40}
              className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950 px-3 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
            <div className="mt-2.5 flex flex-wrap gap-2">
              {COLORS.map((c) => (
                <button
                  key={c}
                  onClick={() => setNewColor(c)}
                  aria-label={`Cor ${c}`}
                  className={`h-6 w-6 rounded-full border-2 ${newColor === c ? 'border-white' : 'border-transparent'}`}
                  style={{ backgroundColor: c }}
                />
              ))}
            </div>
            <div className="mt-3 flex justify-end gap-2">
              <button onClick={() => setCreating(false)} className="h-8 px-3 text-xs text-slate-300 hover:text-white">
                Cancelar
              </button>
              <button
                onClick={handleCreate}
                disabled={newName.trim().length < 2}
                className="h-8 rounded-lg bg-emerald-500 px-3 text-xs font-semibold text-slate-950 disabled:opacity-40"
              >
                Criar e escolher
              </button>
            </div>
          </div>
        )}

        <label className="flex items-start gap-2.5 text-xs text-slate-200 mb-2 cursor-pointer">
          <input
            type="checkbox"
            checked={remember}
            onChange={(e) => setRemember(e.target.checked)}
            className="mt-0.5 h-4 w-4 accent-emerald-500"
          />
          <span>Lembrar para todos os movimentos que contenham este texto (passados e futuros)</span>
        </label>

        {remember && (
          <div className="mb-4 pl-6">
            <input
              value={pattern}
              onChange={(e) => setPattern(e.target.value)}
              placeholder="ex.: garrafeira"
              className="w-full h-9 rounded-lg border border-slate-800 bg-slate-950 px-3 text-sm text-white focus:border-emerald-500 focus:outline-none"
            />
            <p className="text-[11px] text-slate-400 mt-1.5">
              {canRemember
                ? `Vai também atualizar ${matches} outro(s) movimento(s) já existente(s).`
                : 'Escreve pelo menos 2 letras do nome do comerciante.'}
            </p>
          </div>
        )}

        <div className="flex justify-end gap-2">
          <button onClick={onClose} className="h-9 rounded-lg px-3 text-xs font-medium text-slate-300 hover:text-white">
            Cancelar
          </button>
          <button
            onClick={() => onSave(categoryId, remember && canRemember ? pattern : null)}
            className="h-9 rounded-lg bg-emerald-500 hover:bg-emerald-400 px-4 text-xs font-semibold text-slate-950 transition"
          >
            Guardar
          </button>
        </div>
      </div>
    </div>
  );
};
