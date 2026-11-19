import React, { useState, useEffect } from 'react';
import { Plus, Trash2, PiggyBank, Pencil } from 'lucide-react';
import confetti from 'canvas-confetti';
import { SavingsAccount, BankAccount } from '../../types/finance';

interface SavingsManagerProps {
  savingsAccounts: SavingsAccount[];
  bankAccounts: BankAccount[];
  onCreateSavings: (data: Omit<SavingsAccount, 'id' | 'createdAt'>) => void;
  onUpdateSavings: (id: string, updates: Partial<SavingsAccount>) => void;
  onDeleteSavings: (id: string) => void;
  onTransfer: (fromAccountId: string, toSavingsId: string, amount: number, note?: string) => void;
  onWithdraw: (fromSavingsId: string, toAccountId: string, amount: number, note?: string) => void;
}

const CATEGORY_LABELS: Record<SavingsAccount['category'], string> = {
  emergency: 'Fundo de emergência',
  vacation: 'Férias & viagens',
  house: 'Habitação',
  car: 'Automóvel',
  retirement: 'PPR / Reforma',
  tech: 'Equipamento',
  other: 'Reserva geral',
};

export const SavingsManager: React.FC<SavingsManagerProps> = ({
  savingsAccounts,
  bankAccounts,
  onCreateSavings,
  onUpdateSavings,
  onDeleteSavings,
  onTransfer,
  onWithdraw,
}) => {
  const [isCreateModalOpen, setIsCreateModalOpen] = useState(false);
  const [editingSavings, setEditingSavings] = useState<SavingsAccount | null>(null);
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [selectedSavingsId, setSelectedSavingsId] = useState<string>('');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);

  // Create / Edit form state
  const [vaultMode, setVaultMode] = useState<'simple' | 'goal'>('simple');
  const [newName, setNewName] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [newInitial, setNewInitial] = useState('');
  const [newCategory, setNewCategory] = useState<SavingsAccount['category']>('other');
  const [newTargetDate, setNewTargetDate] = useState('');
  const [newInterestRate, setNewInterestRate] = useState('');
  const [newMonthlyGoal, setNewMonthlyGoal] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [createError, setCreateError] = useState('');

  // Deposit form state
  const [depositAmount, setDepositAmount] = useState('');
  const [depositMode, setDepositMode] = useState<'transfer' | 'direct'>(
    bankAccounts.length > 0 ? 'transfer' : 'direct'
  );
  const [sourceAccountId, setSourceAccountId] = useState(bankAccounts[0]?.id || '');
  const [depositNote, setDepositNote] = useState('');

  // Withdraw form state
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [withdrawMode, setWithdrawMode] = useState<'transfer' | 'direct'>(
    bankAccounts.length > 0 ? 'transfer' : 'direct'
  );
  const [destAccountId, setDestAccountId] = useState(bankAccounts[0]?.id || '');
  const [withdrawNote, setWithdrawNote] = useState('');

  useEffect(() => {
    if (!sourceAccountId && bankAccounts[0]?.id) {
      setSourceAccountId(bankAccounts[0].id);
    }
    if (!destAccountId && bankAccounts[0]?.id) {
      setDestAccountId(bankAccounts[0].id);
    }
    if (bankAccounts.length === 0) {
      setDepositMode('direct');
      setWithdrawMode('direct');
    }
  }, [bankAccounts, sourceAccountId, destAccountId]);

  const formatEuro = (val: number) =>
    new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
    }).format(val);

  const totalSaved = savingsAccounts.reduce((sum, s) => sum + s.currentAmount, 0);
  const accountsWithGoal = savingsAccounts.filter((s) => s.targetAmount > 0);
  const totalTarget = accountsWithGoal.reduce((sum, s) => sum + s.targetAmount, 0);
  const savedTowardGoals = accountsWithGoal.reduce((sum, s) => sum + s.currentAmount, 0);
  const overallProgress =
    totalTarget > 0 ? Math.min(100, Math.round((savedTowardGoals / totalTarget) * 100)) : null;

  const hasAnyInterest = savingsAccounts.some((s) => (s.annualInterestRate || 0) > 0);
  const estimatedAnnualNetInterest = savingsAccounts.reduce((sum, s) => {
    const rate = (s.annualInterestRate || 0) / 100;
    const gross = s.currentAmount * rate;
    const net = gross * (1 - 0.28);
    return sum + net;
  }, 0);

  const openCreateModal = () => {
    setEditingSavings(null);
    setVaultMode('simple');
    setNewName('');
    setNewTarget('');
    setNewInitial('');
    setNewCategory('other');
    setNewInterestRate('');
    setNewMonthlyGoal('');
    setNewTargetDate('');
    setNewNotes('');
    setCreateError('');
    setIsCreateModalOpen(true);
  };

  const openEditModal = (sav: SavingsAccount) => {
    const isGoalOrInterest = sav.targetAmount > 0 || (sav.annualInterestRate || 0) > 0;
    setEditingSavings(sav);
    setVaultMode(isGoalOrInterest ? 'goal' : 'simple');
    setNewName(sav.name);
    setNewTarget(sav.targetAmount > 0 ? String(sav.targetAmount) : '');
    setNewInitial(String(sav.currentAmount));
    setNewCategory(sav.category);
    setNewInterestRate(sav.annualInterestRate ? String(sav.annualInterestRate) : '');
    setNewMonthlyGoal(sav.monthlyContributionGoal ? String(sav.monthlyContributionGoal) : '');
    setNewTargetDate(sav.targetDate || '');
    setNewNotes(sav.notes || '');
    setCreateError('');
    setIsCreateModalOpen(true);
  };

  const handleCreateOrUpdateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setCreateError('Por favor indica um nome para a conta poupança.');
      return;
    }

    const parsedTarget = parseFloat(newTarget.replace(',', '.'));
    const target = !isNaN(parsedTarget) && parsedTarget > 0 ? parsedTarget : 0;

    const parsedInitial = parseFloat(newInitial.replace(',', '.'));
    const initial = !isNaN(parsedInitial) && parsedInitial >= 0 ? parsedInitial : 0;

    const parsedInterest = parseFloat(newInterestRate.replace(',', '.'));
    const interest =
      vaultMode === 'goal' && !isNaN(parsedInterest) && parsedInterest > 0 ? parsedInterest : 0;

    const parsedMonthly = parseFloat(newMonthlyGoal.replace(',', '.'));
    const monthly =
      vaultMode === 'goal' && !isNaN(parsedMonthly) && parsedMonthly > 0 ? parsedMonthly : undefined;

    if (editingSavings) {
      onUpdateSavings(editingSavings.id, {
        name: newName.trim(),
        targetAmount: target,
        currentAmount: initial,
        category: newCategory,
        targetDate: vaultMode === 'goal' && newTargetDate ? newTargetDate : undefined,
        annualInterestRate: interest,
        monthlyContributionGoal: monthly,
        notes: newNotes.trim() || undefined,
      });
    } else {
      onCreateSavings({
        name: newName.trim(),
        targetAmount: target,
        currentAmount: initial,
        currency: 'EUR',
        color: '#0C6B4D',
        category: newCategory,
        targetDate: vaultMode === 'goal' && newTargetDate ? newTargetDate : undefined,
        annualInterestRate: interest,
        monthlyContributionGoal: monthly,
        notes: newNotes.trim() || undefined,
      });
    }

    setEditingSavings(null);
    setIsCreateModalOpen(false);
  };

  const handleDepositSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(depositAmount.replace(',', '.'));
    if (isNaN(amt) || amt <= 0 || !selectedSavingsId) return;

    const fromId = sourceAccountId || bankAccounts[0]?.id;
    if (depositMode === 'transfer' && fromId) {
      onTransfer(fromId, selectedSavingsId, amt, depositNote || 'Reforço de conta poupança');
    } else {
      const target = savingsAccounts.find((s) => s.id === selectedSavingsId);
      if (target) {
        onUpdateSavings(target.id, { currentAmount: target.currentAmount + amt });
      }
    }

    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.7 },
      });
    } catch {
      // safe fallback
    }
    setDepositAmount('');
    setDepositNote('');
    setIsDepositModalOpen(false);
  };

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(withdrawAmount.replace(',', '.'));
    if (isNaN(amt) || amt <= 0 || !selectedSavingsId) return;

    const toId = destAccountId || bankAccounts[0]?.id;
    if (withdrawMode === 'transfer' && toId) {
      onWithdraw(selectedSavingsId, toId, amt, withdrawNote || 'Resgate de poupança para conta à ordem');
    } else {
      const target = savingsAccounts.find((s) => s.id === selectedSavingsId);
      if (target) {
        onUpdateSavings(target.id, { currentAmount: Math.max(0, target.currentAmount - amt) });
      }
    }

    setWithdrawAmount('');
    setWithdrawNote('');
    setIsWithdrawModalOpen(false);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <h1 className="font-display text-3xl font-semibold tracking-tight text-[#141513] dark:text-[#F2EFE9]">
            Cofres de Poupança
          </h1>
          <p className="text-sm text-[#6B6860] dark:text-[#9A968C] mt-1">
            Guarda reservas simples sem juros ou define metas monetárias e rendimento anual.
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="inline-flex h-9 items-center gap-1.5 rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-4 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition shrink-0 self-start sm:self-auto"
        >
          <Plus className="h-3.5 w-3.5 text-[#34D399] dark:text-[#0C6B4D]" />
          <span>Nova poupança</span>
        </button>
      </div>

      {/* Architectural KPI Strip (Obsidian Focal + Warm Paper) */}
      <section className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-[#E4E0D8] dark:bg-white/[0.08] grid grid-cols-1 sm:grid-cols-3 gap-px overflow-hidden">
        <div className="surface-obsidian bg-obsidian-grid p-6 text-[#F5F3EE] flex flex-col justify-between">
          <div className="flex items-center justify-between text-xs text-[#B8B4AA]">
            <span>Capital poupado</span>
            {overallProgress !== null ? (
              <span className="font-mono text-[#34D399] font-medium">{overallProgress}%</span>
            ) : (
              <span className="font-mono text-[#34D399] font-medium">Reserva</span>
            )}
          </div>
          <p className="mt-3 font-display text-3xl font-semibold text-white tabular-nums">
            {formatEuro(totalSaved)}
          </p>
          <p className="mt-2 text-xs text-[#B8B4AA] font-mono tabular-nums">
            {totalTarget > 0 ? `Meta global ${formatEuro(totalTarget)}` : 'Dinheiro guardado à parte'}
          </p>
        </div>

        {hasAnyInterest ? (
          <div className="bg-white dark:bg-[#151817] p-6 flex flex-col justify-between">
            <span className="text-xs font-medium text-[#6B6860] dark:text-[#9A968C]">
              Juro anual estimado (líquido)
            </span>
            <p className="mt-3 font-display text-3xl font-semibold text-[#0C6B4D] dark:text-[#34D399] tabular-nums">
              +{formatEuro(estimatedAnnualNetInterest)}
            </p>
            <p className="mt-2 text-xs text-[#6B6860] dark:text-[#9A968C]">Após retenção de 28% (IRS)</p>
          </div>
        ) : (
          <div className="bg-white dark:bg-[#151817] p-6 flex flex-col justify-between">
            <span className="text-xs font-medium text-[#6B6860] dark:text-[#9A968C]">
              Rendimento das reservas
            </span>
            <p className="mt-3 font-display text-2xl sm:text-3xl font-semibold text-[#141513] dark:text-[#F2EFE9]">
              Sem juros
            </p>
            <p className="mt-2 text-xs text-[#6B6860] dark:text-[#9A968C]">
              Apenas capital guardado (0% TANB)
            </p>
          </div>
        )}

        <div className="bg-white dark:bg-[#151817] p-6 flex flex-col justify-between">
          <div>
            <span className="text-xs font-medium text-[#6B6860] dark:text-[#9A968C]">Cofres ativos</span>
            <p className="mt-3 font-display text-3xl font-semibold text-[#141513] dark:text-[#F2EFE9] tabular-nums">
              {savingsAccounts.length}
            </p>
          </div>
          {savingsAccounts.length > 0 ? (
            <button
              onClick={() => {
                setSelectedSavingsId(savingsAccounts[0].id);
                setDepositMode(bankAccounts.length > 0 ? 'transfer' : 'direct');
                setIsDepositModalOpen(true);
              }}
              className="mt-2 text-left text-xs font-semibold text-[#0C6B4D] dark:text-[#34D399] hover:text-[#084D37] dark:hover:text-[#52E0AC] transition"
            >
              Reforçar rapidamente →
            </button>
          ) : (
            <p className="mt-2 text-xs text-[#6B6860] dark:text-[#9A968C]">Sem cofres criados</p>
          )}
        </div>
      </section>

      {/* Savings Vaults Grid */}
      {savingsAccounts.length === 0 ? (
        <div className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] grid grid-cols-1 md:grid-cols-12 overflow-hidden">
          <div className="md:col-span-5 p-8 border-b md:border-b-0 md:border-r border-[#E4E0D8] dark:border-white/[0.08] flex items-center justify-center bg-stone-grid">
            <div className="flex flex-col items-center gap-3">
              <div className="flex h-20 w-20 items-center justify-center rounded-2xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#191C1A]">
                <PiggyBank className="h-9 w-9 text-[#0C6B4D] dark:text-[#34D399]" strokeWidth={1.6} />
              </div>
              <span className="text-xs font-mono text-[#7A766D] dark:text-[#8B877E]">0,00 € guardados</span>
            </div>
          </div>

          <div className="md:col-span-7 p-6 sm:p-8 lg:p-10 flex flex-col justify-center">
            <h2 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9]">
              Adiciona a tua conta poupança ou reserva
            </h2>
            <p className="mt-2 text-sm text-[#6B6860] dark:text-[#9A968C] max-w-md leading-relaxed">
              Podes criar uma conta poupança simples sem juros apenas para registar o dinheiro guardado, ou definir metas e taxa anual se aplicável.
            </p>
            <div className="mt-6">
              <button
                onClick={openCreateModal}
                className="inline-flex h-10 items-center gap-1.5 rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-5 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition"
              >
                <Plus className="h-3.5 w-3.5 text-[#34D399] dark:text-[#0C6B4D]" />
                <span>Criar conta poupança</span>
              </button>
            </div>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {savingsAccounts.map((sav) => {
            const hasGoal = sav.targetAmount > 0;
            const hasInterest = (sav.annualInterestRate || 0) > 0;
            const percent = hasGoal
              ? Math.min(100, Math.round((sav.currentAmount / sav.targetAmount) * 100))
              : 0;
            const remaining = hasGoal ? Math.max(0, sav.targetAmount - sav.currentAmount) : 0;
            const monthsLeft =
              hasGoal && sav.monthlyContributionGoal && sav.monthlyContributionGoal > 0 && remaining > 0
                ? Math.ceil(remaining / sav.monthlyContributionGoal)
                : null;

            const radius = 24;
            const circumference = 2 * Math.PI * radius;
            const strokeDashoffset = circumference - (percent / 100) * circumference;

            return (
              <div
                key={sav.id}
                className="rounded-2xl border border-[#E4E0D8] dark:border-white/[0.09] bg-white dark:bg-[#151817] p-6 flex flex-col justify-between hover:border-[#C5BFB2] dark:hover:border-white/[0.18] transition-colors"
              >
                <div>
                  {/* Header + Radial Ring or Reserve Badge */}
                  <div className="flex items-start justify-between gap-4">
                    <div className="min-w-0">
                      <p className="text-xs font-medium text-[#6B6860] dark:text-[#9A968C]">
                        {CATEGORY_LABELS[sav.category] || 'Reserva geral'}
                      </p>
                      <h3 className="font-display text-lg font-semibold text-[#141513] dark:text-[#F2EFE9] mt-0.5 truncate">
                        {sav.name}
                      </h3>
                    </div>

                    {hasGoal ? (
                      <div className="relative h-15 w-15 shrink-0 flex items-center justify-center">
                        <svg className="h-15 w-15 -rotate-90" viewBox="0 0 60 60" aria-hidden="true">
                          <circle
                            cx="30"
                            cy="30"
                            r={radius}
                            fill="none"
                            className="stroke-[#EAE6DC] dark:stroke-white/[0.1]"
                            strokeWidth="4"
                          />
                          <circle
                            cx="30"
                            cy="30"
                            r={radius}
                            fill="none"
                            className="stroke-[#0C6B4D] dark:stroke-[#34D399]"
                            strokeWidth="4"
                            strokeLinecap="round"
                            strokeDasharray={circumference}
                            strokeDashoffset={strokeDashoffset}
                          />
                        </svg>
                        <span className="absolute text-[11px] font-mono font-semibold text-[#141513] dark:text-[#F2EFE9]">
                          {percent}%
                        </span>
                      </div>
                    ) : (
                      <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl bg-[#0C6B4D]/10 dark:bg-[#34D399]/15 text-[#0C6B4D] dark:text-[#34D399]">
                        <PiggyBank className="h-5 w-5" />
                      </div>
                    )}
                  </div>

                  {/* Balance Readout */}
                  <div className="mt-4 mb-5">
                    <p className="font-display text-2xl font-semibold text-[#141513] dark:text-[#F2EFE9] tabular-nums">
                      {formatEuro(sav.currentAmount)}
                    </p>
                    <p className="text-xs text-[#6B6860] dark:text-[#9A968C] font-mono tabular-nums mt-0.5">
                      {hasGoal ? `Objetivo ${formatEuro(sav.targetAmount)}` : 'Reserva sem meta fixa'}
                    </p>
                  </div>

                  {/* Telemetry Breakdown */}
                  <div className="space-y-2 text-xs text-[#6B6860] dark:text-[#9A968C] border-t border-[#F0EDE5] dark:border-white/[0.06] pt-4">
                    {hasGoal && (
                      <div className="flex justify-between">
                        <span>Falta poupar</span>
                        <span className="font-semibold text-[#141513] dark:text-[#F2EFE9] font-mono tabular-nums">
                          {formatEuro(remaining)}
                        </span>
                      </div>
                    )}

                    <div className="flex justify-between">
                      <span>Rendimento</span>
                      {hasInterest ? (
                        <span className="text-[#0C6B4D] dark:text-[#34D399] font-semibold font-mono tabular-nums">
                          {sav.annualInterestRate}% TANB
                        </span>
                      ) : (
                        <span className="text-[#5A5750] dark:text-[#B8B4AA] font-medium">Sem juros</span>
                      )}
                    </div>

                    {sav.targetDate && (
                      <div className="flex justify-between">
                        <span>Data alvo</span>
                        <span className="text-[#141513] dark:text-[#F2EFE9] font-medium">
                          {new Intl.DateTimeFormat('pt-PT', {
                            month: 'short',
                            year: 'numeric',
                          }).format(new Date(sav.targetDate))}
                        </span>
                      </div>
                    )}

                    {monthsLeft !== null && (
                      <div className="flex justify-between">
                        <span>Ritmo previsto</span>
                        <span className="text-[#141513] dark:text-[#F2EFE9] font-mono">~{monthsLeft} meses</span>
                      </div>
                    )}

                    {sav.notes && (
                      <p className="text-[11px] text-[#7A766D] dark:text-[#8B877E] truncate pt-0.5">
                        {sav.notes}
                      </p>
                    )}
                  </div>
                </div>

                {/* Action Footer */}
                <div className="mt-5 pt-4 border-t border-[#F0EDE5] dark:border-white/[0.06] flex items-center justify-between gap-2">
                  {confirmDeleteId === sav.id ? (
                    <div className="flex items-center justify-between w-full gap-2">
                      <span className="text-xs text-[#6B6860] dark:text-[#9A968C]">Eliminar cofre?</span>
                      <div className="flex items-center gap-1.5">
                        <button
                          onClick={() => setConfirmDeleteId(null)}
                          className="rounded-lg px-2.5 py-1 text-xs font-medium text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9] transition"
                        >
                          Não
                        </button>
                        <button
                          onClick={() => {
                            onDeleteSavings(sav.id);
                            setConfirmDeleteId(null);
                          }}
                          className="rounded-lg bg-[#C8372D]/15 dark:bg-rose-400/20 px-2.5 py-1 text-xs font-semibold text-[#C8372D] dark:text-rose-300 hover:bg-[#C8372D]/25 transition"
                        >
                          Eliminar
                        </button>
                      </div>
                    </div>
                  ) : (
                    <>
                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => {
                            setSelectedSavingsId(sav.id);
                            setDepositMode(bankAccounts.length > 0 ? 'transfer' : 'direct');
                            setIsDepositModalOpen(true);
                          }}
                          className="rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-3.5 py-1.5 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition"
                        >
                          Reforçar
                        </button>
                        <button
                          onClick={() => {
                            setSelectedSavingsId(sav.id);
                            setWithdrawMode(bankAccounts.length > 0 ? 'transfer' : 'direct');
                            setIsWithdrawModalOpen(true);
                          }}
                          disabled={sav.currentAmount <= 0}
                          className="rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#1A1D1B] px-3.5 py-1.5 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#F0EDE5] dark:hover:bg-[#222623] transition disabled:opacity-40"
                        >
                          Resgatar
                        </button>
                      </div>

                      <div className="flex items-center gap-1">
                        <button
                          onClick={() => openEditModal(sav)}
                          title="Editar conta poupança"
                          aria-label="Editar conta poupança"
                          className="p-1.5 text-[#8B877E] hover:text-[#141513] dark:hover:text-[#F2EFE9] rounded-lg hover:bg-[#F0EDE5] dark:hover:bg-white/[0.08] transition"
                        >
                          <Pencil className="h-3.5 w-3.5" />
                        </button>
                        <button
                          onClick={() => setConfirmDeleteId(sav.id)}
                          title="Eliminar conta poupança"
                          aria-label="Eliminar conta poupança"
                          className="p-1.5 text-[#8B877E] hover:text-[#C8372D] dark:hover:text-rose-400 rounded-lg hover:bg-[#C8372D]/10 dark:hover:bg-rose-400/15 transition"
                        >
                          <Trash2 className="h-4 w-4" />
                        </button>
                      </div>
                    </>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create / Edit Modal */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141513]/65 dark:bg-black/80 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl border border-[#E4E0D8] dark:border-white/[0.12] bg-white dark:bg-[#151817] p-6 my-8 shadow-2xl">
            <h2 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">
              {editingSavings ? 'Editar conta poupança' : 'Nova conta poupança'}
            </h2>
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-1 mb-4">
              {vaultMode === 'simple'
                ? 'Sítio simples para guardar dinheiro sem juros e sem metas obrigatórias.'
                : 'Define objetivo monetário, taxa de juro (TANB) ou data limite.'}
            </p>

            {/* Mode Switch */}
            <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EFECE4] dark:bg-[#0D0F0E] border border-[#E4E0D8] dark:border-white/[0.08] mb-5">
              <button
                type="button"
                onClick={() => setVaultMode('simple')}
                className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                  vaultMode === 'simple'
                    ? 'bg-[#141513] text-[#F5F3EE] dark:bg-[#F2EFE9] dark:text-[#111312]'
                    : 'text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9]'
                }`}
              >
                Reserva simples (sem juros)
              </button>
              <button
                type="button"
                onClick={() => setVaultMode('goal')}
                className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                  vaultMode === 'goal'
                    ? 'bg-[#141513] text-[#F5F3EE] dark:bg-[#F2EFE9] dark:text-[#111312]'
                    : 'text-[#6B6860] dark:text-[#9A968C] hover:text-[#141513] dark:hover:text-[#F2EFE9]'
                }`}
              >
                Com objetivo / juros
              </button>
            </div>

            {createError && (
              <div className="mb-4 p-3 rounded-xl bg-[#C8372D]/10 dark:bg-rose-400/15 border border-[#C8372D]/20 dark:border-rose-400/25 text-xs text-[#C8372D] dark:text-rose-300 font-medium">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateOrUpdateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Nome da conta poupança *
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ex: Conta Poupança, Reserva, Pé-de-meia..."
                  className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                    {editingSavings ? 'Saldo atual (€)' : 'Saldo guardado (€)'}
                  </label>
                  <input
                    type="text"
                    value={newInitial}
                    onChange={(e) => setNewInitial(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none font-mono"
                  />
                </div>

                <div>
                  <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                    Categoria
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e: any) => setNewCategory(e.target.value)}
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                  >
                    <option value="other">Reserva geral</option>
                    <option value="emergency">Fundo de emergência</option>
                    <option value="vacation">Férias & viagens</option>
                    <option value="house">Habitação / Casa</option>
                    <option value="car">Automóvel</option>
                    <option value="retirement">PPR / Reforma</option>
                    <option value="tech">Equipamento</option>
                  </select>
                </div>
              </div>

              {vaultMode === 'simple' ? (
                <div>
                  <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                    Objetivo (€) <span className="font-normal text-[#8B877E]">(opcional)</span>
                  </label>
                  <input
                    type="text"
                    value={newTarget}
                    onChange={(e) => setNewTarget(e.target.value)}
                    placeholder="Deixar vazio se não tiveres meta fixa"
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none font-mono"
                  />
                </div>
              ) : (
                <>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                        Objetivo (€) <span className="font-normal text-[#8B877E]">(opcional)</span>
                      </label>
                      <input
                        type="text"
                        value={newTarget}
                        onChange={(e) => setNewTarget(e.target.value)}
                        placeholder="5000"
                        className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                        Taxa anual bruta TANB (%)
                      </label>
                      <input
                        type="text"
                        value={newInterestRate}
                        onChange={(e) => setNewInterestRate(e.target.value)}
                        placeholder="0.00"
                        className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none font-mono"
                      />
                    </div>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <div>
                      <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                        Meta mensal (€)
                      </label>
                      <input
                        type="text"
                        value={newMonthlyGoal}
                        onChange={(e) => setNewMonthlyGoal(e.target.value)}
                        placeholder="150"
                        className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none font-mono"
                      />
                    </div>
                    <div>
                      <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                        Data limite
                      </label>
                      <input
                        type="date"
                        value={newTargetDate}
                        onChange={(e) => setNewTargetDate(e.target.value)}
                        className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                      />
                    </div>
                  </div>
                </>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Notas
                </label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Ex: Conta poupança sem juros no Montepio..."
                  className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#F0EDE5] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => {
                    setEditingSavings(null);
                    setIsCreateModalOpen(false);
                  }}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-[#6B6860] dark:text-[#9A968C] hover:bg-[#F0EDE5] dark:hover:bg-white/[0.06] transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-5 py-2 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition"
                >
                  {editingSavings ? 'Guardar alterações' : 'Criar poupança'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Deposit Modal */}
      {isDepositModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141513]/65 dark:bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E4E0D8] dark:border-white/[0.12] bg-white dark:bg-[#151817] p-6 shadow-2xl">
            <h2 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">Reforçar poupança</h2>
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-1 mb-4">
              Adiciona valor transferindo da conta à ordem ou ajustando diretamente.
            </p>

            {bankAccounts.length > 0 && (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EFECE4] dark:bg-[#0D0F0E] border border-[#E4E0D8] dark:border-white/[0.08] mb-4">
                <button
                  type="button"
                  onClick={() => setDepositMode('transfer')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    depositMode === 'transfer'
                      ? 'bg-[#141513] text-[#F5F3EE] dark:bg-[#F2EFE9] dark:text-[#111312]'
                      : 'text-[#6B6860] dark:text-[#9A968C]'
                  }`}
                >
                  Da conta à ordem
                </button>
                <button
                  type="button"
                  onClick={() => setDepositMode('direct')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    depositMode === 'direct'
                      ? 'bg-[#141513] text-[#F5F3EE] dark:bg-[#F2EFE9] dark:text-[#111312]'
                      : 'text-[#6B6860] dark:text-[#9A968C]'
                  }`}
                >
                  Depósito direto
                </button>
              </div>
            )}

            <form onSubmit={handleDepositSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Destino
                </label>
                <select
                  value={selectedSavingsId}
                  onChange={(e) => setSelectedSavingsId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                >
                  {savingsAccounts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (Atual: {formatEuro(s.currentAmount)})
                    </option>
                  ))}
                </select>
              </div>

              {depositMode === 'transfer' && bankAccounts.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                    Conta de origem
                  </label>
                  <select
                    value={sourceAccountId}
                    onChange={(e) => setSourceAccountId(e.target.value)}
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                  >
                    {bankAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({formatEuro(a.balance)})
                      </option>
                    ))}
                  </select>
                </div>
              )}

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
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    placeholder="100.00"
                    autoFocus
                    className="w-full h-11 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] pl-8 pr-4 text-lg font-semibold font-mono text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Nota (opcional)
                </label>
                <input
                  type="text"
                  value={depositNote}
                  onChange={(e) => setDepositNote(e.target.value)}
                  placeholder="Observação..."
                  className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3.5 text-xs text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#F0EDE5] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsDepositModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-[#6B6860] dark:text-[#9A968C] hover:bg-[#F0EDE5] dark:hover:bg-white/[0.06] transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-5 py-2 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition"
                >
                  Confirmar
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Withdraw Modal */}
      {isWithdrawModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#141513]/65 dark:bg-black/80 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-[#E4E0D8] dark:border-white/[0.12] bg-white dark:bg-[#151817] p-6 shadow-2xl">
            <h2 className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9]">Resgatar poupança</h2>
            <p className="text-xs text-[#6B6860] dark:text-[#9A968C] mt-1 mb-4">
              Transfere saldo de volta para a conta à ordem ou reduz o valor guardado diretamente.
            </p>

            {bankAccounts.length > 0 && (
              <div className="grid grid-cols-2 gap-1 p-1 rounded-xl bg-[#EFECE4] dark:bg-[#0D0F0E] border border-[#E4E0D8] dark:border-white/[0.08] mb-4">
                <button
                  type="button"
                  onClick={() => setWithdrawMode('transfer')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    withdrawMode === 'transfer'
                      ? 'bg-[#141513] text-[#F5F3EE] dark:bg-[#F2EFE9] dark:text-[#111312]'
                      : 'text-[#6B6860] dark:text-[#9A968C]'
                  }`}
                >
                  Para conta à ordem
                </button>
                <button
                  type="button"
                  onClick={() => setWithdrawMode('direct')}
                  className={`rounded-lg py-1.5 text-xs font-semibold transition ${
                    withdrawMode === 'direct'
                      ? 'bg-[#141513] text-[#F5F3EE] dark:bg-[#F2EFE9] dark:text-[#111312]'
                      : 'text-[#6B6860] dark:text-[#9A968C]'
                  }`}
                >
                  Ajuste direto
                </button>
              </div>
            )}

            <form onSubmit={handleWithdrawSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Origem
                </label>
                <select
                  value={selectedSavingsId}
                  onChange={(e) => setSelectedSavingsId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                >
                  {savingsAccounts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (Saldo: {formatEuro(s.currentAmount)})
                    </option>
                  ))}
                </select>
              </div>

              {withdrawMode === 'transfer' && bankAccounts.length > 0 && (
                <div>
                  <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                    Conta de destino
                  </label>
                  <select
                    value={destAccountId}
                    onChange={(e) => setDestAccountId(e.target.value)}
                    className="w-full h-10 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] px-3 text-xs text-[#141513] dark:text-[#F2EFE9] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                  >
                    {bankAccounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name}
                      </option>
                    ))}
                  </select>
                </div>
              )}

              <div>
                <label className="block text-xs font-semibold text-[#3E3C37] dark:text-[#D5D1C8] mb-1.5">
                  Valor a resgatar (€) *
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-base font-medium text-[#8B877E]">
                    €
                  </span>
                  <input
                    type="text"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    placeholder="50.00"
                    autoFocus
                    className="w-full h-11 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-[#FAF9F6] dark:bg-[#0D0F0E] pl-8 pr-4 text-lg font-semibold font-mono text-[#141513] dark:text-[#F2EFE9] placeholder-[#8B877E] focus:border-[#0C6B4D] dark:focus:border-[#34D399] focus:bg-white dark:focus:bg-[#0D0F0E] focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-2.5 pt-4 border-t border-[#F0EDE5] dark:border-white/[0.08]">
                <button
                  type="button"
                  onClick={() => setIsWithdrawModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-semibold text-[#6B6860] dark:text-[#9A968C] hover:bg-[#F0EDE5] dark:hover:bg-white/[0.06] transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-5 py-2 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white transition"
                >
                  Confirmar resgate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
