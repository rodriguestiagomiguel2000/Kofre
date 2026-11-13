import React, { useState } from 'react';
import { Plus, Download, RefreshCw, Smartphone } from 'lucide-react';
import { usePWAInstall } from '../../hooks/usePWAInstall';

interface HeaderProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
  onOpenNewTransaction: () => void;
  onSyncBanks: () => void;
  isSyncing: boolean;
}

export const Header: React.FC<HeaderProps> = ({
  activeTab,
  onTabChange,
  onOpenNewTransaction,
  onSyncBanks,
  isSyncing,
}) => {
  const { isInstallable, isInstalled, isIOS, install } = usePWAInstall();
  const [showIOSModal, setShowIOSModal] = useState(false);

  const navItems = [
    { id: 'overview', label: 'Visão Geral' },
    { id: 'transactions', label: 'Movimentos' },
    { id: 'savings', label: 'Poupanças' },
    { id: 'banks', label: 'Bancos & Open Banking' },
    { id: 'analytics', label: 'Estatísticas' },
  ];

  return (
    <>
      <header className="sticky top-0 z-30 border-b border-slate-800/80 bg-slate-950/90 backdrop-blur-md pt-safe">
        <div className="mx-auto flex h-16 max-w-7xl items-center justify-between gap-8 px-4 sm:px-6 lg:px-8">
          {/* Zone 1: Brand Wordmark */}
          <button
            onClick={() => onTabChange('overview')}
            className="flex items-center gap-2.5 text-left text-white whitespace-nowrap shrink-0 group focus:outline-none"
          >
            <svg viewBox="0 0 512 512" className="h-8 w-8 shrink-0" aria-hidden="true">
              <rect width="512" height="512" rx="112" fill="#1F4FD8" />
              <g fill="#fff">
                <path d="M256 104 108 188v28h296v-28z" />
                <rect x="132" y="244" width="48" height="136" rx="6" />
                <rect x="232" y="244" width="48" height="136" rx="6" />
                <rect x="332" y="244" width="48" height="136" rx="6" />
                <rect x="104" y="396" width="304" height="32" rx="8" />
              </g>
              <circle cx="256" cy="162" r="18" fill="#F0B63A" />
            </svg>
            <span className="text-lg font-bold tracking-tight text-white">Kofre</span>
          </button>

          {/* Zone 2: 4-5 Navigation Links (Desktop) */}
          <nav className="hidden lg:flex items-center gap-8 text-sm font-medium text-slate-400">
            {navItems.map((item) => (
              <button
                key={item.id}
                onClick={() => onTabChange(item.id)}
                className={`whitespace-nowrap shrink-0 transition-colors py-1 ${
                  activeTab === item.id
                    ? 'text-emerald-400 font-semibold border-b-2 border-emerald-400'
                    : 'hover:text-slate-200'
                }`}
              >
                {item.label}
              </button>
            ))}
          </nav>

          {/* Zone 3: 1 Primary Action + PWA / Sync shortcuts */}
          <div className="flex items-center gap-2.5 shrink-0">
            {/* Quick Bank Sync button */}
            <button
              onClick={onSyncBanks}
              disabled={isSyncing}
              title="Sincronizar com contas bancárias"
              className="flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-slate-900/80 px-2.5 text-xs font-medium text-slate-300 hover:bg-slate-800 hover:text-white transition disabled:opacity-50"
            >
              <RefreshCw className={`h-3.5 w-3.5 ${isSyncing ? 'animate-spin text-emerald-400' : ''}`} />
              <span className="hidden sm:inline">Sincronizar</span>
            </button>

            {/* PWA Install Button for Chrome/Desktop */}
            {!isInstalled && isInstallable && (
              <button
                onClick={install}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 text-xs font-medium text-emerald-400 hover:bg-emerald-500/20 transition"
              >
                <Download className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Instalar App</span>
              </button>
            )}

            {/* PWA Install Button for iOS */}
            {!isInstalled && isIOS && (
              <button
                onClick={() => setShowIOSModal(true)}
                className="flex h-9 items-center gap-1.5 rounded-lg border border-emerald-500/30 bg-emerald-500/10 px-2.5 text-xs font-medium text-emerald-400 hover:bg-emerald-500/20 transition"
              >
                <Smartphone className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Instalar no iPhone</span>
              </button>
            )}

            {/* Primary Action Button */}
            <button
              onClick={onOpenNewTransaction}
              className="flex h-9 items-center gap-1.5 rounded-lg bg-emerald-500 px-3.5 text-xs font-semibold text-slate-950 shadow-sm shadow-emerald-500/25 hover:bg-emerald-400 active:scale-[0.98] transition whitespace-nowrap shrink-0"
            >
              <Plus className="h-4 w-4" />
              <span>Novo Movimento</span>
            </button>
          </div>
        </div>
      </header>

      {/* iOS Safari Installation Guide Modal */}
      {showIOSModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 backdrop-blur-sm p-4">
          <div className="w-full max-w-sm rounded-2xl border border-slate-800 bg-slate-900 p-6 shadow-2xl">
            <div className="flex items-center gap-3 mb-4">
              <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-emerald-500/20 text-emerald-400">
                <Smartphone className="h-6 w-6" />
              </div>
              <div>
                <h3 className="text-base font-semibold text-white">Instalar no iPhone / iPad</h3>
                <p className="text-xs text-slate-400">Aplicação PWA 100% nativa</p>
              </div>
            </div>

            <div className="space-y-3.5 text-sm text-slate-300">
              <div className="flex items-start gap-3 rounded-lg bg-slate-900/80 p-3 border border-slate-800">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-[11px] font-bold text-slate-950">
                  1
                </span>
                <p className="text-xs leading-relaxed">
                  No Safari do iPhone, toca no botão <strong>Partilhar</strong>{' '}
                  <span className="inline-block px-1 bg-slate-800 rounded text-slate-200">⎋ ou [↑]</span> na barra inferior.
                </p>
              </div>

              <div className="flex items-start gap-3 rounded-lg bg-slate-900/80 p-3 border border-slate-800">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-[11px] font-bold text-slate-950">
                  2
                </span>
                <p className="text-xs leading-relaxed">
                  Desliza para baixo no menu e seleciona{' '}
                  <strong className="text-emerald-400">"Ecrã principal"</strong> (Add to Home Screen).
                </p>
              </div>

              <div className="flex items-start gap-3 rounded-lg bg-slate-900/80 p-3 border border-slate-800">
                <span className="flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-emerald-500 text-[11px] font-bold text-slate-950">
                  3
                </span>
                <p className="text-xs leading-relaxed">
                  Toca em <strong>"Adicionar"</strong> no canto superior direito para aceder instantaneamente sem barra de endereço.
                </p>
              </div>
            </div>

            <button
              onClick={() => setShowIOSModal(false)}
              className="mt-5 w-full rounded-xl bg-slate-800 py-2.5 text-xs font-medium text-slate-200 hover:bg-slate-700 transition"
            >
              Entendido
            </button>
          </div>
        </div>
      )}
    </>
  );
};
