/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useEffect, useMemo } from 'react';
import { Header } from './components/layout/Header';
import { Sidebar } from './components/layout/Sidebar';
import { BottomNav } from './components/layout/BottomNav';
import { Overview } from './components/dashboard/Overview';
import { TransactionList } from './components/transactions/TransactionList';
import { SavingsManager } from './components/savings/SavingsManager';
import { BankConnectionHub } from './components/banks/BankConnectionHub';
import { AnalyticsView } from './components/analytics/AnalyticsView';
import { InvestmentsView } from './components/investments/InvestmentsView';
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
  InvestmentAccount,
  InvestmentPosition,
} from './types/finance';
import { StorageService, buildCategories } from './services/storage';
import { getPortfolioTotals } from './services/investments';
import { useCloudSync } from './hooks/useCloudSync';
import { makeSnapshot, Snapshot } from './services/cloudSync';
import { applyRules, normalizeText } from './services/categoryRules';
import {
  EnableBanking,
  EBSession,
  mapTransactions,
  sessionToAccounts,
  sessionToConnection,
} from './services/enableBanking';

export default function App() {
  const [activeTab, setActiveTab] = useState<string>(() => {
    try {
      const tab = new URLSearchParams(window.location.search).get('tab');
      if (tab && ['overview', 'transactions', 'savings', 'investments', 'banks', 'analytics'].includes(tab)) {
        return tab;
      }
    } catch {
      // ignore
    }
    return 'overview';
  });

  const [theme, setTheme] = useState<'light' | 'dark'>(() => {
    try {
      const saved = localStorage.getItem('kofre_theme');
      if (saved === 'dark' || saved === 'light') return saved;
    } catch {
      // ignore storage errors
    }
    return 'light';
  });

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem('kofre_theme', theme);
    } catch {
      // ignore storage errors
    }
    const metaTheme = document.querySelector('meta[name="theme-color"]');
    if (metaTheme) {
      metaTheme.setAttribute('content', theme === 'dark' ? '#0D0F0E' : '#F5F3EE');
    }
  }, [theme]);

  const handleToggleTheme = () => {
    setTheme((prev) => (prev === 'dark' ? 'light' : 'dark'));
  };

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
  const [investmentAccounts, setInvestmentAccounts] = useState<InvestmentAccount[]>(() =>
    StorageService.getInvestmentAccounts()
  );
  const [investmentPositions, setInvestmentPositions] = useState<InvestmentPosition[]>(() =>
    StorageService.getInvestmentPositions()
  );
  const [ebSession, setEbSession] = useState<EBSession | null>(() => EnableBanking.getSession());

  // Sincronização automática entre aparelhos
  const snapshot = makeSnapshot({
    bankAccounts,
    savingsAccounts,
    transactions,
    budgets,
    connections,
    rules,
    customCategories,
    investmentAccounts,
    investmentPositions,
    ebSession,
  });

  const applySnapshot = (snap: Snapshot) => {
    setBankAccounts(snap.bankAccounts);
    setSavingsAccounts(snap.savingsAccounts);
    setTransactions(snap.transactions);
    setBudgets(snap.budgets);
    setConnections(snap.connections);
    setRules(snap.rules ?? []);
    setCustomCategories(snap.customCategories ?? []);
    setInvestmentAccounts(snap.investmentAccounts ?? []);
    setInvestmentPositions(snap.investmentPositions ?? []);
    setEbSession(snap.ebSession);
    EnableBanking.saveSession(snap.ebSession);
  };

  const cloud = useCloudSync(snapshot, applySnapshot);

  // Sync & Toast states
  const [isSyncing, setIsSyncing] = useState<boolean>(false);
  const [syncToast, setSyncToast] = useState<string | null>(null);

  // Modals
  const [isTransactionModalOpen, setIsTransactionModalOpen] = useState(false);
  const [transactionModalType, setTransactionModalType] = useState<TransactionType>('expense');

  // Show temporary toast feedback
  const showToast = (message: string) => {
    setSyncToast(message);
    setTimeout(() => {
      setSyncToast(null);
    }, 3500);
  };

  // Regras de categorização: guardar e aplicar automaticamente a movimentos não bloqueados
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
    setTransactions((prev) =>
      prev.map((t) => (t.id === id ? { ...t, categoryId, categoryLocked: true } : t))
    );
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

  const handleCreateCategory = (
    name: string,
    color: string,
    type: 'expense' | 'income'
  ): string => {
    const id = `cat-${Date.now()}`;
    setCustomCategories((prev) => [
      ...prev,
      { id, name: name.trim(), icon: 'Tag', color, type },
    ]);
    return id;
  };

  const handleDeleteCategory = (id: string) => {
    setCustomCategories((prev) => prev.filter((c) => c.id !== id));
    setTransactions((prev) =>
      prev.map((t) => (t.categoryId === id ? { ...t, categoryId: 'other' } : t))
    );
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

  useEffect(() => {
    StorageService.saveInvestmentAccounts(investmentAccounts);
  }, [investmentAccounts]);

  useEffect(() => {
    StorageService.saveInvestmentPositions(investmentPositions);
  }, [investmentPositions]);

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
      setBankAccounts((prev) =>
        prev.map((acc) =>
          acc.id === data.accountId ? { ...acc, balance: acc.balance - data.amount } : acc
        )
      );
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

    setBankAccounts((prev) =>
      prev.map((acc) =>
        acc.id === fromAccountId ? { ...acc, balance: acc.balance - amount } : acc
      )
    );

    setSavingsAccounts((prev) =>
      prev.map((sav) =>
        sav.id === toSavingsId ? { ...sav, currentAmount: sav.currentAmount + amount } : sav
      )
    );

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

    setSavingsAccounts((prev) =>
      prev.map((sav) =>
        sav.id === fromSavingsId
          ? { ...sav, currentAmount: Math.max(0, sav.currentAmount - amount) }
          : sav
      )
    );

    setBankAccounts((prev) =>
      prev.map((acc) =>
        acc.id === toAccountId ? { ...acc, balance: acc.balance + amount } : acc
      )
    );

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

    const net = imported.reduce((sum, t) => {
      return t.type === 'income' ? sum + t.amount : sum - t.amount;
    }, 0);

    setBankAccounts((prev) =>
      prev.map((a) => (a.id === accountId ? { ...a, balance: Math.max(0, a.balance + net) } : a))
    );

    showToast(`${imported.length} movimentos importados para a conta!`);
  };

  // Investments CRUD & Import
  const handleAddInvestmentAccount = (accData: Omit<InvestmentAccount, 'id'>): InvestmentAccount => {
    const newAcc: InvestmentAccount = {
      ...accData,
      id: `inv-acc-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setInvestmentAccounts((prev) => [...prev, newAcc]);
    showToast(`Corretora "${accData.name}" adicionada.`);
    return newAcc;
  };

  const handleUpdateInvestmentAccount = (id: string, patch: Partial<InvestmentAccount>) => {
    setInvestmentAccounts((prev) => prev.map((a) => (a.id === id ? { ...a, ...patch } : a)));
    showToast('Corretora atualizada.');
  };

  const handleDeleteInvestmentAccount = (id: string) => {
    setInvestmentAccounts((prev) => prev.filter((a) => a.id !== id));
    setInvestmentPositions((prev) => prev.filter((p) => p.accountId !== id));
    showToast('Corretora e respetivas posições removidas.');
  };

  const handleAddInvestmentPosition = (posData: Omit<InvestmentPosition, 'id'>) => {
    const newPos: InvestmentPosition = {
      ...posData,
      id: `inv-pos-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    };
    setInvestmentPositions((prev) => [newPos, ...prev]);
    showToast(`Posição ${posData.symbol} adicionada.`);
  };

  const handleUpdateInvestmentPosition = (id: string, patch: Partial<InvestmentPosition>) => {
    setInvestmentPositions((prev) => prev.map((p) => (p.id === id ? { ...p, ...patch } : p)));
    showToast('Posição atualizada.');
  };

  const handleDeleteInvestmentPosition = (id: string) => {
    setInvestmentPositions((prev) => prev.filter((p) => p.id !== id));
    showToast('Posição removida.');
  };

  const handleImportInvestmentPositions = (
    accountId: string,
    imported: InvestmentPosition[],
    replaceSource?: 'csv' | 'trading212',
    cashUpdate?: { cashBalance: number; syncedAt: string; currency: string }
  ) => {
    setInvestmentPositions((prev) => {
      const base = replaceSource
        ? prev.filter((p) => !(p.accountId === accountId && p.source === replaceSource))
        : prev;
      const bySymbol = new Map<string, InvestmentPosition>();
      for (const p of base) {
        bySymbol.set(`${p.accountId}:${p.symbol.toUpperCase()}`, p);
      }
      for (const imp of imported) {
        bySymbol.set(`${imp.accountId}:${imp.symbol.toUpperCase()}`, imp);
      }
      return Array.from(bySymbol.values());
    });

    if (cashUpdate) {
      setInvestmentAccounts((prev) =>
        prev.map((a) =>
          a.id === accountId
            ? {
                ...a,
                cashBalance: cashUpdate.cashBalance,
                currency: cashUpdate.currency || a.currency,
                isApiLinked: true,
                apiProvider: 'trading212',
                lastSyncedAt: cashUpdate.syncedAt,
              }
            : a
        )
      );
    }

    showToast(`${imported.length} posições guardadas na carteira.`);
  };

  // Reset all application data (confirmation handled inline in UI)
  const handleResetAllData = () => {
    StorageService.resetAll();
    setBankAccounts([]);
    setSavingsAccounts([]);
    setTransactions([]);
    setBudgets([]);
    setConnections([]);
    setRules([]);
    setCustomCategories([]);
    setInvestmentAccounts([]);
    setInvestmentPositions([]);
    setEbSession(null);
    EnableBanking.saveSession(null);
    showToast('Todos os dados foram removidos.');
  };

  // Reload state after JSON backup import
  const handleReloadBackup = () => {
    setBankAccounts(StorageService.getBankAccounts());
    setSavingsAccounts(StorageService.getSavingsAccounts());
    setTransactions(StorageService.getTransactions());
    setBudgets(StorageService.getBudgets());
    setConnections(StorageService.getBankConnections());
    setRules(StorageService.getRules());
    setCustomCategories(StorageService.getCustomCategories());
    setInvestmentAccounts(StorageService.getInvestmentAccounts());
    setInvestmentPositions(StorageService.getInvestmentPositions());
    showToast('Backup restaurado com sucesso.');
  };

  // Ligar ao banco via Enable Banking PSD2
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
        const others = prev.filter(
          (a) => !updated.some((u) => u.externalId && u.externalId === a.externalId)
        );
        return [...others, ...updated];
      });
      setTransactions((prev) => {
        const known = new Set(prev.map((t) => t.bankReference).filter(Boolean));
        const fresh = newTx.filter((t) => !known.has(t.bankReference));
        return [...fresh, ...prev];
      });
      setConnections((prev) => [
        ...prev.filter((c) => c.bankId !== 'montepio'),
        sessionToConnection(session, now),
      ]);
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

  // Sincronizar bancos manualmente
  const handleSyncAllBanks = () => {
    const session = ebSession;
    if (!session) {
      showToast('Sem banco ligado. Liga o Montepio no separador Bancos & Dados ou importa um extrato CSV.');
      return;
    }
    if (new Date(session.validUntil).getTime() < Date.now()) {
      showToast('A autorização do banco expirou. Volta a ligar o banco.');
      return;
    }
    void syncSession(session, bankAccounts);
  };

  const checkingTotal = bankAccounts.reduce((sum, acc) => sum + acc.balance, 0);
  const savingsTotal = savingsAccounts.reduce((sum, acc) => sum + acc.currentAmount, 0);
  const investmentsTotal = useMemo(
    () => getPortfolioTotals(investmentAccounts, investmentPositions).totalValue,
    [investmentAccounts, investmentPositions]
  );
  const netWorth = checkingTotal + savingsTotal + investmentsTotal;

  return (
    <div className="min-h-screen bg-[#F5F3EE] dark:bg-[#0D0F0E] text-[#141513] dark:text-[#F2EFE9] flex selection:bg-[#0C6B4D]/15 selection:text-[#0C6B4D] dark:selection:bg-[#34D399]/20 dark:selection:text-[#34D399]">
      {/* Desktop Architectural Sidebar */}
      <Sidebar
        activeTab={activeTab}
        onTabChange={setActiveTab}
        netWorth={netWorth}
        checkingTotal={checkingTotal}
        savingsTotal={savingsTotal}
        investmentsTotal={investmentsTotal}
        accountsCount={bankAccounts.length}
        theme={theme}
        onToggleTheme={handleToggleTheme}
      />

      {/* Workspace Column */}
      <div className="flex-1 flex flex-col min-w-0 lg:pl-64">
        <Header
          activeTab={activeTab}
          onTabChange={setActiveTab}
          onOpenNewTransaction={() => {
            setTransactionModalType('expense');
            setIsTransactionModalOpen(true);
          }}
          onSyncBanks={handleSyncAllBanks}
          isSyncing={isSyncing}
          theme={theme}
          onToggleTheme={handleToggleTheme}
        />

        <main className="flex-1 mx-auto w-full max-w-[1400px] px-4 sm:px-6 lg:px-10 pt-8 pb-24 lg:pb-14">
          {activeTab === 'overview' && (
            <Overview
              bankAccounts={bankAccounts}
              savingsAccounts={savingsAccounts}
              investmentAccounts={investmentAccounts}
              investmentPositions={investmentPositions}
              transactions={transactions}
              categories={categories}
              budgets={budgets}
              onOpenNewTransaction={(type) => {
                setTransactionModalType(type || 'expense');
                setIsTransactionModalOpen(true);
              }}
              onOpenTransferToSavings={() => {
                setActiveTab('savings');
              }}
              onOpenNewSavings={() => {
                setActiveTab('savings');
              }}
              onOpenNewAccount={() => {
                setActiveTab('banks');
              }}
              onNavigateToTab={setActiveTab}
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
              onOpenImportModal={() => {
                setActiveTab('banks');
              }}
              rules={rules}
              onChangeCategory={handleChangeCategory}
              onDeleteRule={handleDeleteRule}
              customCategories={customCategories}
              onCreateCategory={handleCreateCategory}
              onDeleteCategory={handleDeleteCategory}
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

          {activeTab === 'investments' && (
            <InvestmentsView
              accounts={investmentAccounts}
              positions={investmentPositions}
              onAddAccount={handleAddInvestmentAccount}
              onUpdateAccount={handleUpdateInvestmentAccount}
              onDeleteAccount={handleDeleteInvestmentAccount}
              onAddPosition={handleAddInvestmentPosition}
              onUpdatePosition={handleUpdateInvestmentPosition}
              onDeletePosition={handleDeleteInvestmentPosition}
              onImportPositions={handleImportInvestmentPositions}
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
              onReloadBackup={handleReloadBackup}
              theme={theme}
              onToggleTheme={handleToggleTheme}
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
      </div>

      {/* Toast Feedback Notification */}
      {syncToast && (
        <div className="fixed top-20 right-4 lg:right-8 z-50 rounded-xl border border-[#141513]/15 dark:border-white/[0.12] bg-[#141513] dark:bg-[#1E211F] px-4 py-2.5 text-xs font-medium text-[#F5F3EE] shadow-lg">
          {syncToast}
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
