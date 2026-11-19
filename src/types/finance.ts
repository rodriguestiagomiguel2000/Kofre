export type AccountType = 'checking' | 'credit' | 'cash';

export interface BankAccount {
  id: string;
  name: string;
  bankName: string;
  bankId: string; // e.g. 'cgd', 'millennium', 'santander', 'activobank', 'revolut', 'novobanco'
  accountNumberMasked: string; // e.g. 'PT50 **** 1284'
  balance: number;
  type: AccountType;
  currency: string;
  color: string;
  isLinkedToBank: boolean;
  lastSyncedAt?: string;
  externalId?: string; // id da conta no Enable Banking (uid)
}

export interface SavingsAccount {
  id: string;
  name: string;
  targetAmount: number;
  currentAmount: number;
  currency: string;
  color: string;
  category: 'emergency' | 'vacation' | 'house' | 'car' | 'retirement' | 'tech' | 'other';
  targetDate?: string;
  annualInterestRate?: number; // TANB %
  monthlyContributionGoal?: number;
  notes?: string;
  createdAt: string;
}

export type TransactionType = 'expense' | 'income' | 'transfer';

export interface TransactionCategory {
  id: string;
  name: string;
  icon: string;
  color: string;
  type: 'expense' | 'income' | 'both';
}

export interface Transaction {
  id: string;
  description: string;
  amount: number; // positive for income, positive amount for expense/transfer with type specified
  type: TransactionType;
  categoryId: string;
  accountId: string; // source account
  destinationAccountId?: string; // used for transfers (e.g. to savings account)
  date: string; // ISO date string YYYY-MM-DD
  paymentMethod?: 'multibanco' | 'mbway' | 'debit' | 'credit' | 'transfer' | 'direct_debit' | 'cash';
  notes?: string;
  isBankSynced?: boolean;
  bankReference?: string;
  categoryLocked?: boolean; // categoria escolhida manualmente: as regras não a alteram
}

export interface CategoryRule {
  id: string;
  pattern: string; // texto normalizado (minúsculas, sem acentos) contido na descrição
  categoryId: string;
  createdAt: string;
}

export interface Budget {
  id: string;
  categoryId: string;
  monthlyLimit: number;
}

export interface SupportedBank {
  id: string;
  name: string;
  shortName: string;
  logoBg: string;
  logoText: string;
  country: string;
  psd2Ready: boolean;
  type: 'bank' | 'fintech' | 'savings';
}

export interface BankSyncConnection {
  id: string;
  bankId: string;
  status: 'connected' | 'expired' | 'error' | 'syncing';
  connectedAt: string;
  expiresAt: string; // PSD2 consent 90 days
  lastSync: string;
  accountsLinkedCount: number;
}

export type AssetClass = 'etf' | 'stock' | 'crypto' | 'bond' | 'fund' | 'other';

export interface InvestmentAccount {
  id: string;
  name: string;
  brokerId: string; // 'trading212' | 'traderepublic' | 'degiro' | 'xtb' | 'ibkr' | 'manual'
  brokerName: string;
  cashBalance: number;
  currency: string;
  isApiLinked?: boolean;
  apiProvider?: 'trading212';
  lastSyncedAt?: string;
  notes?: string;
}

export interface InvestmentPosition {
  id: string;
  accountId: string;
  symbol: string;
  apiTicker?: string;
  name: string;
  isin?: string;
  assetClass: AssetClass;
  quantity: number;
  averagePrice: number;
  currentPrice: number;
  currency: string;
  unrealizedPnl?: number;
  source?: 'manual' | 'csv' | 'trading212';
  updatedAt: string;
}

