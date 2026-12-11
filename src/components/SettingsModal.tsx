import React, { useEffect, useState } from 'react';
import {
  Activity,
  AudioLines,
  Database,
  Infinity as InfinityIcon,
  Moon,
  ShieldCheck,
  Sun,
  Trash2,
  Volume2,
  Wifi,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { cacheService } from '../services/cacheService';
import { clearCache } from '../services/offlineCache';
import { WifiLatencyBypassMode } from '../services/playbackShield';
import { AudioQualityTier } from '../types/music';

export const SettingsModal: React.FC = () => {
  const {
    theme,
    toggleTheme,
    isSettingsModalOpen,
    setIsSettingsModalOpen,
    showToast,
    refreshCachedTracks,
    audioQuality,
    setAudioQuality,
    autopilotEnabled,
    setAutopilotEnabled,
    endlessQueueEnabled,
    setEndlessQueueEnabled,
    playbackShieldState,
    setShieldEnabled,
    setWifiLatencyBypass,
    requestShieldPermissions,
    measureWifiLatency,
  } = usePlayer();

  const [cacheStats, setCacheStats] = useState<{ trackCount: number; totalMB: string }>({
    trackCount: 0,
    totalMB: '0.0',
  });
  const [isClearingCache, setIsClearingCache] = useState(false);

  const loadCacheStats = async () => {
    const stats = await cacheService.getCacheUsage();
    setCacheStats({ trackCount: stats.trackCount, totalMB: stats.totalMB });
  };

  useEffect(() => {
    if (isSettingsModalOpen) {
      loadCacheStats();
    }
  }, [isSettingsModalOpen]);

  if (!isSettingsModalOpen) return null;

  const handleClearOfflineCache = async () => {
    setIsClearingCache(true);
    try {
      await clearCache();
      await refreshCachedTracks();
      await loadCacheStats();
      showToast('All offline cache cleared');
    } catch {
      showToast('Failed to clear offline cache');
    } finally {
      setIsClearingCache(false);
    }
  };

  return (
    <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
      <div className="fixed inset-0 bg-black/75 backdrop-blur-md" onClick={() => setIsSettingsModalOpen(false)} />

      <div className="relative w-full max-w-md rounded-3xl p-5 shadow-2xl z-10 max-h-[90vh] overflow-y-auto no-scrollbar border bg-white dark:bg-[#140722] border-[#B2EBF2] dark:border-white/15 text-[#004D40] dark:text-white">
        <div className="flex items-center justify-between pb-3 border-b border-[#B2EBF2] dark:border-white/10">
          <div className="flex items-center gap-2">
            <Database className="w-5 h-5 text-[#26c6da] dark:text-[#d946ef]" />
            <h3 className="text-base font-extrabold">Settings &amp; Storage</h3>
          </div>
          <button
            onClick={() => setIsSettingsModalOpen(false)}
            className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
            aria-label="Close Settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-4 space-y-5">
          {/* Theme Switch */}
          <div className="p-3.5 rounded-2xl border bg-[#E0F7F9]/60 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-2.5">
              {theme === 'dark' ? <Moon className="w-4 h-4 text-[#d946ef]" /> : <Sun className="w-4 h-4 text-[#E5C16C]" />}
              <div>
                <p className="text-xs font-bold">Visual Theme</p>
                <p className="text-[11px] opacity-70">{theme === 'dark' ? 'Velvet Neon (Dark)' : 'Frozen Lagoon (Light)'}</p>
              </div>
            </div>
            <button
              onClick={toggleTheme}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee]"
            >
              Switch Theme
            </button>
          </div>

          {/* Adaptive Sound Autopilot Switch */}
          <div className="p-3.5 rounded-2xl border bg-[#E0F7F9]/60 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <AudioLines className="w-4 h-4 text-[#00897B] dark:text-[#22d3ee] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-bold">Adaptive Sound Autopilot</p>
                <p className="text-[11px] opacity-75 leading-snug mt-0.5">
                  Automatically balances 6-Band EQ, mastering, and buffer stability for each track
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={autopilotEnabled}
              aria-label="Adaptive Sound Autopilot"
              onClick={() => setAutopilotEnabled(!autopilotEnabled)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                autopilotEnabled
                  ? 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee]'
                  : 'bg-black/20 dark:bg-white/15'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  autopilotEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Endless Queue Autoplay Switch */}
          <div className="p-3.5 rounded-2xl border bg-[#E0F7F9]/60 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 flex items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 min-w-0">
              <InfinityIcon className="w-4 h-4 text-[#00897B] dark:text-[#22d3ee] shrink-0 mt-0.5" />
              <div className="min-w-0">
                <p className="text-xs font-bold">Endless Queue Autoplay</p>
                <p className="text-[11px] opacity-75 leading-snug mt-0.5">
                  Keep playing similar tracks automatically when your queue ends
                </p>
              </div>
            </div>
            <button
              type="button"
              role="switch"
              aria-checked={endlessQueueEnabled}
              aria-label="Endless Queue Autoplay"
              onClick={() => setEndlessQueueEnabled(!endlessQueueEnabled)}
              className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                endlessQueueEnabled
                  ? 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee]'
                  : 'bg-black/20 dark:bg-white/15'
              }`}
            >
              <span
                className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                  endlessQueueEnabled ? 'translate-x-6' : 'translate-x-1'
                }`}
              />
            </button>
          </div>

          {/* Zero-Buffer RAM Shield & Wi-Fi Latency Bypass */}
          <div className="p-3.5 rounded-2xl border bg-[#E0F7F9]/60 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 space-y-3">
            <div className="flex items-center justify-between gap-3">
              <div className="flex items-start gap-2.5 min-w-0">
                <ShieldCheck className="w-4 h-4 text-emerald-600 dark:text-emerald-400 shrink-0 mt-0.5" />
                <div className="min-w-0">
                  <p className="text-xs font-bold">Zero-Buffer RAM Shield</p>
                  <p className="text-[11px] opacity-75 leading-snug mt-0.5">
                    Locks tracks in local RAM so app switching, Wi-Fi drops, or buffering cannot pause or glitch audio
                  </p>
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={playbackShieldState.shieldEnabled}
                aria-label="Zero-Buffer RAM Shield"
                onClick={() => setShieldEnabled(!playbackShieldState.shieldEnabled)}
                className={`relative inline-flex h-7 w-12 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
                  playbackShieldState.shieldEnabled
                    ? 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee]'
                    : 'bg-black/20 dark:bg-white/15'
                }`}
              >
                <span
                  className={`inline-block h-5 w-5 transform rounded-full bg-white shadow transition-transform ${
                    playbackShieldState.shieldEnabled ? 'translate-x-6' : 'translate-x-1'
                  }`}
                />
              </button>
            </div>

            {playbackShieldState.shieldEnabled && (
              <>
                <div className="pt-2 border-t border-[#B2EBF2]/70 dark:border-white/10 space-y-2">
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1.5 text-[11px] font-bold">
                      <Wifi className="w-3.5 h-3.5 text-[#00897B] dark:text-[#22d3ee]" />
                      <span>Wi-Fi Latency Bypass</span>
                    </div>
                    <button
                      type="button"
                      onClick={() => measureWifiLatency()}
                      className="inline-flex items-center gap-1 text-[10px] font-mono px-2 py-0.5 rounded-lg bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15"
                    >
                      <Activity className="w-3 h-3 text-emerald-500" />
                      <span>
                        {playbackShieldState.wifiLatencyMs > 0
                          ? `${playbackShieldState.wifiLatencyMs}ms (±${playbackShieldState.jitterMs}ms)`
                          : 'Test Wi-Fi'}
                      </span>
                    </button>
                  </div>

                  <div className="grid grid-cols-4 gap-1.5">
                    {(
                      [
                        { id: 'auto', label: 'Auto' },
                        { id: 800, label: '800ms' },
                        { id: 1500, label: '1.5s' },
                        { id: 3000, label: '3.0s' },
                      ] as { id: WifiLatencyBypassMode; label: string }[]
                    ).map((opt) => (
                      <button
                        key={String(opt.id)}
                        type="button"
                        onClick={() => setWifiLatencyBypass(opt.id)}
                        className={`py-1.5 px-2 rounded-xl border text-[11px] font-bold transition-all ${
                          playbackShieldState.wifiLatencyBypass === opt.id
                            ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white border-transparent'
                            : 'bg-black/5 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="pt-2 border-t border-[#B2EBF2]/70 dark:border-white/10 flex items-center justify-between gap-2">
                  <div className="text-[10px] font-mono opacity-80 space-y-0.5">
                    <p>
                      RAM Cached: {playbackShieldState.ramLockedTrackIds.length} track
                      {playbackShieldState.ramLockedTrackIds.length === 1 ? '' : 's'} · Bypass{' '}
                      {playbackShieldState.effectiveBypassMs}ms
                    </p>
                    <p>
                      Storage: {playbackShieldState.storagePersisted ? 'Persistent' : 'Standard'} · Background:{' '}
                      {playbackShieldState.notificationsPermission === 'granted' ? 'Priority' : 'Ask Needed'}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => requestShieldPermissions()}
                    className="px-2.5 py-1.5 rounded-xl text-[11px] font-bold text-white bg-gradient-to-r from-emerald-500 to-teal-600 shrink-0"
                  >
                    Grant Access
                  </button>
                </div>
              </>
            )}
          </div>

          {/* Offline Cache Storage + CLEAR OFFLINE CACHE */}
          <div className="pt-3 border-t border-[#B2EBF2] dark:border-white/10 space-y-3">
            <div className="flex items-center gap-2">
              <Database className="w-4 h-4 text-[#26c6da] dark:text-[#d946ef]" />
              <label className="text-xs font-extrabold uppercase tracking-wider">Offline Cache Storage</label>
            </div>
            <div className="p-3.5 rounded-2xl border bg-[#E0F7F9]/50 dark:bg-black/30 border-[#B2EBF2] dark:border-white/10 flex items-center justify-between gap-2">
              <div>
                <p className="text-xs font-bold">{cacheStats.trackCount} Permanent Tracks Cached</p>
                <p className="text-[11px] font-mono opacity-75">{cacheStats.totalMB} MB in HarmonixDB</p>
              </div>
              <button
                onClick={handleClearOfflineCache}
                disabled={isClearingCache}
                className="px-3 py-2 bg-rose-600/15 hover:bg-rose-600/25 text-rose-600 dark:text-rose-300 border border-rose-500/30 text-[11px] font-extrabold rounded-xl flex items-center gap-1.5 transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>CLEAR OFFLINE CACHE</span>
              </button>
            </div>
          </div>

          {/* Streaming Quality */}
          <div className="pt-3 border-t border-[#B2EBF2] dark:border-white/10">
            <div className="flex items-center gap-2 mb-2">
              <Volume2 className="w-4 h-4 text-[#26c6da] dark:text-[#22d3ee]" />
              <label className="text-xs font-extrabold uppercase tracking-wider">Audio Stream Quality</label>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: '160k', label: '160 kbps AAC' },
                  { id: '320k', label: '320 kbps High' },
                  { id: 'lossless', label: 'Max Master' },
                ] as { id: AudioQualityTier; label: string }[]
              ).map((quality) => (
                <button
                  key={quality.id}
                  onClick={() => setAudioQuality(quality.id)}
                  className={`py-2 px-2 text-center rounded-xl border text-[11px] font-bold transition-all ${
                    audioQuality === quality.id
                      ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white border-transparent'
                      : 'bg-black/5 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10'
                  }`}
                >
                  {quality.label}
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
