import { BankAccount, SavingsAccount, Transaction, TransactionCategory, Budget, BankSyncConnection, CategoryRule, InvestmentAccount, InvestmentPosition } from '../types/finance';

const STORAGE_KEYS = {
  BANK_ACCOUNTS: 'kofre_bank_accounts_v2',
  SAVINGS_ACCOUNTS: 'kofre_savings_accounts_v2',
  TRANSACTIONS: 'kofre_transactions_v2',
  CATEGORIES: 'kofre_categories_v2',
  BUDGETS: 'kofre_budgets_v2',
  BANK_CONNECTIONS: 'kofre_bank_connections_v2',
  CATEGORY_RULES: 'kofre_category_rules_v1',
  CUSTOM_CATEGORIES: 'kofre_custom_categories_v1',
  INVESTMENT_ACCOUNTS: 'kofre_investment_accounts_v1',
  INVESTMENT_POSITIONS: 'kofre_investment_positions_v1',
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
    } catch {
      // ignore
    }
  });
  try {
    localStorage.setItem('kofre_purged_simulated_v2', 'true');
  } catch {
    // ignore
  }
}

export const DEFAULT_CATEGORIES: TransactionCategory[] = [
  { id: 'food', name: 'Alimentação & Supermercado', icon: 'Utensils', color: '#f59e0b', type: 'expense' },
  { id: 'restaurants', name: 'Restaurantes & Takeaway', icon: 'UtensilsCrossed', color: '#fb923c', type: 'expense' },
  { id: 'cafe', name: 'Café & Pastelaria', icon: 'Coffee', color: '#a16207', type: 'expense' },
  { id: 'alcohol', name: 'Álcool & Bebidas', icon: 'Wine', color: '#f43f5e', type: 'expense' },
  { id: 'nightlife', name: 'Discoteca & Vida Noturna', icon: 'Music', color: '#d946ef', type: 'expense' },
  { id: 'leisure', name: 'Lazer & Entretenimento', icon: 'Ticket', color: '#ec4899', type: 'expense' },
  { id: 'games', name: 'Jogos & Apostas', icon: 'Gamepad2', color: '#84cc16', type: 'expense' },
  { id: 'gym', name: 'Ginásio & Desporto', icon: 'Dumbbell', color: '#22c55e', type: 'expense' },
  { id: 'subscriptions', name: 'Subscrições & Streaming', icon: 'Repeat', color: '#8b5cf6', type: 'expense' },
  { id: 'tech', name: 'Tech & Eletrónica', icon: 'Cpu', color: '#0ea5e9', type: 'expense' },
  { id: 'shopping', name: 'Compras & Vestuário', icon: 'ShoppingBag', color: '#a855f7', type: 'expense' },
  { id: 'home', name: 'Casa & Decoração', icon: 'Sofa', color: '#14b8a6', type: 'expense' },
  { id: 'beauty', name: 'Beleza & Cuidados Pessoais', icon: 'Sparkles', color: '#f472b6', type: 'expense' },
  { id: 'health', name: 'Saúde & Farmácia', icon: 'HeartPulse', color: '#10b981', type: 'expense' },
  { id: 'transport', name: 'Transportes & Combustível', icon: 'Car', color: '#06b6d4', type: 'expense' },
  { id: 'car', name: 'Automóvel & Manutenção', icon: 'Wrench', color: '#0891b2', type: 'expense' },
  { id: 'travel', name: 'Viagens & Alojamento', icon: 'Plane', color: '#38bdf8', type: 'expense' },
  { id: 'housing', name: 'Habitação & Renda', icon: 'Home', color: '#3b82f6', type: 'expense' },
  { id: 'utilities', name: 'Luz, Água & Gás', icon: 'Zap', color: '#eab308', type: 'expense' },
  { id: 'telecom', name: 'Internet & Telemóvel', icon: 'Wifi', color: '#6366f1', type: 'expense' },
  { id: 'insurance', name: 'Seguros', icon: 'Shield', color: '#78716c', type: 'expense' },
  { id: 'taxes', name: 'Impostos & Segurança Social', icon: 'Landmark', color: '#ef4444', type: 'expense' },
  { id: 'fees', name: 'Comissões Bancárias', icon: 'Percent', color: '#b91c1c', type: 'expense' },
  { id: 'cash', name: 'Levantamentos', icon: 'Banknote', color: '#a3a3a3', type: 'expense' },
  { id: 'education', name: 'Educação & Livros', icon: 'GraduationCap', color: '#2dd4bf', type: 'expense' },
  { id: 'pets', name: 'Animais', icon: 'PawPrint', color: '#fbbf24', type: 'expense' },
  { id: 'gifts', name: 'Prendas & Donativos', icon: 'Gift', color: '#fb7185', type: 'expense' },
  { id: 'tobacco', name: 'Tabaco', icon: 'Cigarette', color: '#737373', type: 'expense' },
  { id: 'salary', name: 'Salário & Vencimento', icon: 'Briefcase', color: '#10b981', type: 'income' },
  { id: 'freelance', name: 'Trabalho Extra', icon: 'Laptop', color: '#34d399', type: 'income' },
  { id: 'refund', name: 'Reembolsos', icon: 'Undo2', color: '#4ade80', type: 'income' },
  { id: 'sales', name: 'Vendas', icon: 'Tag', color: '#86efac', type: 'income' },
  { id: 'gifts_in', name: 'Dinheiro Recebido (Presentes)', icon: 'HandCoins', color: '#6ee7b7', type: 'income' },
  { id: 'investments', name: 'Investimentos & Juros', icon: 'TrendingUp', color: '#818cf8', type: 'income' },
  { id: 'transfer', name: 'Transferência Interna', icon: 'ArrowLeftRight', color: '#64748b', type: 'both' },
  { id: 'other', name: 'Outros & Diversos', icon: 'MoreHorizontal', color: '#94a3b8', type: 'both' },
];

/** Categorias de base + as criadas pelo utilizador (antes de "Outros"). */
export function buildCategories(custom: TransactionCategory[]): TransactionCategory[] {
  const base = DEFAULT_CATEGORIES.filter((c) => c.id !== 'other');
  const other = DEFAULT_CATEGORIES.find((c) => c.id === 'other')!;
  return [...base, ...custom, other];
}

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

  getCustomCategories(): TransactionCategory[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CUSTOM_CATEGORIES);
      return raw ? (JSON.parse(raw) as TransactionCategory[]) : [];
    } catch {
      return [];
    }
  },

  saveCustomCategories(cats: TransactionCategory[]) {
    localStorage.setItem(STORAGE_KEYS.CUSTOM_CATEGORIES, JSON.stringify(cats));
  },

  getRules(): CategoryRule[] {
    try {
      const raw = localStorage.getItem(STORAGE_KEYS.CATEGORY_RULES);
      return raw ? (JSON.parse(raw) as CategoryRule[]) : [];
    } catch {
      return [];
    }
  },

  saveRules(rules: CategoryRule[]) {
    localStorage.setItem(STORAGE_KEYS.CATEGORY_RULES, JSON.stringify(rules));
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

  getInvestmentAccounts(): InvestmentAccount[] {
    const raw = localStorage.getItem(STORAGE_KEYS.INVESTMENT_ACCOUNTS);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  },

  saveInvestmentAccounts(accounts: InvestmentAccount[]) {
    localStorage.setItem(STORAGE_KEYS.INVESTMENT_ACCOUNTS, JSON.stringify(accounts));
  },

  getInvestmentPositions(): InvestmentPosition[] {
    const raw = localStorage.getItem(STORAGE_KEYS.INVESTMENT_POSITIONS);
    if (!raw) return [];
    try {
      return JSON.parse(raw);
    } catch {
      return [];
    }
  },

  saveInvestmentPositions(positions: InvestmentPosition[]) {
    localStorage.setItem(STORAGE_KEYS.INVESTMENT_POSITIONS, JSON.stringify(positions));
  },

  exportData(): string {
    const data = {
      version: 1,
      exportedAt: new Date().toISOString(),
      bankAccounts: this.getBankAccounts(),
      savingsAccounts: this.getSavingsAccounts(),
      transactions: this.getTransactions(),
      budgets: this.getBudgets(),
      bankConnections: this.getBankConnections(),
      categoryRules: this.getRules(),
      customCategories: this.getCustomCategories(),
      investmentAccounts: this.getInvestmentAccounts(),
      investmentPositions: this.getInvestmentPositions(),
    };
    return JSON.stringify(data, null, 2);
  },

  importData(jsonString: string): boolean {
    try {
      const data = JSON.parse(jsonString);
      if (data.bankAccounts) this.saveBankAccounts(data.bankAccounts);
      if (data.savingsAccounts) this.saveSavingsAccounts(data.savingsAccounts);
      if (data.transactions) this.saveTransactions(data.transactions);
      if (data.budgets) this.saveBudgets(data.budgets);
      if (data.bankConnections) this.saveBankConnections(data.bankConnections);
      if (data.categoryRules) this.saveRules(data.categoryRules);
      if (data.customCategories) this.saveCustomCategories(data.customCategories);
      if (data.investmentAccounts) this.saveInvestmentAccounts(data.investmentAccounts);
      if (data.investmentPositions) this.saveInvestmentPositions(data.investmentPositions);
      return true;
    } catch (e) {
      console.error('Failed to import backup JSON', e);
      return false;
    }
  },

  resetAll() {
    Object.values(STORAGE_KEYS).forEach((key) => {
      try {
        localStorage.removeItem(key);
      } catch {
        // ignore
      }
    });
    try {
      localStorage.removeItem('kofre_sync_code');
    } catch {
      // ignore
    }
  },
};
