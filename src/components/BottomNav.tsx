import React from 'react';
import { Home, Library, Search, Settings } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export const BottomNav: React.FC = () => {
  const { view, setView } = usePlayer();

  // Hidden when actively inside Play Together room view
  if (view === 'play-together') return null;

  const navItems = [
    { id: 'home' as const, label: 'Home', icon: Home },
    { id: 'search' as const, label: 'Search', icon: Search },
    { id: 'library' as const, label: 'Library', icon: Library },
    { id: 'settings' as const, label: 'Settings', icon: Settings },
  ];

  return (
    <nav className="fixed bottom-0 left-0 right-0 z-30 h-16 bg-white/95 dark:bg-[#0f0518]/95 backdrop-blur-2xl border-t border-[#B2EBF2] dark:border-white/10 flex items-center justify-around px-2">
      {navItems.map((item) => {
        const Icon = item.icon;
        const isActive = view === item.id;

        return (
          <button
            key={item.id}
            onClick={() => setView(item.id)}
            className={`min-h-[44px] flex-1 flex flex-col items-center justify-center transition-all relative py-1 ${
              isActive
                ? 'text-[#26c6da] dark:text-[#d946ef] font-bold'
                : 'text-[#004D40]/60 dark:text-white/55 hover:text-[#004D40] dark:hover:text-white'
            }`}
            aria-label={item.label}
          >
            {isActive && (
              <span className="absolute top-0 w-9 h-0.5 rounded-full bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] shadow-[0_0_10px_rgba(38,198,218,0.75)] dark:shadow-[0_0_10px_rgba(217,70,239,0.85)]" />
            )}
            <Icon className={`w-5 h-5 transition-transform ${isActive ? 'scale-110 stroke-[2.3]' : 'stroke-[1.8]'}`} />
            <span className="text-[10px] tracking-wider mt-1 select-none uppercase">{item.label}</span>
          </button>
        );
      })}
    </nav>
  );
};
