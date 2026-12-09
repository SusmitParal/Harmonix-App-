import React from 'react';
import { Home, Library, Search, User } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export const BottomNav: React.FC = () => {
  const { activeTab, setActiveTab } = usePlayer();

  const navItems = [
    { id: 'home' as const, label: 'HOME', icon: Home },
    { id: 'search' as const, label: 'SEARCH', icon: Search },
    { id: 'library' as const, label: 'LIBRARY', icon: Library },
    { id: 'profile' as const, label: 'PROFILE', icon: User },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 h-16 bg-[#0a0c12]/95 backdrop-blur-lg border-t border-white/5 flex items-center justify-around px-2 max-w-lg mx-auto md:max-w-none">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = activeTab === item.id;

        return (
          <button
            key={item.id}
            onClick={() => setActiveTab(item.id)}
            className={`min-h-[44px] flex-1 flex flex-col items-center justify-center transition-all relative py-1 ${
              isActive
                ? 'text-violet-400 font-semibold'
                : 'text-slate-400 hover:text-slate-200'
            }`}
            aria-label={item.label}
          >
            {/* Active subtle pill highlight indicator */}
            {isActive && (
              <span className="absolute top-0 w-8 h-0.5 bg-gradient-to-r from-violet-500 to-indigo-500 rounded-full shadow-[0_0_8px_rgba(168,85,247,0.8)]" />
            )}

            <Icon className={`w-5 h-5 transition-transform ${isActive ? 'scale-110 stroke-[2.2]' : 'stroke-[1.8]'}`} />
            <span className="text-[10px] tracking-wider mt-1 select-none">
              {item.label}
            </span>
          </button>
        );
      })}
    </nav>
  );
};
