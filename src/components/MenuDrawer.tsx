import React from 'react';
import {
  Clock,
  Download,
  ListPlus,
  Moon,
  Radio,
  Settings,
  Sparkles,
  Sun,
  Users,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export const MenuDrawer: React.FC = () => {
  const {
    isMenuDrawerOpen,
    setIsMenuDrawerOpen,
    view,
    setView,
    theme,
    toggleTheme,
    setIsEchoSyncOpen,
    setIsSettingsModalOpen,
    cachedTrackIds,
  } = usePlayer();

  if (!isMenuDrawerOpen) return null;

  const navigateTo = (target: Parameters<typeof setView>[0]) => {
    setIsMenuDrawerOpen(false);
    setView(target);
  };

  return (
    <div className="fixed inset-0 z-[60] flex">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-sm transition-opacity"
        onClick={() => setIsMenuDrawerOpen(false)}
      />

      {/* Slide-out Side Menu Drawer */}
      <aside className="relative w-80 max-w-xs h-full flex flex-col justify-between p-5 z-10 shadow-2xl border-r bg-white/95 dark:bg-[#0f0518]/95 border-[#B2EBF2] dark:border-white/10 text-[#004D40] dark:text-white backdrop-blur-2xl overflow-y-auto no-scrollbar">
        <div>
          {/* Drawer Header */}
          <div className="flex items-center justify-between pb-4 border-b border-[#B2EBF2] dark:border-white/10">
            <div className="flex items-center gap-2.5">
              <span className="w-2.5 h-2.5 rounded-full bg-[#26c6da] dark:bg-[#d946ef] shadow-[0_0_10px_currentColor]" />
              <div>
                <h2 className="font-black text-sm tracking-[0.18em]">HARMONIX</h2>
                <p className="text-[10px] opacity-65 font-semibold tracking-wider uppercase">
                  {theme === 'dark' ? 'Velvet Neon' : 'Frozen Lagoon'}
                </p>
              </div>
            </div>
            <button
              onClick={() => setIsMenuDrawerOpen(false)}
              className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
              aria-label="Close Menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* 8 Exact Navigation & Tool Items */}
          <nav className="py-4 space-y-1.5">
            <button
              onClick={() => navigateTo('downloads')}
              className={`w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-sm font-semibold transition-all ${
                view === 'downloads'
                  ? 'bg-[#26c6da]/15 dark:bg-[#d946ef]/20 text-[#004D40] dark:text-white border border-[#26c6da]/40 dark:border-[#d946ef]/40'
                  : 'hover:bg-[#E0F7F9] dark:hover:bg-white/10'
              }`}
            >
              <span className="flex items-center gap-3">
                <Download className="w-4 h-4 text-[#26c6da] dark:text-[#22d3ee]" />
                <span>Downloads</span>
              </span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-lg bg-[#E0F7F9] dark:bg-white/10">
                {cachedTrackIds.size}
              </span>
            </button>

            <button
              onClick={() => navigateTo('play-together')}
              className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold transition-all ${
                view === 'play-together'
                  ? 'bg-[#26c6da]/15 dark:bg-[#d946ef]/20 border border-[#26c6da]/40 dark:border-[#d946ef]/40'
                  : 'hover:bg-[#E0F7F9] dark:hover:bg-white/10'
              }`}
            >
              <Users className="w-4 h-4 text-[#26c6da] dark:text-[#d946ef]" />
              <span>Play Together</span>
            </button>

            <button
              onClick={() => navigateTo('history')}
              className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold transition-all ${
                view === 'history'
                  ? 'bg-[#26c6da]/15 dark:bg-[#d946ef]/20 border border-[#26c6da]/40 dark:border-[#d946ef]/40'
                  : 'hover:bg-[#E0F7F9] dark:hover:bg-white/10'
              }`}
            >
              <Clock className="w-4 h-4 text-[#26c6da] dark:text-[#22d3ee]" />
              <span>History</span>
            </button>

            <button
              onClick={() => navigateTo('generator')}
              className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold transition-all ${
                view === 'generator'
                  ? 'bg-[#26c6da]/15 dark:bg-[#d946ef]/20 border border-[#26c6da]/40 dark:border-[#d946ef]/40'
                  : 'hover:bg-[#E0F7F9] dark:hover:bg-white/10'
              }`}
            >
              <ListPlus className="w-4 h-4 text-[#26c6da] dark:text-[#d946ef]" />
              <span>Playlist Generator</span>
            </button>

            <button
              onClick={() => navigateTo('mood-mixer')}
              className={`w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold transition-all ${
                view === 'mood-mixer'
                  ? 'bg-[#26c6da]/15 dark:bg-[#d946ef]/20 border border-[#26c6da]/40 dark:border-[#d946ef]/40'
                  : 'hover:bg-[#E0F7F9] dark:hover:bg-white/10'
              }`}
            >
              <Sparkles className="w-4 h-4 text-[#26c6da] dark:text-[#22d3ee]" />
              <span>Mood Mixer</span>
            </button>

            <button
              onClick={() => {
                setIsMenuDrawerOpen(false);
                setIsEchoSyncOpen(true);
              }}
              className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold hover:bg-[#E0F7F9] dark:hover:bg-white/10 transition-all text-left"
            >
              <Radio className="w-4 h-4 text-[#26c6da] dark:text-[#d946ef]" />
              <span>Shared Device Sync</span>
            </button>

            <button
              onClick={() => {
                setIsMenuDrawerOpen(false);
                setIsSettingsModalOpen(true);
              }}
              className="w-full flex items-center gap-3 px-3.5 py-3 rounded-2xl text-sm font-semibold hover:bg-[#E0F7F9] dark:hover:bg-white/10 transition-all text-left"
            >
              <Settings className="w-4 h-4 text-[#26c6da] dark:text-[#22d3ee]" />
              <span>Settings</span>
            </button>

            <button
              onClick={toggleTheme}
              className="w-full flex items-center justify-between px-3.5 py-3 rounded-2xl text-sm font-semibold hover:bg-[#E0F7F9] dark:hover:bg-white/10 transition-all"
            >
              <span className="flex items-center gap-3">
                {theme === 'dark' ? (
                  <Sun className="w-4 h-4 text-[#E5C16C]" />
                ) : (
                  <Moon className="w-4 h-4 text-[#004D40]" />
                )}
                <span>Switch Theme</span>
              </span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-lg bg-[#E0F7F9] dark:bg-white/10">
                {theme === 'dark' ? 'Dark' : 'Light'}
              </span>
            </button>
          </nav>
        </div>

        <div className="pt-4 border-t border-[#B2EBF2] dark:border-white/10 text-[11px] opacity-65">
          <p className="font-semibold">Harmonix Hi-Fi Stereo</p>
          <p className="mt-0.5 font-mono">Ather-X Pro Audio Architecture</p>
        </div>
      </aside>
    </div>
  );
};
