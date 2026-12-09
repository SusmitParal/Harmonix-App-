import React from 'react';
import { AudioLines, Menu, QrCode, Settings } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export const TopBar: React.FC = () => {
  const {
    setIsMenuDrawerOpen,
    setIsQrModalOpen,
    setIsSettingsModalOpen,
    setActiveTab,
    audioQuality,
    setIsFullScreenPlayerOpen,
  } = usePlayer();

  const badgeLabel =
    audioQuality === '160k'
      ? 'HIGH 160K'
      : audioQuality === 'lossless'
      ? 'MASTER HI-FI'
      : 'HI-FI 320K';

  return (
    <header className="sticky top-0 z-30 h-14 bg-[#0d0f15]/90 backdrop-blur-md border-b border-white/5 px-4 flex items-center justify-between transition-colors">
      {/* Left: Hamburger Drawer Trigger */}
      <div className="flex items-center">
        <button
          onClick={() => setIsMenuDrawerOpen(true)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-300 hover:text-white transition-colors active:scale-95"
          aria-label="Open Menu Drawer"
        >
          <Menu className="w-5 h-5" />
        </button>
      </div>

      {/* Center: Brand Wordmark with HI-FI 320K Badge */}
      <div className="flex items-center gap-2">
        <button
          onClick={() => setActiveTab('home')}
          className="text-lg font-bold tracking-tight text-white flex items-center gap-1.5 focus:outline-none"
        >
          <span className="bg-gradient-to-r from-violet-400 via-purple-300 to-indigo-300 bg-clip-text text-transparent font-extrabold">
            Harmonix
          </span>
        </button>

        {/* Hi-Fi Audio Quality Badge */}
        <button
          onClick={() => setIsFullScreenPlayerOpen(true)}
          className="px-2 py-0.5 text-[10px] font-semibold tracking-wider text-violet-300 bg-violet-950/80 border border-violet-500/30 rounded-full flex items-center gap-1 hover:border-violet-400 transition-all active:scale-95 shadow-sm shadow-violet-900/40"
          title="Studio Audio Engine Active - Tap to Open Equalizer & Quality"
        >
          <AudioLines className="w-2.5 h-2.5 text-violet-400" />
          <span>{badgeLabel}</span>
        </button>
      </div>

      {/* Right: Actions (QR Code, Settings, G Profile Badge) */}
      <div className="flex items-center gap-1">
        <button
          onClick={() => setIsQrModalOpen(true)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-300 hover:text-white transition-colors active:scale-95"
          aria-label="Share Track QR Code"
          title="Share via QR Code"
        >
          <QrCode className="w-4 h-4" />
        </button>

        <button
          onClick={() => setIsSettingsModalOpen(true)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-300 hover:text-white transition-colors active:scale-95"
          aria-label="Settings"
          title="Audio Engine & Service Settings"
        >
          <Settings className="w-4 h-4" />
        </button>

        {/* Circular "G" Profile Badge */}
        <button
          onClick={() => setActiveTab('profile')}
          className="ml-1 w-8 h-8 rounded-full bg-gradient-to-br from-violet-600 to-indigo-700 text-white font-bold text-xs flex items-center justify-center shadow-md shadow-violet-900/30 border border-violet-400/40 hover:ring-2 hover:ring-violet-400/50 transition-all active:scale-95"
          aria-label="User Profile"
          title="Harmonix Member Profile"
        >
          G
        </button>
      </div>
    </header>
  );
};
