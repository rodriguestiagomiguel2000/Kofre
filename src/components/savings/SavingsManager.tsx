import React, { useState } from 'react';
import {
  PiggyBank,
  Plus,
  TrendingUp,
  Target,
  ArrowRight,
  Shield,
  Plane,
  Home,
  Car,
  Briefcase,
  Laptop,
  CheckCircle2,
  Trash2,
  Calendar,
  Percent,
  Sparkles,
} from 'lucide-react';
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
  const [isDepositModalOpen, setIsDepositModalOpen] = useState(false);
  const [isWithdrawModalOpen, setIsWithdrawModalOpen] = useState(false);
  const [selectedSavingsId, setSelectedSavingsId] = useState<string>('');

  // Form states for creating savings account
  const [newName, setNewName] = useState('');
  const [newTarget, setNewTarget] = useState('');
  const [newInitial, setNewInitial] = useState('');
  const [newCategory, setNewCategory] = useState<SavingsAccount['category']>('emergency');
  const [newTargetDate, setNewTargetDate] = useState('');
  const [newInterestRate, setNewInterestRate] = useState('');
  const [newMonthlyGoal, setNewMonthlyGoal] = useState('');
  const [newNotes, setNewNotes] = useState('');
  const [newColor, setNewColor] = useState('#10b981');
  const [createError, setCreateError] = useState('');

  // Form states for deposit/transfer
  const [depositAmount, setDepositAmount] = useState('');
  const [sourceAccountId, setSourceAccountId] = useState(bankAccounts[0]?.id || '');
  const [depositNote, setDepositNote] = useState('');

  // Form states for withdraw
  const [withdrawAmount, setWithdrawAmount] = useState('');
  const [destAccountId, setDestAccountId] = useState(bankAccounts[0]?.id || '');
  const [withdrawNote, setWithdrawNote] = useState('');

  const formatEuro = (val: number) => {
    return new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
    }).format(val);
  };

  const totalSaved = savingsAccounts.reduce((sum, s) => sum + s.currentAmount, 0);
  const totalTarget = savingsAccounts.reduce((sum, s) => sum + s.targetAmount, 0);
  const overallProgress = totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0;

  // Estimated annual net interest (TANB with 28% IRS retention standard in Portugal)
  const estimatedAnnualNetInterest = savingsAccounts.reduce((sum, s) => {
    const rate = (s.annualInterestRate || 0) / 100;
    const gross = s.currentAmount * rate;
    const net = gross * (1 - 0.28); // 28% Portuguese capital gains tax
    return sum + net;
  }, 0);

  const getCategoryIcon = (cat: SavingsAccount['category']) => {
    switch (cat) {
      case 'emergency':
        return Shield;
      case 'vacation':
        return Plane;
      case 'house':
        return Home;
      case 'car':
        return Car;
      case 'retirement':
        return Briefcase;
      case 'tech':
        return Laptop;
      default:
        return PiggyBank;
    }
  };

  const handleCreateSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newName.trim()) {
      setCreateError('Por favor indica um nome para a conta poupança.');
      return;
    }
    const target = parseFloat(newTarget.replace(',', '.'));
    if (isNaN(target) || target <= 0) {
      setCreateError('Por favor indica um objetivo de poupança válido.');
      return;
    }

    const initial = parseFloat(newInitial.replace(',', '.')) || 0;
    const interest = parseFloat(newInterestRate.replace(',', '.')) || 0;
    const monthly = parseFloat(newMonthlyGoal.replace(',', '.')) || undefined;

    onCreateSavings({
      name: newName.trim(),
      targetAmount: target,
      currentAmount: initial,
      currency: 'EUR',
      color: newColor,
      category: newCategory,
      targetDate: newTargetDate || undefined,
      annualInterestRate: interest,
      monthlyContributionGoal: monthly,
      notes: newNotes.trim() || undefined,
    });

    // Reset form
    setNewName('');
    setNewTarget('');
    setNewInitial('');
    setNewNotes('');
    setIsCreateModalOpen(false);
  };

  const handleDepositSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(depositAmount.replace(',', '.'));
    if (isNaN(amt) || amt <= 0) return;
    if (!selectedSavingsId || !sourceAccountId) return;

    onTransfer(sourceAccountId, selectedSavingsId, amt, depositNote || 'Reforço de conta poupança');

    // Trigger celebration confetti
    try {
      confetti({
        particleCount: 50,
        spread: 60,
        origin: { y: 0.7 },
      });
    } catch (e) {
      // safe fallback
    }

    setDepositAmount('');
    setDepositNote('');
    setIsDepositModalOpen(false);
  };

  const handleWithdrawSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const amt = parseFloat(withdrawAmount.replace(',', '.'));
    if (isNaN(amt) || amt <= 0) return;
    if (!selectedSavingsId || !destAccountId) return;

    onWithdraw(selectedSavingsId, destAccountId, amt, withdrawNote || 'Resgate de poupança para conta à ordem');

    setWithdrawAmount('');
    setWithdrawNote('');
    setIsWithdrawModalOpen(false);
  };

  return (
    <div className="space-y-6 pb-12">
      {/* Header and Summary */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold tracking-tight text-white">Contas Poupança & Objetivos</h1>
          <p className="text-xs text-slate-400 mt-0.5">
            Cria cofres temáticos, define metas de poupança e simula rendimentos de juros.
          </p>
        </div>

        <button
          onClick={() => {
            setCreateError('');
            setIsCreateModalOpen(true);
          }}
          className="flex h-9 items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>Nova Conta Poupança</span>
        </button>
      </div>

      {/* Hero Savings KPI Cards */}
      <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
        <div className="rounded-2xl border border-slate-800 bg-gradient-to-br from-slate-900/90 to-emerald-950/20 p-5 shadow-xl">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Total Poupado Acumulado</span>
            <PiggyBank className="h-4 w-4 text-emerald-400" />
          </div>
          <p className="text-3xl font-extrabold text-emerald-400 font-mono tabular-nums">
            {formatEuro(totalSaved)}
          </p>
          <div className="mt-3 flex items-center justify-between text-xs text-slate-400">
            <span>Meta Global: {formatEuro(totalTarget)}</span>
            <span className="font-semibold text-emerald-300 font-mono">{overallProgress}%</span>
          </div>
          <div className="mt-2 w-full bg-slate-800 rounded-full h-2 overflow-hidden">
            <div
              className="bg-emerald-500 h-2 rounded-full transition-all duration-700"
              style={{ width: `${overallProgress}%` }}
            />
          </div>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 shadow-xl">
          <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
            <span>Juros Anuais Estimados (Líquido)</span>
            <TrendingUp className="h-4 w-4 text-cyan-400" />
          </div>
          <p className="text-3xl font-extrabold text-cyan-400 font-mono tabular-nums">
            +{formatEuro(estimatedAnnualNetInterest)}
            <span className="text-xs text-slate-400 font-normal ml-1">/ano</span>
          </p>
          <p className="mt-3 text-xs text-slate-400">
            Simulação calculada com base na TANB e retenção na fonte legal de 28% (Portugal).
          </p>
        </div>

        <div className="rounded-2xl border border-slate-800 bg-slate-900/60 p-5 shadow-xl flex flex-col justify-between">
          <div>
            <div className="flex items-center justify-between text-xs text-slate-400 mb-2">
              <span>Cofres Ativos</span>
              <Target className="h-4 w-4 text-amber-400" />
            </div>
            <p className="text-3xl font-extrabold text-white font-mono tabular-nums">
              {savingsAccounts.length}
            </p>
          </div>
          <button
            onClick={() => {
              if (savingsAccounts.length > 0) {
                setSelectedSavingsId(savingsAccounts[0].id);
                setIsDepositModalOpen(true);
              }
            }}
            className="mt-3 w-full rounded-xl border border-slate-800 bg-slate-800/80 py-2 text-xs font-semibold text-slate-200 hover:bg-slate-700 hover:text-white transition"
          >
            Reforço Rápido de Poupança
          </button>
        </div>
      </div>

      {/* Savings Accounts Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
        {savingsAccounts.length === 0 ? (
          <div className="col-span-full rounded-2xl border border-dashed border-slate-800 bg-slate-900/40 p-8 sm:p-12 text-center space-y-3">
            <div className="flex h-12 w-12 items-center justify-center rounded-2xl bg-emerald-500/10 text-emerald-400 mx-auto">
              <PiggyBank className="h-6 w-6" />
            </div>
            <h3 className="text-base font-semibold text-white">Adiciona o teu primeiro cofre de poupança</h3>
            <p className="text-xs text-slate-400 max-w-sm mx-auto">
              Cria objetivos dedicados (ex: Fundo de Emergência, Férias, Habitação ou Automóvel) com metas e taxas de juro estimadas.
            </p>
            <div className="pt-2">
              <button
                onClick={() => {
                  setCreateError('');
                  setIsCreateModalOpen(true);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition"
              >
                <Plus className="h-4 w-4" />
                <span>Criar Conta Poupança</span>
              </button>
            </div>
          </div>
        ) : (
          savingsAccounts.map((sav) => {
          const Icon = getCategoryIcon(sav.category);
          const percent = Math.min(100, Math.round((sav.currentAmount / sav.targetAmount) * 100));
          const remaining = Math.max(0, sav.targetAmount - sav.currentAmount);

          // Calculate estimated months left if monthly contribution is set
          const monthsLeft =
            sav.monthlyContributionGoal && sav.monthlyContributionGoal > 0 && remaining > 0
              ? Math.ceil(remaining / sav.monthlyContributionGoal)
              : null;

          return (
            <div
              key={sav.id}
              className="rounded-2xl border border-slate-800 bg-slate-900/70 p-5 flex flex-col justify-between hover:border-slate-700 transition shadow-lg group relative overflow-hidden"
            >
              {/* Subtle top indicator bar */}
              <div
                className="absolute top-0 left-0 right-0 h-1"
                style={{ backgroundColor: sav.color || '#10b981' }}
              />

              <div>
                <div className="flex items-center justify-between mb-3">
                  <div className="flex items-center gap-2.5">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl text-white"
                      style={{ backgroundColor: `${sav.color || '#10b981'}25`, color: sav.color || '#10b981' }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    <div>
                      <h3 className="text-sm font-bold text-white truncate max-w-[170px]">{sav.name}</h3>
                      <span className="text-[11px] text-slate-400 capitalize">
                        {sav.category === 'emergency' ? 'Fundo Emergência' : sav.category === 'vacation' ? 'Férias' : sav.category === 'house' ? 'Habitação' : sav.category}
                      </span>
                    </div>
                  </div>

                  <span className="text-sm font-bold font-mono text-emerald-400 bg-emerald-500/10 px-2 py-0.5 rounded-lg border border-emerald-500/20">
                    {percent}%
                  </span>
                </div>

                {/* Amounts display */}
                <div className="my-4 space-y-1">
                  <div className="flex items-baseline justify-between">
                    <span className="text-2xl font-extrabold text-white font-mono tabular-nums">
                      {formatEuro(sav.currentAmount)}
                    </span>
                    <span className="text-xs text-slate-400 font-mono">
                      Meta: {formatEuro(sav.targetAmount)}
                    </span>
                  </div>

                  {/* Progress bar */}
                  <div className="w-full bg-slate-800 rounded-full h-2.5 overflow-hidden">
                    <div
                      className="h-2.5 rounded-full transition-all duration-500"
                      style={{
                        width: `${percent}%`,
                        backgroundColor: sav.color || '#10b981',
                      }}
                    />
                  </div>
                </div>

                {/* Account Details & Targets */}
                <div className="space-y-1.5 text-xs text-slate-400 border-t border-slate-800/80 pt-3">
                  <div className="flex justify-between">
                    <span>Falta poupar:</span>
                    <span className="font-semibold text-slate-300 font-mono">
                      {formatEuro(remaining)}
                    </span>
                  </div>

                  {sav.annualInterestRate && sav.annualInterestRate > 0 && (
                    <div className="flex justify-between">
                      <span>Taxa Remuneração (TANB):</span>
                      <span className="text-emerald-400 font-medium font-mono">
                        {sav.annualInterestRate}%
                      </span>
                    </div>
                  )}

                  {sav.targetDate && (
                    <div className="flex justify-between">
                      <span>Data Alvo:</span>
                      <span className="text-slate-300">
                        {new Intl.DateTimeFormat('pt-PT', { month: 'short', year: 'numeric' }).format(new Date(sav.targetDate))}
                      </span>
                    </div>
                  )}

                  {monthsLeft !== null && (
                    <div className="flex justify-between text-cyan-300">
                      <span>Ritmo previsto:</span>
                      <span>~{monthsLeft} meses restantes</span>
                    </div>
                  )}
                </div>
              </div>

              {/* Action Buttons */}
              <div className="mt-5 pt-3 border-t border-slate-800/80 flex items-center justify-between gap-2">
                <div className="flex items-center gap-1.5">
                  <button
                    onClick={() => {
                      setSelectedSavingsId(sav.id);
                      setIsDepositModalOpen(true);
                    }}
                    className="rounded-lg bg-emerald-500/15 px-3 py-1.5 text-xs font-semibold text-emerald-400 hover:bg-emerald-500/25 transition"
                  >
                    + Reforçar
                  </button>
                  <button
                    onClick={() => {
                      setSelectedSavingsId(sav.id);
                      setIsWithdrawModalOpen(true);
                    }}
                    disabled={sav.currentAmount <= 0}
                    className="rounded-lg bg-slate-800 px-3 py-1.5 text-xs font-medium text-slate-300 hover:bg-slate-700 transition disabled:opacity-40"
                  >
                    Resgatar
                  </button>
                </div>

                <button
                  onClick={() => {
                    if (confirm(`Tens a certeza que desejas eliminar a conta poupança "${sav.name}"?`)) {
                      onDeleteSavings(sav.id);
                    }
                  }}
                  title="Eliminar conta poupança"
                  className="p-1.5 text-slate-500 hover:text-rose-400 rounded-lg hover:bg-rose-500/10 transition"
                >
                  <Trash2 className="h-4 w-4" />
                </button>
              </div>
            </div>
          );
        })
      )}
      </div>

      {/* Modal: Criar Nova Conta Poupança */}
      {isCreateModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 overflow-y-auto">
          <div className="w-full max-w-lg rounded-2xl border border-slate-800 bg-[#0f172a] p-6 shadow-2xl my-8">
            <h2 className="text-lg font-bold text-white mb-1">Criar Nova Conta Poupança</h2>
            <p className="text-xs text-slate-400 mb-4">
              Configura um cofre com meta monetária, taxa de juro e data limite.
            </p>

            {createError && (
              <div className="mb-4 p-3 rounded-xl bg-rose-500/10 border border-rose-500/20 text-xs text-rose-300">
                {createError}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Nome da Conta Poupança *
                </label>
                <input
                  type="text"
                  value={newName}
                  onChange={(e) => setNewName(e.target.value)}
                  placeholder="Ex: Fundo de Emergência, Férias de Verão, Carro Novo..."
                  className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                  autoFocus
                />
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    Meta / Objetivo (€) *
                  </label>
                  <input
                    type="text"
                    value={newTarget}
                    onChange={(e) => setNewTarget(e.target.value)}
                    placeholder="Ex: 5000"
                    className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    Saldo Inicial (€)
                  </label>
                  <input
                    type="text"
                    value={newInitial}
                    onChange={(e) => setNewInitial(e.target.value)}
                    placeholder="0.00"
                    className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    Categoria
                  </label>
                  <select
                    value={newCategory}
                    onChange={(e: any) => setNewCategory(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                  >
                    <option value="emergency">Fundo de Emergência</option>
                    <option value="vacation">Férias & Viagens</option>
                    <option value="house">Habitação / Casa</option>
                    <option value="car">Automóvel / Transporte</option>
                    <option value="retirement">PPR / Reforma</option>
                    <option value="tech">Tecnologia / Equipamento</option>
                    <option value="other">Outro Objetivo</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    Taxa Anual Bruta TANB (%)
                  </label>
                  <input
                    type="text"
                    value={newInterestRate}
                    onChange={(e) => setNewInterestRate(e.target.value)}
                    placeholder="Ex: 2.75"
                    className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    Meta Mensal de Poupança (€)
                  </label>
                  <input
                    type="text"
                    value={newMonthlyGoal}
                    onChange={(e) => setNewMonthlyGoal(e.target.value)}
                    placeholder="Ex: 150"
                    className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-slate-400 mb-1.5">
                    Data Limite Desejada
                  </label>
                  <input
                    type="date"
                    value={newTargetDate}
                    onChange={(e) => setNewTargetDate(e.target.value)}
                    className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              {/* Color picker tag */}
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Cor de Identificação
                </label>
                <div className="flex items-center gap-3">
                  {['#10b981', '#06b6d4', '#3b82f6', '#8b5cf6', '#ec4899', '#f59e0b', '#ef4444'].map(
                    (c) => (
                      <button
                        key={c}
                        type="button"
                        onClick={() => setNewColor(c)}
                        className={`h-7 w-7 rounded-full transition-transform ${
                          newColor === c ? 'scale-125 ring-2 ring-white' : 'opacity-80 hover:opacity-100'
                        }`}
                        style={{ backgroundColor: c }}
                      />
                    )
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Notas / Estratégia
                </label>
                <input
                  type="text"
                  value={newNotes}
                  onChange={(e) => setNewNotes(e.target.value)}
                  placeholder="Ex: Reforçar após receber o subsídio de férias..."
                  className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsCreateModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition"
                >
                  Criar Poupança
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Reforçar / Depositar na Conta Poupança */}
      {isDepositModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0f172a] p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-white mb-1">Reforçar Conta Poupança</h2>
            <p className="text-xs text-slate-400 mb-4">
              Transfere saldo da tua conta à ordem para a conta poupança selecionada.
            </p>

            <form onSubmit={handleDepositSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Conta Poupança de Destino
                </label>
                <select
                  value={selectedSavingsId}
                  onChange={(e) => setSelectedSavingsId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                >
                  {savingsAccounts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (Atual: {formatEuro(s.currentAmount)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Conta à Ordem de Origem
                </label>
                <select
                  value={sourceAccountId}
                  onChange={(e) => setSourceAccountId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                >
                  {bankAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name} (Disp: {formatEuro(a.balance)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Valor a Depositar (€) *
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">
                    €
                  </span>
                  <input
                    type="text"
                    value={depositAmount}
                    onChange={(e) => setDepositAmount(e.target.value)}
                    placeholder="100.00"
                    autoFocus
                    className="w-full h-12 rounded-xl border border-slate-800 bg-slate-950 pl-9 pr-4 text-xl font-bold font-mono text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Nota do Reforço (opcional)
                </label>
                <input
                  type="text"
                  value={depositNote}
                  onChange={(e) => setDepositNote(e.target.value)}
                  placeholder="Ex: Poupança semanal..."
                  className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3.5 text-xs text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsDepositModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-emerald-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-emerald-400 transition"
                >
                  Confirmar Depósito
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* Modal: Resgatar de Poupança para Conta à Ordem */}
      {isWithdrawModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4">
          <div className="w-full max-w-md rounded-2xl border border-slate-800 bg-[#0f172a] p-6 shadow-2xl">
            <h2 className="text-lg font-bold text-white mb-1">Resgatar da Conta Poupança</h2>
            <p className="text-xs text-slate-400 mb-4">
              Transfere saldo do teu cofre de volta para a conta bancária à ordem.
            </p>

            <form onSubmit={handleWithdrawSubmit} className="space-y-4">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Conta Poupança de Origem
                </label>
                <select
                  value={selectedSavingsId}
                  onChange={(e) => setSelectedSavingsId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                >
                  {savingsAccounts.map((s) => (
                    <option key={s.id} value={s.id}>
                      {s.name} (Saldo: {formatEuro(s.currentAmount)})
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Conta Bancária de Destino
                </label>
                <select
                  value={destAccountId}
                  onChange={(e) => setDestAccountId(e.target.value)}
                  className="w-full h-10 rounded-xl border border-slate-800 bg-slate-950 px-3 text-xs text-slate-200 focus:border-emerald-500 focus:outline-none"
                >
                  {bankAccounts.map((a) => (
                    <option key={a.id} value={a.id}>
                      {a.name}
                    </option>
                  ))}
                </select>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1.5">
                  Valor a Resgatar (€) *
                </label>
                <div className="relative">
                  <span className="absolute left-3.5 top-1/2 -translate-y-1/2 text-lg font-bold text-slate-400">
                    €
                  </span>
                  <input
                    type="text"
                    value={withdrawAmount}
                    onChange={(e) => setWithdrawAmount(e.target.value)}
                    placeholder="50.00"
                    autoFocus
                    className="w-full h-12 rounded-xl border border-slate-800 bg-slate-950 pl-9 pr-4 text-xl font-bold font-mono text-white placeholder-slate-600 focus:border-emerald-500 focus:outline-none"
                  />
                </div>
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
                <button
                  type="button"
                  onClick={() => setIsWithdrawModalOpen(false)}
                  className="rounded-xl px-4 py-2 text-xs font-medium text-slate-300 hover:bg-slate-800 transition"
                >
                  Cancelar
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-cyan-500 px-5 py-2 text-xs font-semibold text-slate-950 hover:bg-cyan-400 transition"
                >
                  Confirmar Resgate
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};
