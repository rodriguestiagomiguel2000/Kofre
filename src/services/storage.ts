import { BankAccount, SavingsAccount, Transaction, TransactionCategory, Budget, BankSyncConnection } from '../types/finance';

const STORAGE_KEYS = {
  BANK_ACCOUNTS: 'kofre_bank_accounts_v2',
  SAVINGS_ACCOUNTS: 'kofre_savings_accounts_v2',
  TRANSACTIONS: 'kofre_transactions_v2',
  CATEGORIES: 'kofre_categories_v2',
  BUDGETS: 'kofre_budgets_v2',
  BANK_CONNECTIONS: 'kofre_bank_connections_v2',
};

// Auto-purge any residual mock / simulated data from earlier sessions
if (typeof window !== 'undefined' && localStorage.getItem('kofre_purged_simulated_v2') !== 'true') {
  [
    'kofre_bank_accounts',
    'kofre_savings_accounts',
    'kofre_transactions',
    'kofre_budgets',
    'kofre_bank_connections',
    'kofre_bank_accounts_v1',
    'kofre_savings_accounts_v1',
    'kofre_transactions_v1',
    'kofre_budgets_v1',
    'kofre_bank_connections_v1',
    'kofre_sync_code',
  ].forEach((k) => {
    try {
      localStorage.removeItem(k);
    } catch (e) {
      // ignore
    }
  });
  try {
    localStorage.setItem('kofre_purged_simulated_v2', 'true');
  } catch (e) {
    // ignore
  }
}

export const DEFAULT_CATEGORIES: TransactionCategory[] = [
  { id: 'food', name: 'Alimentação & Supermercado', icon: 'Utensils', color: '#f59e0b', type: 'expense' },
  { id: 'housing', name: 'Habitação & Contas', icon: 'Home', color: '#3b82f6', type: 'expense' },
  { id: 'transport', name: 'Transportes & Combustível', icon: 'Car', color: '#06b6d4', type: 'expense' },
  { id: 'leisure', name: 'Lazer & Restaurantes', icon: 'Coffee', color: '#ec4899', type: 'expense' },
  { id: 'health', name: 'Saúde & Farmácia', icon: 'HeartPulse', color: '#10b981', type: 'expense' },
  { id: 'shopping', name: 'Compras & Vestuário', icon: 'ShoppingBag', color: '#8b5cf6', type: 'expense' },
  { id: 'salary', name: 'Salário & Vencimento', icon: 'Briefcase', color: '#10b981', type: 'income' },
  { id: 'investments', name: 'Investimentos & Juros', icon: 'TrendingUp', color: '#6366f1', type: 'income' },
  { id: 'transfer', name: 'Transferência Interna', icon: 'ArrowLeftRight', color: '#64748b', type: 'both' },
  { id: 'other', name: 'Outros & Diversos', icon: 'MoreHorizontal', color: '#94a3b8', type: 'both' },
];

export const StorageService = {
  getBankAccounts(): BankAccount[] {
    const raw = localStorage.getItem(STORAGE_KEYS.BANK_ACCOUNTS);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  },

  saveBankAccounts(accounts: BankAccount[]) {
    localStorage.setItem(STORAGE_KEYS.BANK_ACCOUNTS, JSON.stringify(accounts));
  },

  getSavingsAccounts(): SavingsAccount[] {
    const raw = localStorage.getItem(STORAGE_KEYS.SAVINGS_ACCOUNTS);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  },

  saveSavingsAccounts(savings: SavingsAccount[]) {
    localStorage.setItem(STORAGE_KEYS.SAVINGS_ACCOUNTS, JSON.stringify(savings));
  },

  getTransactions(): Transaction[] {
    const raw = localStorage.getItem(STORAGE_KEYS.TRANSACTIONS);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  },

  saveTransactions(transactions: Transaction[]) {
    localStorage.setItem(STORAGE_KEYS.TRANSACTIONS, JSON.stringify(transactions));
  },

  getCategories(): TransactionCategory[] {
    const raw = localStorage.getItem(STORAGE_KEYS.CATEGORIES);
    if (!raw) {
      localStorage.setItem(STORAGE_KEYS.CATEGORIES, JSON.stringify(DEFAULT_CATEGORIES));
      return DEFAULT_CATEGORIES;
    }
    try {
      return JSON.parse(raw);
    } catch {
      return DEFAULT_CATEGORIES;
    }
  },

  getBudgets(): Budget[] {
    const raw = localStorage.getItem(STORAGE_KEYS.BUDGETS);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  },

  saveBudgets(budgets: Budget[]) {
    localStorage.setItem(STORAGE_KEYS.BUDGETS, JSON.stringify(budgets));
  },

  getBankConnections(): BankSyncConnection[] {
    const raw = localStorage.getItem(STORAGE_KEYS.BANK_CONNECTIONS);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  },

  saveBankConnections(conns: BankSyncConnection[]) {
    localStorage.setItem(STORAGE_KEYS.BANK_CONNECTIONS, JSON.stringify(conns));
  },

  // Export all application data as JSON
  exportData(): string {
    const data = {
      version: 1,
      exportedAt: new Date().toISOString(),
      bankAccounts: this.getBankAccounts(),
      savingsAccounts: this.getSavingsAccounts(),
      transactions: this.getTransactions(),
      budgets: this.getBudgets(),
      bankConnections: this.getBankConnections(),
    };
    return JSON.stringify(data, null, 2);
  },

  // Import JSON backup
  importData(jsonString: string): boolean {
    try {
      const data = JSON.parse(jsonString);
      if (data.bankAccounts) this.saveBankAccounts(data.bankAccounts);
      if (data.savingsAccounts) this.saveSavingsAccounts(data.savingsAccounts);
      if (data.transactions) this.saveTransactions(data.transactions);
      if (data.budgets) this.saveBudgets(data.budgets);
      if (data.bankConnections) this.saveBankConnections(data.bankConnections);
      return true;
    } catch (e) {
      console.error('Failed to import backup JSON', e);
      return false;
    }
  },

  // Clear all data
  resetAll() {
    Object.values(STORAGE_KEYS).forEach((key) => {
      try {
        localStorage.removeItem(key);
      } catch (e) {
        // ignore
      }
    });
    try {
      localStorage.removeItem('kofre_sync_code');
    } catch (e) {
      // ignore
    }
  },
};
