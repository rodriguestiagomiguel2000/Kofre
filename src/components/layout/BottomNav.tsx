import React from 'react';
import { LayoutDashboard, ArrowLeftRight, PiggyBank, TrendingUp, Landmark, PieChart } from 'lucide-react';

interface BottomNavProps {
  activeTab: string;
  onTabChange: (tab: string) => void;
}

export const BottomNav: React.FC<BottomNavProps> = ({ activeTab, onTabChange }) => {
  const tabs = [
    { id: 'overview', label: 'Início', icon: LayoutDashboard },
    { id: 'transactions', label: 'Movimentos', icon: ArrowLeftRight },
    { id: 'savings', label: 'Poupanças', icon: PiggyBank },
    { id: 'investments', label: 'Investir', icon: TrendingUp },
    { id: 'banks', label: 'Bancos', icon: Landmark },
    { id: 'analytics', label: 'Análise', icon: PieChart },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-40 lg:hidden border-t border-[#E4E0D8] dark:border-white/[0.08] bg-[#FAF9F6]/95 dark:bg-[#131514]/95 backdrop-blur-md pb-safe">
      <div className="grid grid-cols-6 h-14 items-center px-1">
        {tabs.map((tab) => {
          const Icon = tab.icon;
          const isActive = activeTab === tab.id;
          return (
            <button
              key={tab.id}
              onClick={() => onTabChange(tab.id)}
              className={`relative flex flex-col items-center justify-center min-h-[44px] py-1 transition-colors focus-visible:outline-none ${
                isActive
                  ? 'text-[#141513] dark:text-[#F2EFE9] font-semibold'
                  : 'text-[#8B877E] dark:text-[#7D7970] hover:text-[#141513] dark:hover:text-[#F2EFE9]'
              }`}
            >
              {isActive && (
                <span className="absolute top-0 left-2.5 right-2.5 h-[2px] bg-[#0C6B4D] dark:bg-[#34D399]" />
              )}
              <Icon
                className={`h-4 w-4 ${isActive ? 'text-[#0C6B4D] dark:text-[#34D399]' : ''}`}
                strokeWidth={isActive ? 2.2 : 1.75}
              />
              <span className="text-[10px] tracking-tight mt-1 truncate max-w-[56px]">
                {tab.label}
              </span>
            </button>
          );
        })}
      </div>
    </nav>
  );
};
