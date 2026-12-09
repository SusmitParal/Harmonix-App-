/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React from 'react';
import { BottomNav } from './components/BottomNav';
import { FullScreenPlayer } from './components/FullScreenPlayer';
import { HomeTab } from './components/HomeTab';
import { LibraryTab } from './components/LibraryTab';
import { MenuDrawer } from './components/MenuDrawer';
import { MiniPlayer } from './components/MiniPlayer';
import { ProfileTab } from './components/ProfileTab';
import { QrShareModal } from './components/QrShareModal';
import { SearchTab } from './components/SearchTab';
import { SettingsModal } from './components/SettingsModal';
import { TopBar } from './components/TopBar';
import { PlayerProvider, usePlayer } from './context/PlayerContext';

const AppContent: React.FC = () => {
  const { activeTab, toastMessage } = usePlayer();

  return (
    <div className="min-h-screen bg-[#0b0d13] text-slate-100 flex flex-col font-sans selection:bg-violet-600 selection:text-white relative">
      {/* Top Application Bar */}
      <TopBar />

      {/* Main Tab Content Viewport */}
      <main className="flex-1 w-full max-w-5xl mx-auto overflow-x-hidden">
        {activeTab === 'home' && <HomeTab />}
        {activeTab === 'search' && <SearchTab />}
        {activeTab === 'library' && <LibraryTab />}
        {activeTab === 'profile' && <ProfileTab />}
      </main>

      {/* Docked Mini-Player above Bottom Navigation */}
      <MiniPlayer />

      {/* Fixed Bottom Navigation Bar */}
      <BottomNav />

      {/* Full-Screen Player Expansion Sheet */}
      <FullScreenPlayer />

      {/* Slide-over Menu Drawer */}
      <MenuDrawer />

      {/* QR Code Share Modal */}
      <QrShareModal />

      {/* Settings & Endpoint Configuration Modal */}
      <SettingsModal />

      {/* Toast Notification Banner */}
      {toastMessage && (
        <div className="fixed top-16 left-1/2 -translate-x-1/2 z-50 bg-[#161928]/95 border border-violet-500/40 text-violet-200 text-xs px-4 py-2.5 rounded-2xl shadow-xl shadow-black/60 backdrop-blur-md animate-in fade-in slide-in-from-top-2 duration-150 pointer-events-none flex items-center gap-2 max-w-[90vw] text-center">
          <span className="w-2 h-2 rounded-full bg-violet-400 shrink-0" />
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
