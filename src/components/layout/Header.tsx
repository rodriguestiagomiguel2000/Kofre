import React from 'react';
import { Plus, Moon, Sun, RefreshCw } from 'lucide-react';
import { BankSymbol } from '../common/BankSymbol';

interface HeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  onOpenNewTransaction: () => void;
  onSyncBanks?: () => void;
  isSyncing?: boolean;
  theme: 'light' | 'dark';
  onToggleTheme: () => void;
}

const TAB_LABELS: Record<string, string> = {
  overview: 'Visão Geral',
  transactions: 'Movimentos',
  savings: 'Cofres de Poupança',
  investments: 'Investimentos',
  banks: 'Bancos & Dados',
  analytics: 'Estatísticas',
};

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  onOpenNewTransaction,
  onSyncBanks,
  isSyncing = false,
  theme,
  onToggleTheme,
}) => {
  const monthLabel = new Intl.DateTimeFormat('pt-PT', {
    month: 'long',
    year: 'numeric',
  }).format(new Date());

  return (
    <header className="sticky top-0 z-20 border-b border-[#E4E0D8] dark:border-white/[0.08] bg-[#F5F3EE]/90 dark:bg-[#0D0F0E]/90 backdrop-blur-md pt-safe">
      <div className="mx-auto flex h-16 max-w-[1400px] items-center justify-between gap-6 px-4 sm:px-6 lg:px-10">
        {/* Zone 1: Mobile Brand / Desktop Contextual Breadcrumb */}
        <div className="flex items-center gap-3 min-w-0">
          <button
            onClick={() => onTabChange('overview')}
            className="flex lg:hidden items-center gap-2 text-[#141513] dark:text-[#F2EFE9] whitespace-nowrap shrink-0"
          >
            <BankSymbol bankId="kofre" size={28} />
            <span className="font-display text-lg font-semibold tracking-tight">Kofre</span>
          </button>

          <div className="hidden lg:flex items-center gap-2 text-sm">
            <span className="text-[#7A766D] dark:text-[#8B877E]">Kofre</span>
            <span aria-hidden="true" className="text-[#C8C2B6] dark:text-white/25">/</span>
            <span className="font-medium text-[#141513] dark:text-[#F2EFE9]">{TAB_LABELS[activeTab] || 'Visão Geral'}</span>
          </div>
        </div>

        {/* Zone 2: Live Calendar Context */}
        <div className="hidden sm:block text-xs text-[#6B6860] dark:text-[#9A968C] capitalize whitespace-nowrap shrink-0">
          {monthLabel}
        </div>

        {/* Zone 3: Sync, Mobile Theme Switch & Primary Action */}
        <div className="flex items-center gap-2 shrink-0">
          {onSyncBanks && (
            <button
              onClick={onSyncBanks}
              disabled={isSyncing}
              title="Sincronizar com contas bancárias"
              className="flex h-9 items-center gap-1.5 rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] px-3 text-xs font-semibold text-[#141513] dark:text-[#F2EFE9] hover:bg-[#FAF9F6] dark:hover:bg-[#1E211F] transition disabled:opacity-50 whitespace-nowrap shrink-0"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${
                  isSyncing ? 'animate-spin text-[#0C6B4D] dark:text-[#34D399]' : 'text-[#5A5750] dark:text-[#9A968C]'
                }`}
              />
              <span className="hidden sm:inline">Sincronizar</span>
            </button>
          )}

          <button
            onClick={onToggleTheme}
            aria-label={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
            title={theme === 'dark' ? 'Ativar modo claro' : 'Ativar modo escuro'}
            className="flex lg:hidden h-9 w-9 items-center justify-center rounded-xl border border-[#DCD7CD] dark:border-white/[0.12] bg-white dark:bg-[#151817] text-[#141513] dark:text-[#F2EFE9] hover:bg-[#FAF9F6] dark:hover:bg-[#1E211F] transition shrink-0"
          >
            {theme === 'dark' ? (
              <Sun className="h-4 w-4 text-[#D4AF63]" />
            ) : (
              <Moon className="h-4 w-4 text-[#5A5750]" />
            )}
          </button>

          <button
            onClick={onOpenNewTransaction}
            className="flex h-9 items-center gap-1.5 rounded-xl bg-[#141513] dark:bg-[#F2EFE9] px-4 text-xs font-semibold text-[#F5F3EE] dark:text-[#111312] hover:bg-[#272926] dark:hover:bg-white active:scale-[0.98] transition whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#0C6B4D]/50 dark:focus-visible:ring-[#34D399]/60"
          >
            <Plus className="h-3.5 w-3.5 text-[#34D399] dark:text-[#0C6B4D]" strokeWidth={2.5} />
            <span>Novo Movimento</span>
          </button>
        </div>
      </div>
    </header>
  );
};
