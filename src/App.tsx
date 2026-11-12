/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Header } from './components/layout/Header';
import { BottomNav } from './components/layout/BottomNav';
import { Overview } from './components/dashboard/Overview';
import { TransactionList } from './components/transactions/TransactionList';
import { SavingsManager } from './components/savings/SavingsManager';
import { BankConnectionHub } from './components/banks/BankConnectionHub';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { TransactionModal } from './components/transactions/TransactionModal';
import { OfflineBanner } from './components/common/OfflineBanner';
import {
  BankAccount,
  SavingsAccount,
  Transaction,
  TransactionCategory,
  Budget,
  BankSyncConnection,
  TransactionType,
  CategoryRule,
} from './types/finance';
import { StorageService, buildCategories } from './services/storage';
import { useCloudSync } from './hooks/useCloudSync';
import { makeSnapshot, Snapshot } from './services/cloudSync';
import { applyRules, normalizeText } from './services/categoryRules';
import { EnableBanking, EBSession, mapTransactions, sessionToAccounts, sessionToConnection } from './services/enableBanking';

export default function App() {
  const [activeTab, setActiveTab] = useState<string>('overview');

  // Application Data States
  const [bankAccounts, setBankAccounts] = useState<BankAccount[]>(() =>
    StorageService.getBankAccounts()
  );
  const [savingsAccounts, setSavingsAccounts] = useState<SavingsAccount[]>(() =>
    StorageService.getSavingsAccounts()
  );
  const [transactions, setTransactions] = useState<Transaction[]>(() =>
    StorageService.getTransactions()
  );
  const [customCategories, setCustomCategories] = useState<TransactionCategory[]>(() =>
    StorageService.getCustomCategories()
  );
  const categories = useMemo(() => buildCategories(customCategories), [customCategories]);
  const [budgets, setBudgets] = useState<Budget[]>(() =>
    StorageService.getBudgets()
  );
  const [connections, setConnections] = useState<BankSyncConnection[]>(() =>
    StorageService.getBankConnections()
  );

  const [rules, setRules] = useState<CategoryRule[]>(() => StorageService.getRules());
  const [ebSession, setEbSession] = useState<EBSession | null>(() => EnableBanking.getSession());

  // Sincronização automática entre aparelhos (D1)
  const snapshot = makeSnapshot({ bankAccounts, savingsAccounts, transactions, budgets, connections, rules, customCategories, ebSession });
  const applySnapshot = (snap: Snapshot) => {
    setBankAccounts(snap.bankAccounts);
    setSavingsAccounts(snap.savingsAccounts);
    setTransactions(snap.transactions);
    setBudgets(snap.budgets);
    setConnections(snap.connections);
    setRules(snap.rules ?? []);
    setCustomCategories(snap.customCategories ?? []);
    setEbSession(snap.ebSession);
    EnableBanking.saveSession(snap.ebSession);
  };
  const cloud = useCloudSync(snapshot, applySnapshot);

  // Sync state
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncToast, setSyncToast] = useState<string | null>(null);

  // Modals
  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
  const [transactionModalType, setTransactionModalType] = useState<TransactionType>('expense');

  // Regras de categorização: guardar e aplicar (também a movimentos novos de importações/sincronização)
  useEffect(() => {
    StorageService.saveRules(rules);
  }, [rules]);

  useEffect(() => {
    StorageService.saveCustomCategories(customCategories);
  }, [customCategories]);

  useEffect(() => {
    setTransactions((prev) => applyRules(prev, rules, categories));
  }, [rules, transactions, categories]);

  const handleChangeCategory = (id: string, categoryId: string, rulePattern: string | null) => {
    setTransactions((prev) => prev.map((t) => (t.id === id ? { ...t, categoryId, categoryLocked: true } : t)));
    const pattern = rulePattern ? normalizeText(rulePattern) : '';
    if (pattern.length >= 2) {
      setRules((prev) => {
        const existing = prev.find((r) => r.pattern === pattern);
        const rule: CategoryRule = {
          id: existing?.id ?? `rule-${Date.now()}`,
          pattern,
          categoryId,
          createdAt: existing?.createdAt ?? new Date().toISOString(),
        };
        return [...prev.filter((r) => r.pattern !== pattern), rule];
      });
      showToast(`Regra guardada: «${pattern}» passa a esta categoria.`);
    } else {
      showToast('Categoria atualizada.');
    }
  };

  const handleCreateCategory = (name: string, color: string, type: 'expense' | 'income'): string => {
    const id = `cat-${Date.now()}`;
    setCustomCategories((prev) => [...prev, { id, name: name.trim(), icon: 'Tag', color, type }]);
    return id;
  };

  const handleDeleteCategory = (id: string) => {
    setCustomCategories((prev) => prev.filter((c) => c.id !== id));
    setTransactions((prev) => prev.map((t) => (t.categoryId === id ? { ...t, categoryId: 'other' } : t)));
    setRules((prev) => prev.filter((r) => r.categoryId !== id));
    setBudgets((prev) => prev.filter((b) => b.categoryId !== id));
  };

  const handleDeleteRule = (id: string) => {
    setRules((prev) => prev.filter((r) => r.id !== id));
  };

  // Persist whenever state changes
  useEffect(() => {
    StorageService.saveBankAccounts(bankAccounts);
  }, [bankAccounts]);

  useEffect(() => {
    StorageService.saveSavingsAccounts(savingsAccounts);
  }, [savingsAccounts]);

  useEffect(() => {
    StorageService.saveTransactions(transactions);
  }, [transactions]);

  useEffect(() => {
    StorageService.saveBankConnections(connections);
  }, [connections]);

  useEffect(() => {
    StorageService.saveBudgets(budgets);
  }, [budgets]);

  // Show temporary toast feedback
  const showToast = (message: string) => {
    setSyncToast(message);
    setTimeout(() => {
      setSyncToast(null);
    }, 3500);
  };

  // Add new transaction
  const handleAddTransaction = (data: {
    description: string;
    amount: number;
    type: TransactionType;
    categoryId: string;
    accountId: string;
    destinationAccountId?: string;
    date: string;
    paymentMethod?: any;
    notes?: string;
  }) => {
    const newTx: Transaction = {
      id: `tx-${Date.now()}-${Math.random().toString(36).substring(2, 7)}`,
      ...data,
      isBankSynced: false,
    };

    setTransactions((prev) => [newTx, ...prev]);

    // Update account balances
    if (data.type === 'expense') {
      setBankAccounts((prev) =>
        prev.map((acc) =>
          acc.id === data.accountId ? { ...acc, balance: acc.balance - data.amount } : acc
        )
      );
    } else if (data.type === 'income') {
      setBankAccounts((prev) =>
        prev.map((acc) =>
          acc.id === data.accountId ? { ...acc, balance: acc.balance + data.amount } : acc
        )
      );
    } else if (data.type === 'transfer') {
      // Deduct from checking account
      setBankAccounts((prev) =>
        prev.map((acc) =>
          acc.id === data.accountId ? { ...acc, balance: acc.balance - data.amount } : acc
        )
      );
      // Add to savings account if destination is a savings account
      if (data.destinationAccountId) {
        setSavingsAccounts((prev) =>
          prev.map((sav) =>
            sav.id === data.destinationAccountId
              ? { ...sav, currentAmount: sav.currentAmount + data.amount }
              : sav
          )
        );
      }
    }

    showToast('Movimento registado com sucesso.');
  };

  // Delete transaction
  const handleDeleteTransaction = (id: string) => {
    const tx = transactions.find((t) => t.id === id);
    if (!tx) return;

    // Rollback balance adjustment
    if (tx.type === 'expense') {
      setBankAccounts((prev) =>
        prev.map((acc) => (acc.id === tx.accountId ? { ...acc, balance: acc.balance + tx.amount } : acc))
      );
    } else if (tx.type === 'income') {
      setBankAccounts((prev) =>
        prev.map((acc) => (acc.id === tx.accountId ? { ...acc, balance: acc.balance - tx.amount } : acc))
      );
    } else if (tx.type === 'transfer' && tx.destinationAccountId) {
      setBankAccounts((prev) =>
        prev.map((acc) => (acc.id === tx.accountId ? { ...acc, balance: acc.balance + tx.amount } : acc))
      );
      setSavingsAccounts((prev) =>
        prev.map((sav) =>
          sav.id === tx.destinationAccountId
            ? { ...sav, currentAmount: Math.max(0, sav.currentAmount - tx.amount) }
            : sav
        )
      );
    }

    setTransactions((prev) => prev.filter((t) => t.id !== id));
    showToast('Movimento eliminado.');
  };

  // Create Savings Account
  const handleCreateSavings = (data: Omit<SavingsAccount, 'id' | 'createdAt'>) => {
    const newSavings: SavingsAccount = {
      ...data,
      id: `sav-${Date.now()}`,
      createdAt: new Date().toISOString(),
    };

    setSavingsAccounts((prev) => [...prev, newSavings]);
    showToast(`Conta Poupança "${data.name}" criada.`);
  };

  // Update Savings Account
  const handleUpdateSavings = (id: string, updates: Partial<SavingsAccount>) => {
    setSavingsAccounts((prev) => prev.map((s) => (s.id === id ? { ...s, ...updates } : s)));
  };

  // Delete Savings Account
  const handleDeleteSavings = (id: string) => {
    setSavingsAccounts((prev) => prev.filter((s) => s.id !== id));
    showToast('Conta poupança removida.');
  };

  // Transfer from Bank Account to Savings Account
  const handleTransferToSavings = (
    fromAccountId: string,
    toSavingsId: string,
    amount: number,
    note?: string
  ) => {
    const fromAcc = bankAccounts.find((a) => a.id === fromAccountId);
    const toSav = savingsAccounts.find((s) => s.id === toSavingsId);

    if (!fromAcc || !toSav) return;

    // Deduct from bank account
    setBankAccounts((prev) =>
      prev.map((acc) =>
        acc.id === fromAccountId ? { ...acc, balance: acc.balance - amount } : acc
      )
    );

    // Add to savings account
    setSavingsAccounts((prev) =>
      prev.map((sav) =>
        sav.id === toSavingsId ? { ...sav, currentAmount: sav.currentAmount + amount } : sav
      )
    );

    // Record transaction
    const newTx: Transaction = {
      id: `tx-sav-${Date.now()}`,
      description: `Reforço Poupança: ${toSav.name}`,
      amount,
      type: 'transfer',
      categoryId: 'transfer',
      accountId: fromAccountId,
      destinationAccountId: toSavingsId,
      date: new Date().toISOString().split('T')[0],
      paymentMethod: 'transfer',
      notes: note,
    };

    setTransactions((prev) => [newTx, ...prev]);
    showToast(`Transferência de ${amount.toFixed(2)} € para "${toSav.name}" realizada!`);
  };

  // Withdraw from Savings Account to Bank Account
  const handleWithdrawFromSavings = (
    fromSavingsId: string,
    toAccountId: string,
    amount: number,
    note?: string
  ) => {
    const fromSav = savingsAccounts.find((s) => s.id === fromSavingsId);
    const toAcc = bankAccounts.find((a) => a.id === toAccountId);

    if (!fromSav || !toAcc) return;

    // Deduct from savings account
    setSavingsAccounts((prev) =>
      prev.map((sav) =>
        sav.id === fromSavingsId
          ? { ...sav, currentAmount: Math.max(0, sav.currentAmount - amount) }
          : sav
      )
    );

    // Add to bank account
    setBankAccounts((prev) =>
      prev.map((acc) =>
        acc.id === toAccountId ? { ...acc, balance: acc.balance + amount } : acc
      )
    );

    // Record transaction
    const newTx: Transaction = {
      id: `tx-resg-${Date.now()}`,
      description: `Resgate Poupança: ${fromSav.name}`,
      amount,
      type: 'income',
      categoryId: 'transfer',
      accountId: toAccountId,
      date: new Date().toISOString().split('T')[0],
      paymentMethod: 'transfer',
      notes: note,
    };

    setTransactions((prev) => [newTx, ...prev]);
    showToast(`Resgate de ${amount.toFixed(2)} € creditado na conta "${toAcc.name}".`);
  };

  // Add Manual Account
  const handleAddManualAccount = (accData: Omit<BankAccount, 'id'>) => {
    const newAcc: BankAccount = {
      ...accData,
      id: `acc-manual-${Date.now()}`,
    };
    setBankAccounts((prev) => [...prev, newAcc]);
    showToast(`Conta "${accData.name}" adicionada.`);
  };

  // Import Statement Transactions
  const handleImportTransactions = (imported: Transaction[], accountId: string) => {
    setTransactions((prev) => [...imported, ...prev]);

    // Adjust account balance based on net of imported
    const net = imported.reduce((sum, t) => {
      return t.type === 'income' ? sum + t.amount : sum - t.amount;
    }, 0);

    setBankAccounts((prev) =>
      prev.map((a) => (a.id === accountId ? { ...a, balance: Math.max(0, a.balance + net) } : a))
    );

    showToast(`${imported.length} movimentos importados para a conta!`);
  };

  // Reset all application data
  const handleResetAllData = () => {
    if (confirm('Tens a certeza que desejas apagar todos os dados locais? A aplicação ficará totalmente limpa e vazia.')) {
      StorageService.resetAll();
      setBankAccounts([]);
      setSavingsAccounts([]);
      setTransactions([]);
      setBudgets([]);
      setConnections([]);
      setRules([]);
      setCustomCategories([]);
      setEbSession(null);
      EnableBanking.saveSession(null);
      showToast('Todos os dados foram removidos. Aplicação limpa.');
    }
  };

  // Ligar ao banco (redireciona para a autorização no banco)
  const handleConnectBank = async (bankName: string) => {
    try {
      await EnableBanking.startLinking(bankName);
    } catch (e: any) {
      showToast(e?.message || 'Não foi possível iniciar a ligação ao banco.');
    }
  };

  // Lê saldos e movimentos das contas ligadas e junta-os sem duplicar
  const syncSession = async (session: EBSession, existingAccounts: BankAccount[]) => {
    setIsSyncing(true);
    try {
      const linked = sessionToAccounts(session, existingAccounts);
      const since = new Date(Date.now() - 90 * 86400000).toISOString().slice(0, 10);
      const newTx: Transaction[] = [];
      const updated: BankAccount[] = [];
      const now = new Date().toISOString();

      for (const acc of linked) {
        const balance = await EnableBanking.fetchBalance(acc.externalId!);
        const raw = await EnableBanking.fetchTransactions(acc.externalId!, since);
        newTx.push(...mapTransactions(raw, acc.id, acc.externalId!));
        updated.push({ ...acc, balance: balance ?? acc.balance, lastSyncedAt: now });
      }

      setBankAccounts((prev) => {
        const others = prev.filter((a) => !updated.some((u) => u.externalId && u.externalId === a.externalId));
        return [...others, ...updated];
      });
      let added = 0;
      setTransactions((prev) => {
        const known = new Set(prev.map((t) => t.bankReference).filter(Boolean));
        const fresh = newTx.filter((t) => !known.has(t.bankReference));
        added = fresh.length;
        return [...fresh, ...prev];
      });
      setConnections((prev) => [...prev.filter((c) => c.bankId !== 'montepio'), sessionToConnection(session, now)]);
      showToast(`Sincronizado: ${updated.length} conta(s) e movimentos dos últimos 90 dias.`);
    } catch (e: any) {
      showToast(e?.message || 'Erro ao sincronizar com o banco.');
    } finally {
      setIsSyncing(false);
    }
  };

  // Regresso do banco (?enablebanking_callback=true&code=...)
  useEffect(() => {
    const cb = EnableBanking.readCallback();
    if (!cb) return;
    setActiveTab('banks');
    if ('error' in cb) {
      showToast(`Autorização cancelada: ${cb.error}`);
      return;
    }
    (async () => {
      try {
        const session = await EnableBanking.completeLinking(cb.code, cb.state);
        setEbSession(session);
        await syncSession(session, StorageService.getBankAccounts());
      } catch (e: any) {
        showToast(e?.message || 'Não foi possível concluir a ligação ao banco.');
      }
    })();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sincronizar bancos
  const handleSyncAllBanks = () => {
    const session = ebSession;
    if (!session) {
      showToast('Sem banco ligado. Liga o Montepio no separador Contas ou importa um extrato CSV.');
      return;
    }
    if (new Date(session.validUntil).getTime() < Date.now()) {
      showToast('A autorização do banco expirou. Volta a ligar o banco.');
      return;
    }
    void syncSession(session, bankAccounts);
  };

  return (
    <div className="min-h-screen bg-[#090d16] text-slate-100 flex flex-col selection:bg-emerald-500/20 selection:text-emerald-400">
      {/* Top Header */}
      <Header
        activeTab={activeTab}
        onTabChange={setActiveTab}
        onOpenNewTransaction={() => {
          setTransactionModalType('expense');
          setIsTransactionModalOpen(true);
        }}
        onSyncBanks={handleSyncAllBanks}
        isSyncing={isSyncing}
      />

      {/* Main Content Viewport */}
      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 pt-6 pb-24 lg:pb-12">
        {activeTab === 'overview' && (
          <Overview
            bankAccounts={bankAccounts}
            savingsAccounts={savingsAccounts}
            transactions={transactions}
            categories={categories}
            budgets={budgets}
            onOpenNewTransaction={(type) => {
              setTransactionModalType(type || 'expense');
              setIsTransactionModalOpen(true);
            }}
            onOpenTransferToSavings={(savingsId) => {
              setActiveTab('savings');
            }}
            onOpenNewSavings={() => {
              setActiveTab('savings');
            }}
            onOpenNewAccount={() => {
              setActiveTab('banks');
            }}
            onNavigateToTab={setActiveTab}
            onSyncBanks={handleSyncAllBanks}
            isSyncing={isSyncing}
          />
        )}

        {activeTab === 'transactions' && (
          <TransactionList
            transactions={transactions}
            bankAccounts={bankAccounts}
            categories={categories}
            onOpenNewTransaction={(type) => {
              setTransactionModalType(type || 'expense');
              setIsTransactionModalOpen(true);
            }}
            onDeleteTransaction={handleDeleteTransaction}
            rules={rules}
            onChangeCategory={handleChangeCategory}
            onDeleteRule={handleDeleteRule}
            customCategories={customCategories}
            onCreateCategory={handleCreateCategory}
            onDeleteCategory={handleDeleteCategory}
            onOpenImportModal={() => {
              setActiveTab('banks');
            }}
          />
        )}

        {activeTab === 'savings' && (
          <SavingsManager
            savingsAccounts={savingsAccounts}
            bankAccounts={bankAccounts}
            onCreateSavings={handleCreateSavings}
            onUpdateSavings={handleUpdateSavings}
            onDeleteSavings={handleDeleteSavings}
            onTransfer={handleTransferToSavings}
            onWithdraw={handleWithdrawFromSavings}
          />
        )}

        {activeTab === 'banks' && (
          <BankConnectionHub
            bankAccounts={bankAccounts}
            connections={connections}
            onAddManualAccount={handleAddManualAccount}
            onImportTransactions={handleImportTransactions}
            onConnectBank={handleConnectBank}
            cloudStatus={cloud.status}
            onCloudSyncNow={() => void cloud.syncNow()}
            isSyncing={isSyncing}
            onResetAllData={handleResetAllData}
          />
        )}

        {activeTab === 'analytics' && (
          <AnalyticsView
            transactions={transactions}
            categories={categories}
            budgets={budgets}
          />
        )}
      </main>

      {/* Toast Feedback Notification */}
      {syncToast && (
        <div className="fixed top-20 right-4 z-50 flex items-center gap-2 rounded-xl border border-emerald-500/30 bg-[#0f172a]/95 px-4 py-3 text-xs font-semibold text-emerald-400 shadow-2xl backdrop-blur-md animate-in fade-in slide-in-from-top-2">
          <span className="h-2 w-2 rounded-full bg-emerald-400 animate-pulse" />
          <span>{syncToast}</span>
        </div>
      )}

      {/* Offline PWA Badge */}
      <OfflineBanner />

      {/* Mobile Ergonomic Bottom Tab Navigation */}
      <BottomNav activeTab={activeTab} onTabChange={setActiveTab} />

      {/* New Transaction Modal */}
      <TransactionModal
        isOpen={isTransactionModalOpen}
        onClose={() => setIsTransactionModalOpen(false)}
        onSubmit={handleAddTransaction}
        bankAccounts={bankAccounts}
        savingsAccounts={savingsAccounts}
        categories={categories}
        initialType={transactionModalType}
      />
    </div>
  );
}
