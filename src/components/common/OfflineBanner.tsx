import React from 'react';
import { WifiOff } from 'lucide-react';
import { useOnlineStatus } from '../../hooks/useOnlineStatus';

export const OfflineBanner: React.FC = () => {
  const isOnline = useOnlineStatus();

  if (isOnline) return null;

  return (
    <div className="fixed bottom-20 lg:bottom-6 left-4 right-4 lg:left-auto lg:right-6 z-50 flex items-center gap-2.5 rounded-xl border border-amber-700/25 bg-[#141513] px-4 py-2.5 text-xs font-medium text-[#F5F3EE] shadow-lg">
      <WifiOff className="h-4 w-4 text-amber-400 shrink-0" />
      <span>Modo offline ativo — alterações guardadas localmente.</span>
    </div>
  );
};
