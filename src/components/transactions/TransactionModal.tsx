import React, { useState, useEffect } from 'react';
import { X, ArrowDownRight, ArrowUpRight, ArrowLeftRight } from 'lucide-react';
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

  useEffect(() => {
    if (isOpen) {
      setType(initialType);
      setError('');
      setCategoryId(
        initialType === 'income' ? 'salary' : initialType === 'transfer' ? 'transfer' : 'food'
      );
      if (!accountId && bankAccounts[0]?.id) setAccountId(bankAccounts[0].id);
      if (!destinationAccountId && savingsAccounts[0]?.id) setDestinationAccountId(savingsAccounts[0].id);
    }
  }, [isOpen, initialType, bankAccounts, savingsAccounts, accountId, destinationAccountId]);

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
    const resolvedAccountId = accountId || bankAccounts[0]?.id;
    if (!resolvedAccountId) {
      setError('Cria primeiro uma conta bancária no separador Bancos.');
      return;
    }

    onSubmit({
      description: description.trim(),
      amount: numAmount,
      type,
      categoryId,
      accountId: resolvedAccountId,
      destinationAccountId: type === 'transfer' ? destinationAccountId || savingsAccounts[0]?.id : undefined,
      date,
      paymentMethod,
      notes: notes.trim() || undefined,
    });

    setAmount('');
    setDescription('');
    setNotes('');
    onClose();
  };

  const availableCategories = categories.filter(
    (c) => c.type === type || c.type === 'both' || type === 'transfer'
  );

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141513]/65 dark:bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
      <div className="w-full max-w-lg rounded-2xl border border-[#E4E0D8] dark:border-white/[0.12] bg-white dark:bg-[#151817] p-6 my-8 shadow-2xl">
        <div className="flex items-center justify-between pb-4 border-b border-[#F0EDE5] dark:border-white/[0.08]">
          <h2 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">Registar movimento</h2>
          <button
            onClick={onClose}
            aria-label="Fechar"
            className="p-1.5 rounded-xl text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9] hover:bg-[#F0EDE5] dark:hover:bg-white/[0.06] transition"
          >
            <X className="h-4 w-4" />
          </button>
        </div>

        {error && (
          <div className="mt-4 p-3 rounded-xl bg-[#C8372D]/10 dark:bg-rose-400/15 border border-[#C8372D]/20 dark:border-rose-400/25 text-xs text-[#C8372D] dark:text-rose-300 font-medium">
            {error}
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-4">
          {/* Segmented Type Selector */}
          <div>
            <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
              Tipo de operação
            </label>
            <div className="grid grid-cols-3 gap-1 p-1 bg-[#EFECE4] dark:bg-[#0D0F0E] rounded-xl border border-[#E4E0D8] dark:border-white/[0.08]">
              <button
                type="button"
                onClick={() => {
                  setType('expense');
                  setCategoryId('food');
                }}
                className={`flex items-center justify-center gap-1.5 py-2 text-xs font-semibold rounded-lg transition ${
                  type === 'expense'
                    ? 'bg-white dark:bg-[#1E211F] text-[#C8372D] dark:text-rose-400 shadow-xs'
                    : 'text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9]'
                }`}
              >
                <ArrowUpRight className="h-3.5 w-3.5" />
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
                    ? 'bg-white dark:bg-[#1E211F] text-[#0C6B4D] dark:text-[#34D399] shadow-xs'
                    : 'text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9]'
                }`}
              >
                <ArrowDownRight className="h-3.5 w-3.5" />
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
                    ? 'bg-white dark:bg-[#1E211F] text-[#141513] dark:text-[#F2EFE9] shadow-xs'
                    : 'text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9]'
                }`}
              >
                <ArrowLeftRight className="h-3.5 w-3.5" />
                <span>Transferência</span>
              </button>
            </div>
          </div>

          {/* Amount */}
          <div>
            <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
              Valor (€) *
            </label>
            <div className="relative">
              <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-medium text-[#8B877E]">
                €
              </span>
              <input
                type="text"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                placeholder="0.00"
                autoFocus
                className="w-full h-11 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] pl-8 pr-4 text-lg font-semibold font-mono text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
              />
            </div>
          </div>

          {/* Description */}
          <div>
            <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
              Descrição / Entidade *
            </label>
            <input
              type="text"
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Ex: Continente, Salário, Galp..."
              className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
            />
          </div>

          {/* Category */}
          <div>
            <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
              Categoria
            </label>
            <select
              value={categoryId}
              onChange={(e) => setCategoryId(e.target.value)}
              className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
            >
              {availableCategories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          {/* Account & Payment Method */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                {type === 'transfer' ? 'Conta de origem' : 'Conta bancária'}
              </label>
              <select
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
              >
                {bankAccounts.length === 0 ? (
                  <option value="">Sem contas disponíveis</option>
                ) : (
                  bankAccounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({acc.balance.toFixed(2)} €)
                    </option>
                  ))
                )}
              </select>
            </div>

            {type === 'transfer' ? (
              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Destino (poupança)
                </label>
                <select
                  value={destinationAccountId}
                  onChange={(e) => setDestinationAccountId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                >
                  {savingsAccounts.length === 0 ? (
                    <option value="">Sem poupanças criadas</option>
                  ) : (
                    savingsAccounts.map((sav) => (
                      <option key={sav.id} value={sav.id}>
                        {sav.name}
                      </option>
                    ))
                  )}
                </select>
              </div>
            ) : (
              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Método de pagamento
                </label>
                <select
                  value={paymentMethod}
                  onChange={(e) => setPaymentMethod(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                >
                  <option value="debit">Cartão de débito</option>
                  <option value="multibanco">Multibanco</option>
                  <option value="mbway">MB WAY</option>
                  <option value="direct_debit">Débito direto</option>
                  <option value="transfer">Transferência</option>
                  <option value="credit">Cartão de crédito</option>
                  <option value="cash">Numerário</option>
                </select>
              </div>
            )}
          </div>

          {/* Date & Notes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                Data
              </label>
              <input
                type="date"
                value={date}
                onChange={(e) => setDate(e.target.value)}
                className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
              />
            </div>
            <div>
              <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                Notas (opcional)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="Observação..."
                className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
              />
            </div>
          </div>

          <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#F0EDE5] dark:border-white/[0.08]">
            <button
              type="button"
              onClick={onClose}
              className="rounded-xl px-4 py-2 text-xs font-semibold text-[#6B6860] dark:text-[#9A968C] hover:bg-[#F0EDE5] dark:hover:bg-white/[0.06] transition"
            >
              Cancelar
            </button>
            <button
              type="submit"
              className="rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-5 py-2 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition"
            >
              Guardar movimento
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
