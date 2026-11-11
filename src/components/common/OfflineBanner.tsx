import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-6 left-4 right-4 lg:left-auto lg:right-6 z-50 flex items-center justify-between gap-3 rounded-xl border border-amber-500/30 bg-amber-950/90 px-4 py-2.5 text-xs font-medium text-amber-200 shadow-xl backdrop-blur-md">
      <div className="flex items-center gap-2.5">
        <WifiOff className="h-4 w-4 text-amber-400 shrink-0" />
        <span>Modo Offline — PWA ativo. Todos os movimentos e saldos são guardados localmente.</span>
      </div>
      <span className="shrink-0 rounded bg-amber-500/20 px-1.5 py-0.5 text-[10px] text-amber-300">
        Local
      </span>
    </div>
  );
};
