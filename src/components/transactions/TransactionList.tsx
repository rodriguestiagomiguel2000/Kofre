import React, { useState, useMemo } from 'react';
import {
  Search,
  Filter,
  Plus,
  ArrowUpRight,
  ArrowDownRight,
  ArrowLeftRight,
  Trash2,
  Calendar,
  Building,
  Upload,
  Download,
  Receipt,
  FileSpreadsheet,
  Pencil,
  X,
} from 'lucide-react';
import { Transaction, BankAccount, TransactionCategory, CategoryRule } from '../../types/finance';
import { CategoryEditModal } from './CategoryEditModal';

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
  const [showRules, setShowRules] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedType, setSelectedType] = useState<'all' | 'expense' | 'income' | 'transfer'>('all');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedAccount, setSelectedAccount] = useState<string>('all');
  const [datePeriod, setDatePeriod] = useState<'all' | 'this_month' | 'last_month' | 'last_30_days'>('this_month');

  const formatEuro = (val: number) => {
    return new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
    }).format(val);
  };

  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const accountMap = useMemo(() => new Map(bankAccounts.map((a) => [a.id, a])), [bankAccounts]);

  // Date filtering logic
  const filteredTransactions = useMemo(() => {
    const now = new Date();
    const currentMonth = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, '0')}`;
    
    const lastMonthDate = new Date(now.getFullYear(), now.getMonth() - 1, 1);
    const lastMonth = `${lastMonthDate.getFullYear()}-${String(lastMonthDate.getMonth() + 1).padStart(2, '0')}`;

    const thirtyDaysAgo = new Date(Date.now() - 30 * 86400000).toISOString().split('T')[0];

    return transactions
      .filter((t) => {
        // Search query
        if (searchQuery.trim()) {
          const q = searchQuery.toLowerCase();
          const matchDesc = t.description.toLowerCase().includes(q);
          const matchNote = t.notes?.toLowerCase().includes(q);
          const matchAmount = t.amount.toString().includes(q);
          if (!matchDesc && !matchNote && !matchAmount) return false;
        }

        // Type filter
        if (selectedType !== 'all' && t.type !== selectedType) return false;

        // Category filter
        if (selectedCategory !== 'all' && t.categoryId !== selectedCategory) return false;

        // Account filter
        if (selectedAccount !== 'all' && t.accountId !== selectedAccount) return false;

        // Period filter
        if (datePeriod === 'this_month' && !t.date.startsWith(currentMonth)) return false;
        if (datePeriod === 'last_month' && !t.date.startsWith(lastMonth)) return false;
        if (datePeriod === 'last_30_days' && t.date < thirtyDaysAgo) return false;

        return true;
      })
      .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime());
  }, [transactions, searchQuery, selectedType, selectedCategory, selectedAccount, datePeriod]);

  // Totals for filtered transactions
  const totalIncome = filteredTransactions
    .filter((t) => t.type === 'income')
    .reduce((sum, t) => sum + t.amount, 0);

  const totalExpense = filteredTransactions
    .filter((t) => t.type === 'expense')
    .reduce((sum, t) => sum + t.amount, 0);

  const netBalance = totalIncome - totalExpense;

  // Export filtered transactions to CSV
  const handleExportCSV = () => {
    const headers = ['Data', 'Descricao', 'Tipo', 'Categoria', 'Conta', 'Valor', 'Metodo', 'Sincronizado'];
    const rows = filteredTransactions.map((t) => [
      t.date,
      `"${t.description.replace(/"/g, '""')}"`,
      t.type,
      categoryMap.get(t.categoryId)?.name || t.categoryId,
      accountMap.get(t.accountId)?.name || t.accountId,
      t.type === 'expense' ? `-${t.amount}` : `${t.amount}`,
      t.paymentMethod || '',
      t.isBankSynced ? 'Sim' : 'Nao',
    ]);

    const csvContent = 'data:text/csv;charset=utf-8,' + [headers.join(';'), ...rows.map((e) => e.join(';'))].join('\n');
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement('a');
    link.setAttribute('href', encodedUri);
    link.setAttribute('download', `movimentos_kofre_${new Date().toISOString().split('T')[0]}.csv`);
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header with Title and Primary Actions */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Movimentos Bancários</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Histórico completo de despesas, receitas e transferências das tuas contas.
          </p>
        </div>

        <div className="flex items-center gap-2">
          <button
            onClick={onOpenImportModal}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
          >
            <Upload className="h-3.5 w-3.5 text-cyan-400" />
            <span>Importar Extrato</span>
          </button>

          <button
            onClick={handleExportCSV}
            className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900 px-3 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition"
          >
            <Download className="h-3.5 w-3.5 text-slate-400" />
            <span className="hidden sm:inline">Exportar CSV</span>
          </button>

          <button
            onClick={() => onOpenNewTransaction()}
            className="flex h-9 items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition"
          >
            <Plus className="h-4 w-4" />
            <span>Novo</span>
          </button>
        </div>
      </div>

      {/* Filter and Summary Strip */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            Total Entradas (Filtro)
          </span>
          <p className="text-xl font-bold text-emerald-400 font-mono tabular-nums mt-1">
            +{formatEuro(totalIncome)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            Total Saídas (Filtro)
          </span>
          <p className="text-xl font-bold text-rose-400 font-mono tabular-nums mt-1">
            -{formatEuro(totalExpense)}
          </p>
        </div>

        <div className="rounded-xl border border-slate-800 bg-slate-900/60 p-4">
          <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
            Saldo Líquido Período
          </span>
          <p
            className={`text-xl font-bold font-mono tabular-nums mt-1 ${
              netBalance >= 0 ? 'text-emerald-400' : 'text-rose-400'
            }`}
          >
            {netBalance >= 0 ? '+' : ''}
            {formatEuro(netBalance)}
          </p>
        </div>
      </div>

      {/* Search and Filter Controls */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/50 p-4 space-y-3">
        <div className="flex flex-col sm:flex-row gap-3">
          {/* Search bar */}
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
            <input
              type="text"
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder="Pesquisar por descrição, notas ou valor..."
              className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 pl-9 pr-3 text-xs text-white placeholder-slate-400 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {/* Period selector */}
          <select
            value={datePeriod}
            onChange={(e: any) => setDatePeriod(e.target.value)}
            className="h-10 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
          >
            <option value="this_month">Este Mês</option>
            <option value="last_month">Mês Passado</option>
            <option value="last_30_days">Últimos 30 Dias</option>
            <option value="all">Todo o Histórico</option>
          </select>

          {/* Account selector */}
          <select
            value={selectedAccount}
            onChange={(e) => setSelectedAccount(e.target.value)}
            className="h-10 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
          >
            <option value="all">Todas as Contas</option>
            {bankAccounts.map((acc) => (
              <option key={acc.id} value={acc.id}>
                {acc.name}
              </option>
            ))}
          </select>
        </div>

        {/* Type & Category Tabs (Interactive buttons) */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-800/80">
          <div className="flex items-center gap-1 p-1 bg-slate-950 rounded-lg">
            <button
              onClick={() => setSelectedType('all')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition ${
                selectedType === 'all' ? 'bg-slate-800 text-white' : 'text-slate-400 hover:text-white'
              }`}
            >
              Todos
            </button>
            <button
              onClick={() => setSelectedType('expense')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition ${
                selectedType === 'expense' ? 'bg-rose-500/20 text-rose-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              Despesas
            </button>
            <button
              onClick={() => setSelectedType('income')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition ${
                selectedType === 'income' ? 'bg-emerald-500/20 text-emerald-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              Receitas
            </button>
            <button
              onClick={() => setSelectedType('transfer')}
              className={`px-2.5 py-1 text-xs font-medium rounded-md transition ${
                selectedType === 'transfer' ? 'bg-cyan-500/20 text-cyan-300' : 'text-slate-400 hover:text-white'
              }`}
            >
              Transferências
            </button>
          </div>

          {/* Category Dropdown Filter */}
          <select
            value={selectedCategory}
            onChange={(e) => setSelectedCategory(e.target.value)}
            className="h-8 rounded-lg border border-slate-800 bg-slate-950 px-2.5 text-xs text-slate-300 focus:border-emerald-500 focus:outline-none"
          >
            <option value="all">Todas as Categorias</option>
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
              className="text-xs text-emerald-400 hover:underline px-2 py-1"
            >
              Limpar filtros
            </button>
          )}
        </div>
      </div>

      {/* Movements Table / List */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 overflow-hidden shadow-lg">
        {filteredTransactions.length === 0 ? (
          <div className="py-16 text-center text-slate-400 space-y-3">
            <Receipt className="h-10 w-10 mx-auto text-slate-600" />
            <p className="text-sm font-medium text-slate-300">Nenhum movimento encontrado</p>
            <p className="text-xs text-slate-500 max-w-sm mx-auto">
              Tenta ajustar os teus filtros de pesquisa ou adiciona um novo movimento manualmente.
            </p>
            <button
              onClick={() => onOpenNewTransaction()}
              className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition"
            >
              <Plus className="h-4 w-4" />
              <span>Adicionar Movimento</span>
            </button>
          </div>
        ) : (
          <div className="divide-y divide-slate-800/70">
            {filteredTransactions.map((tx) => {
              const cat = categoryMap.get(tx.categoryId);
              const acc = accountMap.get(tx.accountId);
              const isIncome = tx.type === 'income';
              const isTransfer = tx.type === 'transfer';

              return (
                <div
                  key={tx.id}
                  className="p-4 flex items-center justify-between gap-4 hover:bg-slate-800/30 transition group"
                >
                  <div className="flex items-center gap-3.5 min-w-0">
                    <div
                      className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl"
                      style={{
                        backgroundColor: `${cat?.color || '#64748b'}20`,
                        color: cat?.color || '#cbd5e1',
                      }}
                    >
                      {isIncome ? (
                        <ArrowDownRight className="h-5 w-5 text-emerald-400" />
                      ) : isTransfer ? (
                        <ArrowLeftRight className="h-5 w-5 text-cyan-400" />
                      ) : (
                        <ArrowUpRight className="h-5 w-5 text-rose-400" />
                      )}
                    </div>

                    <div className="min-w-0">
                      <p className="text-sm font-medium text-white truncate">{tx.description}</p>
                      
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-slate-400 mt-0.5">
                        {isTransfer ? (
                          <span className="text-slate-300">{cat?.name || 'Geral'}</span>
                        ) : (
                          <button
                            onClick={() => setEditingTx(tx)}
                            title="Mudar categoria"
                            className="inline-flex items-center gap-1 rounded-md bg-slate-800/70 px-1.5 py-0.5 text-slate-200 hover:bg-slate-700 transition"
                          >
                            <span>{cat?.name || 'Geral'}</span>
                            <Pencil className="h-3 w-3 text-slate-400" />
                          </button>
                        )}
                        <span aria-hidden="true">·</span>
                        <span>{acc?.bankName || 'Conta'}</span>
                        <span aria-hidden="true">·</span>
                        <span>{new Intl.DateTimeFormat('pt-PT', { day: 'numeric', month: 'short', year: 'numeric' }).format(new Date(tx.date))}</span>
                        {tx.isBankSynced && (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="text-[10px] text-emerald-400 font-mono">PSD2 Sync</span>
                          </>
                        )}
                      </div>

                      {tx.notes && (
                        <p className="text-xs text-slate-400 italic mt-1 truncate max-w-md">
                          "{tx.notes}"
                        </p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-3 shrink-0">
                    <div className="text-right">
                      <p
                        className={`text-base font-bold font-mono tabular-nums ${
                          isIncome
                            ? 'text-emerald-400'
                            : isTransfer
                            ? 'text-cyan-400'
                            : 'text-slate-100'
                        }`}
                      >
                        {isIncome ? '+' : isTransfer ? '' : '-'}
                        {formatEuro(tx.amount)}
                      </p>
                      {tx.paymentMethod && (
                        <span className="text-[10px] uppercase tracking-wider text-slate-400">
                          {tx.paymentMethod}
                        </span>
                      )}
                    </div>

                    <button
                      onClick={() => onDeleteTransaction(tx.id)}
                      title="Eliminar movimento"
                      className="sm:opacity-0 sm:group-hover:opacity-100 focus:opacity-100 p-1.5 text-slate-400 hover:text-rose-400 hover:bg-rose-500/10 rounded-lg transition"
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

      {/* Regras de categorização */}
      <div className="rounded-2xl border border-slate-800 bg-slate-900/40 p-4 sm:p-5">
        <button
          onClick={() => setShowRules((v) => !v)}
          className="flex w-full items-center justify-between text-left"
        >
          <span className="text-sm font-semibold text-white">Regras e categorias ({rules.length} regras)</span>
          <span className="text-xs text-emerald-400">{showRules ? 'Esconder' : 'Ver'}</span>
        </button>
        {showRules && (
          <div className="mt-3 space-y-2">
            {rules.length === 0 && (
              <p className="text-xs text-slate-400">
                Ainda não tens regras. Toca na categoria de um movimento para criar uma.
              </p>
            )}
            {customCategories.length > 0 && (
              <div className="rounded-lg border border-slate-800 p-3 mb-1">
                <p className="text-[11px] uppercase tracking-wider text-slate-400 mb-2">As tuas categorias</p>
                <div className="flex flex-wrap gap-2">
                  {customCategories.map((c) => (
                    <span key={c.id} className="inline-flex items-center gap-1.5 rounded-md bg-slate-950/60 px-2 py-1 text-xs text-slate-200">
                      <span className="h-2 w-2 rounded-full" style={{ backgroundColor: c.color }} />
                      {c.name}
                      <button
                        onClick={() => {
                          if (confirm(`Apagar a categoria «${c.name}»? Os movimentos passam para "Outros & Diversos".`)) onDeleteCategory(c.id);
                        }}
                        title="Apagar categoria"
                        className="text-slate-400 hover:text-rose-400"
                      >
                        <X className="h-3.5 w-3.5" />
                      </button>
                    </span>
                  ))}
                </div>
              </div>
            )}
            {rules.map((r) => (
              <div key={r.id} className="flex items-center justify-between gap-3 rounded-lg bg-slate-950/60 px-3 py-2">
                <p className="text-xs text-slate-200 min-w-0 truncate">
                  Contém <strong className="text-white">«{r.pattern}»</strong> →{' '}
                  {categoryMap.get(r.categoryId)?.name || r.categoryId}
                </p>
                <button
                  onClick={() => onDeleteRule(r.id)}
                  title="Apagar regra"
                  className="p-1 text-slate-400 hover:text-rose-400"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>
            ))}
          </div>
        )}
      </div>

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
    </div>
  );
};
