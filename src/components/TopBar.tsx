import React, { useEffect, useState } from 'react';
import { Menu, QrCode, Settings } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { partySyncService } from '../services/partySyncService';

export const TopBar: React.FC = () => {
  const {
    setIsMenuDrawerOpen,
    setIsPartySyncOpen,
    setIsSettingsModalOpen,
    setView,
  } = usePlayer();

  const [partyInRoom, setPartyInRoom] = useState(false);

  useEffect(() => {
    return partySyncService.subscribe((snap) => {
      setPartyInRoom(snap.inRoom);
    });
  }, []);

  return (
    <header className="sticky top-0 z-30 h-16 bg-white/60 dark:bg-[#0f0518]/40 backdrop-blur-2xl border-b border-[#B2EBF2] dark:border-white/10 px-4 flex items-center justify-between transition-colors">
      {/* Left: Hamburger Drawer Trigger */}
      <button
        onClick={() => setIsMenuDrawerOpen(true)}
        className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#004D40] dark:text-white/85 hover:bg-black/5 dark:hover:bg-white/10 transition-colors active:scale-95"
        aria-label="Open Navigation Menu"
      >
        <Menu className="w-5 h-5" />
      </button>

      {/* Center: HARMONIX Wordmark & Hi-Fi Stereo Subtitle */}
      <button
        onClick={() => setView('home')}
        className="flex flex-col items-center justify-center leading-none focus:outline-none group"
      >
        <span className="text-lg font-black tracking-[0.22em] bg-gradient-to-r from-[#004D40] via-[#26c6da] to-[#00796B] dark:from-[#d946ef] dark:via-white dark:to-[#22d3ee] bg-clip-text text-transparent">
          HARMONIX
        </span>
        <span className="text-[10px] font-semibold tracking-widest uppercase text-[#004D40]/65 dark:text-[#22d3ee]/80 mt-0.5">
          Hi-Fi Stereo
        </span>
      </button>

      {/* Right: Party Sync QR Button + Settings Button */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => setIsPartySyncOpen(true)}
          className={`relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl transition-colors active:scale-95 ${
            partyInRoom
              ? 'bg-[#26c6da]/20 dark:bg-[#d946ef]/20 text-[#00796B] dark:text-[#22d3ee]'
              : 'text-[#004D40] dark:text-white/85 hover:bg-black/5 dark:hover:bg-white/10'
          }`}
          aria-label="Open Party Sync Multi-Phone Loudspeaker"
          title="Party Sync (Multi-Phone Loudspeaker)"
        >
          <QrCode className="w-5 h-5" />
          {partyInRoom && (
            <span className="absolute top-2 right-2 w-2 h-2 rounded-full bg-emerald-400 shadow-[0_0_8px_#34d399] animate-pulse" />
          )}
        </button>

        <button
          onClick={() => setIsSettingsModalOpen(true)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl text-[#004D40] dark:text-white/85 hover:bg-black/5 dark:hover:bg-white/10 transition-colors active:scale-95"
          aria-label="Settings"
          title="Audio & Offline Settings"
        >
          <Settings className="w-5 h-5" />
        </button>
      </div>
    </header>
  );
};
