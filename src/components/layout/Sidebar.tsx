import React from 'react';
import { LayoutDashboard, ArrowLeftRight, PiggyBank, Landmark, PieChart, Upload, Moon, Sun, TrendingUp } from 'lucide-react';
import { BankSymbol } from '../common/BankSymbol';

interface SidebarProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  netWorth: number;
  checkingTotal: number;
  savingsTotal: number;
  investmentsTotal: number;
  accountsCount: number;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeTab,
  onTabChange,
  netWorth,
  checkingTotal,
  savingsTotal,
  investmentsTotal,
  accountsCount,
  theme,
  onToggleTheme,
}) => {
  const navItems = [
    { id: 'overview', label: 'Visão Geral', icon: LayoutDashboard },
    { id: 'transactions', label: 'Movimentos', icon: ArrowLeftRight },
    { id: 'savings', label: 'Poupanças', icon: PiggyBank },
    { id: 'investments', label: 'Investimentos', icon: TrendingUp },
    { id: 'banks', label: 'Bancos & Dados', icon: Landmark },
    { id: 'analytics', label: 'Estatísticas', icon: PieChart },
  ];

  const formatEuro = (val: number) =>
    new Intl.NumberFormat('pt-PT', {
      style: 'currency',
      currency: 'EUR',
      minimumFractionDigits: 2,
    }).format(val);

  return (
    <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 border-r border-[#E4E0D8] dark:border-white/[0.08] bg-[#FAF9F6] dark:bg-[#131514] z-30">
      {/* Brand Lockup */}
      <div className="h-16 px-6 flex items-center justify-between border-b border-[#E4E0D8] dark:border-white/[0.08]">
        <button
          onClick={() => onTabChange('overview')}
          className="flex items-center gap-2.5 text-[#141513] dark:text-[#F2EFE9] whitespace-nowrap shrink-0 group focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C6B4D]/40 dark:focus-visible:ring-[#34D399]/50 rounded"
        >
          <BankSymbol bankId="kofre" size={32} className="transition-transform duration-200 group-hover:scale-105" />
          <span className="font-display text-xl font-semibold tracking-tight text-[#141513] dark:text-[#F2EFE9]">
            Kofre
          </span>
        </button>
      </div>

      {/* Navigation Rail */}
      <nav className="flex-1 px-3 py-6 space-y-1">
        {navItems.map((item) => {
          const Icon = item.icon;
          const isActive = activeTab === item.id;
          return (
            <button
              key={item.id}
              onClick={() => onTabChange(item.id)}
              className={`w-full flex items-center gap-3 px-3.5 py-2.5 rounded-xl text-sm transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C6B4D]/40 dark:focus-visible:ring-[#34D399]/50 ${
                isActive
                  ? 'bg-[#141513] text-[#F5F3EE] dark:bg-[#F2EFE9] dark:text-[#111312] font-semibold'
                  : 'text-[#5A5750] dark:text-[#9A968C] hover:bg-[#EFECE4] dark:hover:bg-white/[0.05] hover:text-[#141513] dark:hover:text-[#F2EFE9] font-medium'
              }`}
            >
              <Icon
                className={`h-4 w-4 shrink-0 ${
                  isActive
                    ? 'text-[#34D399] dark:text-[#0C6B4D]'
                    : 'text-[#7A766D] dark:text-[#7D7970]'
                }`}
                strokeWidth={isActive ? 2.1 : 1.75}
              />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      {/* Live Patrimony Quick Readout + Theme Switch */}
      <div className="p-4 border-t border-[#E4E0D8] dark:border-white/[0.08] space-y-2.5">
        <div className="rounded-xl bg-[#F0EDE5] dark:bg-[#191C1A] border border-[#E4E0D8] dark:border-white/[0.08] p-4 space-y-2.5">
          <div className="flex items-center justify-between text-xs text-[#6B6860] dark:text-[#9A968C]">
            <span>Património total</span>
            <span className="font-mono text-[11px]">{accountsCount} {accountsCount === 1 ? 'conta' : 'contas'}</span>
          </div>
          <p className="font-display text-xl font-semibold text-[#141513] dark:text-[#F2EFE9] tabular-nums">
            {formatEuro(netWorth)}
          </p>
          <div className="pt-2 border-t border-[#E0DCD2] dark:border-white/[0.08] space-y-1 text-xs">
            <div className="flex items-center justify-between text-[#6B6860] dark:text-[#9A968C]">
              <span>À ordem</span>
              <span className="font-mono text-[#141513] dark:text-[#F2EFE9] tabular-nums">{formatEuro(checkingTotal)}</span>
            </div>
            <div className="flex items-center justify-between text-[#6B6860] dark:text-[#9A968C]">
              <span>Poupanças</span>
              <span className="font-mono text-[#0C6B4D] dark:text-[#34D399] font-medium tabular-nums">{formatEuro(savingsTotal)}</span>
            </div>
            <div className="flex items-center justify-between text-[#6B6860] dark:text-[#9A968C]">
              <span>Investimentos</span>
              <span className="font-mono text-[#D4AF63] font-medium tabular-nums">{formatEuro(investmentsTotal)}</span>
            </div>
          </div>
        </div>

        <button
          onClick={() => onTabChange('banks')}
          className="w-full h-9 flex items-center justify-center gap-2 rounded-xl border border-[#DCD7CD] dark:border-white/[0.1] bg-white dark:bg-[#1A1D1B] px-3 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#FAF9F6] dark:hover:bg-[#222623] transition whitespace-nowrap shrink-0"
        >
          <Upload className="h-3.5 w-3.5 text-[#0C6B4D] dark:text-[#34D399]" />
          <span>Importar extrato CSV</span>
        </button>

        <button
          onClick={onToggleTheme}
          className="w-full h-9 flex items-center justify-between rounded-xl border border-[#DCD7CD] dark:border-white/[0.1] bg-white dark:bg-[#1A1D1B] px-3.5 text-xs font-medium text-[#3E3C37] dark:text-[#D5D1C8] hover:bg-[#FAF9F6] dark:hover:bg-[#222623] transition whitespace-nowrap shrink-0"
        >
          <span className="flex items-center gap-2">
            {theme === 'dark' ? (
              <Sun className="h-3.5 w-3.5 text-[#D4AF63]" />
            ) : (
              <Moon className="h-3.5 w-3.5 text-[#5A5750]" />
            )}
            <span>{theme === 'dark' ? 'Modo claro' : 'Modo escuro'}</span>
          </span>
          <span className="text-[11px] font-mono text-[#8B877E] dark:text-[#7D7970]">
            {theme === 'dark' ? 'Escuro' : 'Claro'}
          </span>
        </button>
      </div>
    </aside>
  );
};
