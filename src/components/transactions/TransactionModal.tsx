import React, { useState } from 'react';
import { X, ArrowDownRight, ArrowUpRight, ArrowLeftRight, Check } from 'lucide-react';
import { BankAccount, SavingsAccount, TransactionCategory, TransactionType } from '../../types/finance';

interface TransactionModalProps {
  isOpen: boolean;
  onClose: () => void;
  onSubmit: (data: {
    description: string;
    amount: number;
    type: TransactionType;
    categoryId: string;
    accountId: string;
    destinationAccountId?: string;
    date: string;
    paymentMethod?: any;
    notes?: string;
  }) => void;
  bankAccounts: BankAccount[];
  savingsAccounts: SavingsAccount[];
  categories: TransactionCategory[];
  initialType?: TransactionType;
}

export const TransactionModal: React.FC<TransactionModalProps> = ({
  isOpen,
  onClose,
  onSubmit,
  bankAccounts,
  savingsAccounts,
  categories,
  initialType = 'expense',
}) => {
  const [type, setType] = useState<TransactionType>(initialType);
  const [description, setDescription] = useState('');
  const [amount, setAmount] = useState('');
  const [categoryId, setCategoryId] = useState(
    categories.find((c) => c.type === initialType || c.type === 'both')?.id || 'other'
  );
  const [accountId, setAccountId] = useState(bankAccounts[0]?.id || '');
  const [destinationAccountId, setDestinationAccountId] = useState(
    savingsAccounts[0]?.id || ''
  );
  const [date, setDate] = useState(new Date().toISOString().split('T')[0]);
  const [paymentMethod, setPaymentMethod] = useState<string>('debit');
  const [notes, setNotes] = useState('');
  const [error, setError] = useState('');

  if (!isOpen) return null;

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const numAmount = parseFloat(amount.replace(',', '.'));
    if (!description.trim()) {
      setError('Por favor indica uma descrição para o movimento.');
      return;
    }
    if (isNaN(numAmount) || numAmount <= 0) {
      setError('Por favor introduz um valor válido superior a zero.');
      return;
    }
    if (!accountId) {
      setError('Por favor seleciona a conta bancária.');
      return;
    }

    onSubmit({
      description: description.trim(),
      amount: numAmount,
      type,
      categoryId,
      accountId,
      destinationAccountId: type === 'transfer' ? destinationAccountId : undefined,
      date,
      paymentMethod,
      notes: notes.trim() || undefined,
    });

    onClose();
  };

  const availableCategories = categories.filter(
    (c) => c.type === type || c.type === 'both' || type === 'transfer'
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0f172a] p-6 shadow-2xl my-8">
        <div className="flex items-center justify-between pb-4 border-b border-slate-800">
          <h2 className="text-lg font-bold text-white">Registar Movimento</h2>
          <button
            onClick={onClose}
            className="p-1 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Segmented Type Selector */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Tipo de Operação
            </label>
            <div className="grid grid-cols-3 gap-2 p-1 bg-slate-950 rounded-xl border border-slate-800">
              <button
                type="button"
                onClick={() => {
                  setType('expense');
                  setCategoryId('food');
                }}
                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition ${
                  type === 'expense'
                    ? 'bg-rose-500 text-white shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ArrowUpRight className="h-4 w-4" />
                <span>Despesa</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('income');
                  setCategoryId('salary');
                }}
                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition ${
                  type === 'income'
                    ? 'bg-emerald-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ArrowDownRight className="h-4 w-4" />
                <span>Receita</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  setType('transfer');
                  setCategoryId('transfer');
                }}
                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition ${
                  type === 'transfer'
                    ? 'bg-cyan-500 text-slate-950 shadow'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                <ArrowLeftRight className="h-4 w-4" />
                <span>Transferência</span>
              </button>
            </div>
          </div>

          {/* Amount input */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Valor (€) *
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">
                €
              </span>
              <input
                type="text"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                autoFocus
                className="w-full h-12 rounded-xl border border-slate-800 bg-slate-950 pl-9 pr-4 text-xl font-bold font-mono text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          {/* Description input */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Descrição / Entidade *
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Continente Colombo, Salário, Galp, Jantar..."
              className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Category Selector */}
          <div>
            <label className="block text-xs font-medium text-slate-400 mb-1.5">
              Categoria
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
            >
              {availableCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Bank Account (Source) */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                {type === 'transfer' ? 'Conta de Origem' : 'Conta Bancária'}
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
              >
                {bankAccounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({acc.balance.toFixed(2)} €)
                  </option>
                ))}
              </select>
            </div>

            {type === 'transfer' ? (
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Destino (Conta Poupança)
                </label>
                <select
                  value={destinationAccountId}
                  onChange={(e) => setDestinationAccountId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                >
                  {savingsAccounts.map((sav) => (
                    <option key={sav.id} value={sav.id}>
                      {sav.name}
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Método de Pagamento
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                >
                  <option value="debit">Cartão de Débito</option>
                  <option value="multibanco">Multibanco / Pag. Serviços</option>
                  <option value="mbway">MB WAY</option>
                  <option value="direct_debit">Débito Direto</option>
                  <option value="transfer">Transferência Bancária</option>
                  <option value="credit">Cartão de Crédito</option>
                  <option value="cash">Dinheiro Físico</option>
                </select>
              </div>
            )}
          </div>

          {/* Date and Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Data do Movimento
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1.5">
                Notas / Observações (opcional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Ex: Fatura 129, Reforço semanal..."
                className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition"
            >
              Guardar Movimento
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
