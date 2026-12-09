import React, { useState, useEffect } from 'react';
import {
  AudioLines,
  Clock,
  Download,
  Sliders,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export const MenuDrawer: React.FC = () => {
  const {
    isMenuDrawerOpen,
    setIsMenuDrawerOpen,
    setIsFullScreenPlayerOpen,
    setActiveTab,
    cachedTrackIds,
    showToast,
    togglePlayPause,
  } = usePlayer();

  const [sleepTimerMinutes, setSleepTimerMinutes] = useState<number | null>(null);
  const [timerRemainingSeconds, setTimerRemainingSeconds] = useState<number | null>(null);

  // Sleep timer interval
  useEffect(() => {
    if (sleepTimerMinutes === null) {
      setTimerRemainingSeconds(null);
      return;
    }

    setTimerRemainingSeconds(sleepTimerMinutes * 60);

    const interval = setInterval(() => {
      setTimerRemainingSeconds((prev) => {
        if (prev === null || prev <= 1) {
          clearInterval(interval);
          setSleepTimerMinutes(null);
          togglePlayPause(); // Stop playback
          showToast('Sleep timer expired. Playback paused.');
          return null;
        }
        return prev - 1;
      });
    }, 1000);

    return () => clearInterval(interval);
  }, [sleepTimerMinutes, togglePlayPause, showToast]);

  if (!isMenuDrawerOpen) return null;

  const timerOptions = [15, 30, 45, 60];

  return (
    <div className="fixed inset-0 z-50 flex">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/70 backdrop-blur-sm transition-opacity"
        onClick={() => setIsMenuDrawerOpen(false)}
      />

      {/* Slide-over Drawer */}
      <div className="relative w-80 max-w-[85vw] bg-[#0e111a] border-r border-white/10 h-full flex flex-col justify-between p-5 z-10 shadow-2xl text-slate-200 animate-in slide-in-from-left duration-200">
        <div>
          {/* Header */}
          <div className="flex items-center justify-between pb-4 border-b border-white/10">
            <div className="flex items-center gap-2">
              <span className="w-2.5 h-2.5 rounded-full bg-violet-400 shadow-[0_0_8px_rgba(168,85,247,0.8)]" />
              <h2 className="font-bold text-base text-white tracking-wide">Harmonix Menu</h2>
            </div>
            <button
              onClick={() => setIsMenuDrawerOpen(false)}
              className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white"
              aria-label="Close menu"
            >
              <X className="w-5 h-5" />
            </button>
          </div>

          {/* Quick links & tools */}
          <div className="py-4 space-y-4">
            {/* Equalizer & Mastering Quick link */}
            <button
              onClick={() => {
                setIsMenuDrawerOpen(false);
                setIsFullScreenPlayerOpen(true);
              }}
              className="w-full flex items-center gap-3 p-3 rounded-xl bg-white/5 hover:bg-violet-950/40 border border-white/5 hover:border-violet-500/30 transition-all text-left"
            >
              <Sliders className="w-5 h-5 text-violet-400 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-white">5-Band Studio Equalizer</p>
                <p className="text-xs text-slate-400">Tune EQ presets, normalization &amp; limiter</p>
              </div>
            </button>

            {/* Offline Library status */}
            <button
              onClick={() => {
                setIsMenuDrawerOpen(false);
                setActiveTab('library');
              }}
              className="w-full flex items-center gap-3 p-3 rounded-xl bg-white/5 hover:bg-white/10 border border-white/5 transition-all text-left"
            >
              <Download className="w-5 h-5 text-emerald-400 shrink-0" />
              <div>
                <p className="text-sm font-semibold text-white">Offline Music Library</p>
                <p className="text-xs text-slate-400">
                  {cachedTrackIds.size} tracks cached in IndexedDB
                </p>
              </div>
            </button>

            {/* Sleep Timer Section */}
            <div className="p-3 rounded-xl bg-white/5 border border-white/5">
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2">
                  <Clock className="w-4 h-4 text-violet-400" />
                  <span className="text-xs font-semibold text-slate-200">Sleep Timer</span>
                </div>
                {timerRemainingSeconds !== null && (
                  <span className="text-[11px] font-mono text-violet-300">
                    {Math.floor(timerRemainingSeconds / 60)}m {timerRemainingSeconds % 60}s
                  </span>
                )}
              </div>

              <div className="grid grid-cols-4 gap-1.5 pt-1">
                {timerOptions.map((mins) => (
                  <button
                    key={mins}
                    onClick={() => {
                      if (sleepTimerMinutes === mins) {
                        setSleepTimerMinutes(null);
                        showToast('Sleep timer turned off');
                      } else {
                        setSleepTimerMinutes(mins);
                        showToast(`Sleep timer set to ${mins} minutes`);
                      }
                    }}
                    className={`py-1.5 text-xs font-medium rounded-lg border transition-all ${
                      sleepTimerMinutes === mins
                        ? 'bg-violet-600 text-white border-violet-400 font-bold'
                        : 'bg-black/30 text-slate-400 border-white/5 hover:text-white'
                    }`}
                  >
                    {mins}m
                  </button>
                ))}
              </div>
            </div>

            {/* Studio Mastering Engine Info */}
            <div className="p-3 rounded-xl bg-violet-950/20 border border-violet-500/20">
              <div className="flex items-center gap-2 mb-1.5">
                <AudioLines className="w-4 h-4 text-violet-400" />
                <span className="text-xs font-bold text-violet-200">Hi-Fi Mastering Engine</span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Streams 320 kbps AAC through a phase-coherent 5-band graphic EQ, LUFS volume normalizer, and soft-knee peak limiter for crisp, distortion-free studio playback.
              </p>
            </div>
          </div>
        </div>

        {/* Footer info */}
        <div className="pt-4 border-t border-white/10 text-xs text-slate-400">
          <p className="font-semibold text-slate-300">Harmonix Audiophile Web Player</p>
          <p className="text-[11px] text-slate-400 mt-0.5">Version 2.4.0 · Web Audio API</p>
        </div>
      </div>
    </div>
  );
};
