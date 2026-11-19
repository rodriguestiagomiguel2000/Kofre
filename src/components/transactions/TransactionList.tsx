import React, { useState, useMemo } from 'react';
import {
  Search,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeftRight,
  Trash2,
  Upload,
  Download,
  Pencil,
  X,
} from 'lucide-react';
import { Transaction, BankAccount, TransactionCategory, CategoryRule } from '../../types/finance';
import { CategoryEditModal } from './CategoryEditModal';
import { StatementExportModal } from './StatementExportModal';

interface TransactionListProps {
  transactions: Transaction[];
  bankAccounts: BankAccount[];
  categories: TransactionCategory[];
  onOpenNewTransaction: (type?: 'expense' | 'income' | 'transfer') => void;
  onDeleteTransaction: (id: string) => void;
  onOpenImportModal: () => void;
  rules: CategoryRule[];
  onChangeCategory: (id: string, categoryId: string, rulePattern: string | null) => void;
  onDeleteRule: (id: string) => void;
  customCategories: TransactionCategory[];
  onCreateCategory: (name: string, color: string, type: 'expense' | 'income') => string;
  onDeleteCategory: (id: string) => void;
}

export const TransactionList: React.FC<TransactionListProps> = ({
  transactions,
  bankAccounts,
  categories,
  onOpenNewTransaction,
  onDeleteTransaction,
  onOpenImportModal,
  rules,
  onChangeCategory,
  onDeleteRule,
  customCategories,
  onCreateCategory,
  onDeleteCategory,
}) => {
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [showStatementModal, setShowStatementModal] = useState(false);
  const [showRules, setShowRules] = useState(false);
  const [confirmDeleteCatId, setConfirmDeleteCatId] = useState<string | null>(null);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<'all' | 'expense' | 'income' | 'transfer'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedAccount, setSelectedAccount] = useState<string>('all');
  const [datePeriod, setDatePeriod] = useState<'all' | 'this_month' | 'last_month' | 'last_30_days'>('this_month');

  const formatEuro = (val: number) =>
    new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
    }).format(val);

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accountMap = useMemo(() => new Map(bankAccounts.map((a) => [a.id, a])), [bankAccounts]);

  const filteredTransactions = useMemo(() => {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;

    const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonth = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;

    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];

    return transactions
      .filter((t) => {
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchDesc = t.description.toLowerCase().includes(q);
          const matchNote = t.notes?.toLowerCase().includes(q);
          const matchAmount = t.amount.toString().includes(q);
          if (!matchDesc && !matchNote && !matchAmount) return false;
        }
        if (selectedType !== 'all' && t.type !== selectedType) return false;
        if (selectedCategory !== 'all' && t.categoryId !== selectedCategory) return false;
        if (selectedAccount !== 'all' && t.accountId !== selectedAccount) return false;
        if (datePeriod === 'this_month' && !t.date.startsWith(currentMonth)) return false;
        if (datePeriod === 'last_month' && !t.date.startsWith(lastMonth)) return false;
        if (datePeriod === 'last_30_days' && t.date < thirtyDaysAgo) return false;
        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, searchQuery, selectedType, selectedCategory, selectedAccount, datePeriod]);

  const totalIncome = filteredTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = filteredTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const netBalance = totalIncome - totalExpense;

  return (
    <div className="space-y-8 pb-12">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#141513] dark:text-[#F2EFE9]">
            Movimentos
          </h1>
          <p className="text-sm text-[#6B6860] dark:text-[#9A968C] mt-1">
            Livro de registos com despesas, receitas e transferências das tuas contas.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            onClick={onOpenImportModal}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-3.5 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#FAF9F6] dark:hover:bg-[#1E211F] transition whitespace-nowrap shrink-0"
          >
            <Upload className="h-3.5 w-3.5 text-[#0C6B4D] dark:text-[#34D399]" />
            <span>Importar CSV</span>
          </button>

          <button
            onClick={() => setShowStatementModal(true)}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-3.5 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#FAF9F6] dark:hover:bg-[#1E211F] transition whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 text-[#0C6B4D] dark:text-[#34D399]" />
            <span>Extrato PDF / CSV</span>
          </button>

          <button
            onClick={() => onOpenNewTransaction()}
            className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-4 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition whitespace-nowrap shrink-0"
          >
            <Plus className="h-3.5 w-3.5 text-[#34D399] dark:text-[#0C6B4D]" />
            <span>Novo</span>
          </button>
        </div>
      </div>

      {/* Architectural Summary Strip */}
      <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-[#E4E0D8] dark:bg-white/[0.08] grid grid-cols-1 sm:grid-cols-3 gap-px overflow-hidden">
        <div className="bg-white dark:bg-[#151817] p-6">
          <span className="text-xs font-medium text-[#6B6860] dark:text-[#9A968C]">Entradas no período</span>
          <p className="mt-2 font-display text-3xl font-semibold text-[#0C6B4D] dark:text-[#34D399] tabular-nums">
            +{formatEuro(totalIncome)}
          </p>
        </div>

        <div className="bg-white dark:bg-[#151817] p-6">
          <span className="text-xs font-medium text-[#6B6860] dark:text-[#9A968C]">Saídas no período</span>
          <p className="mt-2 font-display text-3xl font-semibold text-[#C8372D] dark:text-rose-400 tabular-nums">
            -{formatEuro(totalExpense)}
          </p>
        </div>

        <div className="surface-obsidian bg-obsidian-grid p-6 text-[#F5F3EE]">
          <div className="flex items-center justify-between">
            <span className="text-xs font-medium text-[#B8B4AA]">Saldo líquido</span>
            <span className="text-[11px] font-mono text-[#B8B4AA]">
              {filteredTransactions.length} mov.
            </span>
          </div>
          <p
            className={`mt-2 font-display text-3xl font-semibold tabular-nums ${
              netBalance >= 0 ? 'text-[#34D399]' : 'text-rose-400'
            }`}
          >
            {netBalance >= 0 ? '+' : ''}
            {formatEuro(netBalance)}
          </p>
        </div>
      </section>

      {/* Combined Filter Toolbar & Paper Ledger */}
      <div className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] overflow-hidden">
        {/* Filter Controls */}
        <div className="p-4 sm:p-5 bg-[#FAF9F6] dark:bg-[#121413] border-b border-[#E4E0D8] dark:border-white/[0.08] space-y-3">
          <div className="flex flex-col sm:flex-row gap-2.5">
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-[#8B877E]" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Pesquisar por descrição, notas ou valor..."
                className="w-full h-9 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#0D0F0E] pl-9 pr-3 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:outline-none"
              />
            </div>

            <select
              value={datePeriod}
              onChange={(e: any) => setDatePeriod(e.target.value)}
              className="h-9 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:outline-none"
            >
              <option value="this_month">Este mês</option>
              <option value="last_month">Mês passado</option>
              <option value="last_30_days">Últimos 30 dias</option>
              <option value="all">Todo o histórico</option>
            </select>

            <select
              value={selectedAccount}
              onChange={(e) => setSelectedAccount(e.target.value)}
              className="h-9 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:outline-none"
            >
              <option value="all">Todas as contas</option>
              {bankAccounts.map((acc) => (
                <option key={acc.id} value={acc.id}>
                  {acc.name}
                </option>
              ))}
            </select>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <div className="inline-flex items-center gap-1 p-0.5 bg-[#EFECE4] dark:bg-[#0D0F0E] rounded-xl border border-[#E4E0D8] dark:border-white/[0.08]">
              {[
                { id: 'all', label: 'Todos' },
                { id: 'expense', label: 'Despesas' },
                { id: 'income', label: 'Receitas' },
                { id: 'transfer', label: 'Transferências' },
              ].map((tab) => (
                <button
                  key={tab.id}
                  onClick={() => setSelectedType(tab.id as any)}
                  className={`px-3 py-1 text-xs font-medium rounded-lg transition whitespace-nowrap shrink-0 ${
                    selectedType === tab.id
                      ? 'bg-[#141513] text-[#F5F3EE] dark:bg-[#F2EFE9] dark:text-[#111312]'
                      : 'text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9]'
                  }`}
                >
                  {tab.label}
                </button>
              ))}
            </div>

            <select
              value={selectedCategory}
              onChange={(e) => setSelectedCategory(e.target.value)}
              className="h-8 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#0D0F0E] px-2.5 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:outline-none"
            >
              <option value="all">Todas as categorias</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>
                  {c.name}
                </option>
              ))}
            </select>

            {(searchQuery || selectedType !== 'all' || selectedCategory !== 'all' || selectedAccount !== 'all') && (
              <button
                onClick={() => {
                  setSearchQuery('');
                  setSelectedType('all');
                  setSelectedCategory('all');
                  setSelectedAccount('all');
                }}
                className="text-xs font-semibold text-[#0C6B4D] dark:text-[#34D399] hover:text-[#084D37] dark:hover:text-[#52E0AC] px-2 py-1"
              >
                Limpar filtros
              </button>
            )}
          </div>
        </div>

        {/* Ledger Rows */}
        {filteredTransactions.length === 0 ? (
          <div className="py-16 px-6 text-center space-y-3 bg-stone-grid">
            <p className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">Nenhum movimento encontrado</p>
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C] max-w-sm mx-auto">
              Ajusta os filtros de pesquisa ou regista um novo movimento manualmente.
            </p>
            <div className="pt-2">
              <button
                onClick={() => onOpenNewTransaction()}
                className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-4 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition"
              >
                <Plus className="h-3.5 w-3.5 text-[#34D399] dark:text-[#0C6B4D]" />
                <span>Adicionar movimento</span>
              </button>
            </div>
          </div>
        ) : (
          <div className="divide-y divide-[#F0EDE5] dark:divide-white/[0.06]">
            {filteredTransactions.map((tx) => {
              const cat = categoryMap.get(tx.categoryId);
              const acc = accountMap.get(tx.accountId);
              const isIncome = tx.type === 'income';
              const isTransfer = tx.type === 'transfer';

              return (
                <div
                  key={tx.id}
                  className="px-4 sm:px-6 py-3.5 flex items-center justify-between gap-4 hover:bg-[#FAF9F6] dark:hover:bg-white/[0.03] transition-colors group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <span
                      className={`flex h-8 w-8 shrink-0 items-center justify-center rounded-lg ${
                        isIncome
                          ? 'bg-[#0C6B4D]/10 dark:bg-[#34D399]/15 text-[#0C6B4D] dark:text-[#34D399]'
                          : isTransfer
                          ? 'bg-[#EFECE4] dark:bg-white/[0.08] text-[#5A5750] dark:text-[#B8B4AA]'
                          : 'bg-[#C8372D]/10 dark:bg-rose-400/15 text-[#C8372D] dark:text-rose-400'
                      }`}
                    >
                      {isIncome ? (
                        <ArrowDownRight className="h-4 w-4" />
                      ) : isTransfer ? (
                        <ArrowLeftRight className="h-4 w-4" />
                      ) : (
                        <ArrowUpRight className="h-4 w-4" />
                      )}
                    </span>

                    <div className="min-w-0">
                      <p className="text-sm font-semibold text-[#141513] dark:text-[#F2EFE9] truncate">{tx.description}</p>

                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#6B6860] dark:text-[#9A968C] mt-0.5">
                        {isTransfer ? (
                          <span className="font-medium text-[#3E3C37] dark:text-[#D5D1C8]">{cat?.name || 'Geral'}</span>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setEditingTx(tx)}
                            title="Mudar categoria"
                            className="inline-flex items-center gap-1 rounded-md bg-[#EFECE4] dark:bg-white/[0.08] px-1.5 py-0.5 font-medium text-[#3E3C37] dark:text-[#D5D1C8] hover:bg-[#E4E0D8] dark:hover:bg-white/[0.14] transition"
                          >
                            <span>{cat?.name || 'Geral'}</span>
                            <Pencil className="h-2.5 w-2.5 text-[#8B877E]" />
                          </button>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{acc?.bankName || 'Conta'}</span>
                        <span aria-hidden="true">·</span>
                        <span>
                          {new Intl.DateTimeFormat('pt-PT', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          }).format(new Date(tx.date))}
                        </span>
                        {tx.isBankSynced && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[10px] font-mono text-[#0C6B4D] dark:text-[#34D399]">PSD2 Sync</span>
                          </>
                        )}
                        {tx.paymentMethod && !tx.isBankSynced && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="capitalize">{tx.paymentMethod.replace('_', ' ')}</span>
                          </>
                        )}
                      </div>

                      {tx.notes && (
                        <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-1 truncate max-w-md">{tx.notes}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <span
                      className={`text-sm font-semibold font-mono tabular-nums ${
                        isIncome
                          ? 'text-[#0C6B4D] dark:text-[#34D399]'
                          : isTransfer
                          ? 'text-[#5A5750] dark:text-[#B8B4AA]'
                          : 'text-[#141513] dark:text-[#F2EFE9]'
                      }`}
                    >
                      {isIncome ? '+' : isTransfer ? '' : '-'}
                      {formatEuro(tx.amount)}
                    </span>

                    <button
                      onClick={() => onDeleteTransaction(tx.id)}
                      title="Eliminar movimento"
                      aria-label="Eliminar movimento"
                      className="sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 p-1.5 text-[#8B877E] hover:text-[#C8372D] dark:hover:text-rose-400 rounded-lg hover:bg-[#C8372D]/10 dark:hover:bg-rose-400/15 transition"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </div>

      {/* Category Rules & Custom Categories Panel */}
      <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] p-5">
        <button
          type="button"
          onClick={() => setShowRules((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="font-display text-base font-semibold text-[#141513] dark:text-[#F2EFE9]">
            Regras e categorias ({rules.length} {rules.length === 1 ? 'regra' : 'regras'})
          </span>
          <span className="text-xs font-semibold text-[#0C6B4D] dark:text-[#34D399]">
            {showRules ? 'Esconder' : 'Ver'}
          </span>
        </button>

        {showRules && (
          <div className="mt-4 space-y-3 pt-3 border-t border-[#F0EDE5] dark:border-white/[0.06]">
            {rules.length === 0 && (
              <p className="text-xs text-[#6B6860] dark:text-[#9A968C]">
                Ainda não tens regras. Toca na categoria de um movimento para criar uma.
              </p>
            )}

            {customCategories.length > 0 && (
              <div className="rounded-xl border border-[#E4E0D8] dark:border-white/[0.08] bg-[#FAF9F6] dark:bg-[#0D0F0E] p-3.5">
                <p className="text-[11px] font-medium text-[#6B6860] dark:text-[#9A968C] mb-2">
                  As tuas categorias personalizadas
                </p>
                <div className="flex flex-wrap gap-2">
                  {customCategories.map((c) => (
                    <span
                      key={c.id}
                      className="inline-flex items-center gap-1.5 rounded-lg border border-[#E4E0D8] dark:border-white/[0.1] bg-white dark:bg-[#151817] px-2.5 py-1 text-xs font-medium text-[#141513] dark:text-[#F2EFE9]"
                    >
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
                      <span>{c.name}</span>
                      {confirmDeleteCatId === c.id ? (
                        <span className="inline-flex items-center gap-1 ml-1">
                          <button
                            type="button"
                            onClick={() => {
                              onDeleteCategory(c.id);
                              setConfirmDeleteCatId(null);
                            }}
                            className="text-[11px] font-semibold text-[#C8372D] dark:text-rose-400 hover:underline"
                          >
                            Apagar
                          </button>
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteCatId(null)}
                            className="text-[11px] text-[#6B6860] dark:text-[#9A968C]"
                          >
                            Não
                          </button>
                        </span>
                      ) : (
                        <button
                          type="button"
                          onClick={() => setConfirmDeleteCatId(c.id)}
                          title="Apagar categoria"
                          aria-label={`Apagar categoria ${c.name}`}
                          className="text-[#8B877E] hover:text-[#C8372D] dark:hover:text-rose-400 transition"
                        >
                          <X className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </span>
                  ))}
                </div>
              </div>
            )}

            {rules.map((r) => (
              <div
                key={r.id}
                className="flex items-center justify-between gap-3 rounded-xl border border-[#E4E0D8] dark:border-white/[0.08] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 py-2.5"
              >
                <p className="text-xs text-[#3E3C37] dark:text-[#D5D1C8] min-w-0 truncate">
                  Contém <strong className="font-semibold text-[#141513] dark:text-[#F2EFE9]">«{r.pattern}»</strong> →{' '}
                  {categoryMap.get(r.categoryId)?.name || r.categoryId}
                </p>
                <button
                  type="button"
                  onClick={() => onDeleteRule(r.id)}
                  title="Apagar regra"
                  aria-label={`Apagar regra ${r.pattern}`}
                  className="p-1 text-[#8B877E] hover:text-[#C8372D] dark:hover:text-rose-400 transition shrink-0"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </section>

      {editingTx && (
        <CategoryEditModal
          transaction={editingTx}
          transactions={transactions}
          categories={categories}
          onClose={() => setEditingTx(null)}
          onCreateCategory={onCreateCategory}
          onSave={(categoryId, pattern) => {
            onChangeCategory(editingTx.id, categoryId, pattern);
            setEditingTx(null);
          }}
        />
      )}

      {showStatementModal && (
        <StatementExportModal
          isOpen={showStatementModal}
          onClose={() => setShowStatementModal(false)}
          allTransactions={transactions}
          bankAccounts={bankAccounts}
          categories={categories}
          initialAccountId={selectedAccount}
          initialPeriod={datePeriod}
        />
      )}
    </div>
  );
};
