/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
import { BottomNav } from './components/BottomNav';
import { DownloadsTab } from './components/DownloadsTab';
import { EchoSyncModal } from './components/EchoSyncModal';
import { FullScreenPlayer } from './components/FullScreenPlayer';
import { HistoryTab } from './components/HistoryTab';
import { HomeTab } from './components/HomeTab';
import { LibraryTab } from './components/LibraryTab';
import { MenuDrawer } from './components/MenuDrawer';
import { MiniPlayer } from './components/MiniPlayer';
import { MoodMixer } from './components/MoodMixer';
import { PartySyncModal } from './components/PartySyncModal';
import { PlaylistGenerator } from './components/PlaylistGenerator';
import { PlayTogetherTab } from './components/PlayTogetherTab';
import { ProfileTab } from './components/ProfileTab';
import { QRScannerModal } from './components/QRScannerModal';
import { QrShareModal } from './components/QrShareModal';
import { QueueDrawer } from './components/QueueDrawer';
import { SearchTab } from './components/SearchTab';
import { SettingsModal } from './components/SettingsModal';
import { SplashScreen } from './components/SplashScreen';
import { TopBar } from './components/TopBar';
import { PlayerProvider, usePlayer } from './context/PlayerContext';

function shouldBypassSplash(): boolean {
  try {
    const search = window.location.search || '';
    const hash = window.location.hash || '';
    return search.includes('room=') || search.includes('party=') || search.includes('track=') || hash.includes('track=');
  } catch {
    return false;
  }
}

const AppContent: React.FC = () => {
  const { view, toastMessage } = usePlayer();
  const [showSplash, setShowSplash] = useState(() => !shouldBypassSplash());

  return (
    <div className="min-h-screen bg-[#E0F7F9] text-[#004D40] dark:bg-[#0f0518] dark:text-white flex flex-col font-sans selection:bg-[#26c6da] dark:selection:bg-[#d946ef] selection:text-white relative overflow-x-hidden transition-colors duration-300">
      {/* Velvet Neon (Dark) Ambient Pulsing Orbs & Vignette */}
      <div className="hidden dark:block pointer-events-none fixed inset-0 z-0 overflow-hidden">
        <div className="absolute -top-32 -right-32 w-[28rem] h-[28rem] rounded-full bg-[#d946ef]/10 blur-[120px] animate-pulse" />
        <div className="absolute -bottom-32 -left-32 w-[28rem] h-[28rem] rounded-full bg-[#22d3ee]/10 blur-[120px] animate-pulse" />
        <div
          className="absolute inset-0"
          style={{
            background: 'radial-gradient(circle at 50% 50%, rgba(21,6,32,0) 0%, #0f0518 100%)',
          }}
        />
      </div>

      {/* Splash Screen Overlay (bypassed when opening shared links) */}
      {showSplash && <SplashScreen onFinish={() => setShowSplash(false)} />}

      {/* Fixed Top Application Header */}
      {view !== 'play-together' && <TopBar />}

      {/* Active View Viewport */}
      <main className="relative z-10 flex-1 w-full max-w-5xl mx-auto">
        {view === 'home' && <HomeTab />}
        {view === 'search' && <SearchTab />}
        {view === 'library' && <LibraryTab />}
        {view === 'settings' && <ProfileTab />}
        {view === 'downloads' && <DownloadsTab />}
        {view === 'play-together' && <PlayTogetherTab />}
        {view === 'history' && <HistoryTab />}
        {view === 'generator' && <PlaylistGenerator />}
        {view === 'mood-mixer' && <MoodMixer />}
      </main>

      {/* Docked Mini-Player & Bottom Navigation */}
      <MiniPlayer />
      <BottomNav />

      {/* Overlays & Modals */}
      <FullScreenPlayer />
      <MenuDrawer />
      <QueueDrawer />
      <PartySyncModal />
      <QRScannerModal />
      <QrShareModal />
      <EchoSyncModal />
      <SettingsModal />

      {/* Toast Banner */}
      {toastMessage && (
        <div className="fixed top-18 left-1/2 -translate-x-1/2 z-[80] bg-white/95 dark:bg-[#1a0b2e]/95 border border-[#26c6da]/40 dark:border-[#d946ef]/40 text-[#004D40] dark:text-white text-xs font-semibold px-4 py-2.5 rounded-2xl shadow-xl backdrop-blur-md pointer-events-none flex items-center gap-2 max-w-[90vw] text-center">
          <span className="w-2 h-2 rounded-full bg-[#26c6da] dark:bg-[#d946ef] shrink-0" />
          <span className="truncate">{toastMessage}</span>
        </div>
      )}
    </div>
  );
};

export default function App() {
  return (
    <PlayerProvider>
      <AppContent />
    </PlayerProvider>
  );
}
