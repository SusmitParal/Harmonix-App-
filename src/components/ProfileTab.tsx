import React, { useEffect, useState } from 'react';
import {
  Activity,
  AudioLines,
  Check,
  HardDrive,
  Infinity as InfinityIcon,
  Moon,
  ShieldCheck,
  Sliders,
  Sun,
  Trash2,
  Volume2,
  Wifi,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { audioEngine, STUDIO_EQ_PRESETS } from '../services/audioEngine';
import { cacheService } from '../services/cacheService';
import { clearCache } from '../services/offlineCache';
import { WifiLatencyBypassMode } from '../services/playbackShield';
import { AudioQualityTier, NormalizationLevel } from '../types/music';

export const ProfileTab: React.FC = () => {
  const {
    theme,
    toggleTheme,
    eqSettings,
    applyEqPreset,
    masterSettings,
    updateMasterSettings,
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
    showToast,
    refreshCachedTracks,
  } = usePlayer();

  const [cacheStats, setCacheStats] = useState<{ trackCount: number; totalMB: string }>({
    trackCount: 0,
    totalMB: '0.0',
  });
  const [isClearing, setIsClearing] = useState(false);

  const loadCacheStats = async () => {
    const stats = await cacheService.getCacheUsage();
    setCacheStats({ trackCount: stats.trackCount, totalMB: stats.totalMB });
  };

  useEffect(() => {
    loadCacheStats();
  }, []);

  const handleClearCache = async () => {
    setIsClearing(true);
    try {
      await clearCache();
      await refreshCachedTracks();
      await loadCacheStats();
      showToast('Offline cache storage cleared');
    } catch {
      showToast('Failed to clear cache');
    } finally {
      setIsClearing(false);
    }
  };

  return (
    <div className="pb-36 pt-3 px-4 max-w-5xl mx-auto space-y-5">
      {/* Header & Theme Switcher */}
      <div className="p-5 rounded-3xl border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 backdrop-blur-md shadow-xl flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-4">
          <div className="w-13 h-13 rounded-2xl bg-gradient-to-tr from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white font-black text-lg flex items-center justify-center shadow-lg">
            HX
          </div>
          <div>
            <h2 className="text-base font-black">Settings &amp; Audio Studio</h2>
            <div className="flex items-center gap-2 mt-1 text-[11px] font-mono text-[#00897B] dark:text-[#22d3ee]">
              <AudioLines className="w-3.5 h-3.5" />
              <span>{audioEngine.isDspGraphActive() ? '6-Band DSP Active' : 'Hardware Stereo Bypass'}</span>
            </div>
          </div>
        </div>

        <button
          onClick={toggleTheme}
          className="px-4 py-2.5 rounded-xl text-xs font-bold border border-[#B2EBF2] dark:border-white/15 bg-white/80 dark:bg-white/10 flex items-center gap-2"
        >
          {theme === 'dark' ? <Sun className="w-4 h-4 text-[#E5C16C]" /> : <Moon className="w-4 h-4 text-[#004D40]" />}
          <span>{theme === 'dark' ? 'Switch to Frozen Lagoon' : 'Switch to Velvet Neon'}</span>
        </button>
      </div>

      {/* Adaptive Sound Autopilot */}
      <div className="p-5 rounded-3xl border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 flex items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[#26c6da]/15 dark:bg-[#d946ef]/15 text-[#00897B] dark:text-[#22d3ee] flex items-center justify-center shrink-0">
            <AudioLines className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold">Adaptive Sound Autopilot</h3>
            <p className="text-xs opacity-75 mt-0.5 leading-snug">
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
          className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
            autopilotEnabled
              ? 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee]'
              : 'bg-black/20 dark:bg-white/15'
          }`}
        >
          <span
            className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition-transform ${
              autopilotEnabled ? 'translate-x-7' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Endless Queue Autoplay */}
      <div className="p-5 rounded-3xl border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 flex items-center justify-between gap-4">
        <div className="flex items-start gap-3 min-w-0">
          <div className="w-10 h-10 rounded-2xl bg-[#26c6da]/15 dark:bg-[#22d3ee]/15 text-[#00897B] dark:text-[#22d3ee] flex items-center justify-center shrink-0">
            <InfinityIcon className="w-5 h-5" />
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-extrabold">Endless Queue Autoplay</h3>
            <p className="text-xs opacity-75 mt-0.5 leading-snug">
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
          className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
            endlessQueueEnabled
              ? 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee]'
              : 'bg-black/20 dark:bg-white/15'
          }`}
        >
          <span
            className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition-transform ${
              endlessQueueEnabled ? 'translate-x-7' : 'translate-x-1'
            }`}
          />
        </button>
      </div>

      {/* Zero-Buffer RAM Shield & Wi-Fi Latency Bypass */}
      <div className="p-5 rounded-3xl border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 space-y-4">
        <div className="flex items-center justify-between gap-4">
          <div className="flex items-start gap-3 min-w-0">
            <div className="w-10 h-10 rounded-2xl bg-emerald-500/15 text-emerald-600 dark:text-emerald-400 flex items-center justify-center shrink-0">
              <ShieldCheck className="w-5 h-5" />
            </div>
            <div className="min-w-0">
              <h3 className="text-sm font-extrabold">Zero-Buffer RAM Shield</h3>
              <p className="text-xs opacity-75 mt-0.5 leading-snug">
                Locks playing tracks in RAM &amp; bypasses Wi-Fi latency so multitasking never pauses or stutters audio
              </p>
            </div>
          </div>

          <button
            type="button"
            role="switch"
            aria-checked={playbackShieldState.shieldEnabled}
            aria-label="Zero-Buffer RAM Shield"
            onClick={() => setShieldEnabled(!playbackShieldState.shieldEnabled)}
            className={`relative inline-flex h-8 w-14 shrink-0 items-center rounded-full transition-colors cursor-pointer ${
              playbackShieldState.shieldEnabled
                ? 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee]'
                : 'bg-black/20 dark:bg-white/15'
            }`}
          >
            <span
              className={`inline-block h-6 w-6 transform rounded-full bg-white shadow-md transition-transform ${
                playbackShieldState.shieldEnabled ? 'translate-x-7' : 'translate-x-1'
              }`}
            />
          </button>
        </div>

        {playbackShieldState.shieldEnabled && (
          <>
            <div className="pt-3 border-t border-[#B2EBF2]/70 dark:border-white/10 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex items-center gap-2 text-xs font-extrabold uppercase tracking-wider">
                  <Wifi className="w-4 h-4 text-[#26c6da] dark:text-[#22d3ee]" />
                  <span>Wi-Fi Latency Bypass</span>
                </div>
                <button
                  type="button"
                  onClick={() => measureWifiLatency()}
                  className="inline-flex items-center gap-1.5 text-[11px] font-mono px-2.5 py-1 rounded-xl bg-black/5 dark:bg-white/10 hover:bg-black/10 dark:hover:bg-white/15"
                >
                  <Activity className="w-3.5 h-3.5 text-emerald-500" />
                  <span>
                    {playbackShieldState.wifiLatencyMs > 0
                      ? `Ping ${playbackShieldState.wifiLatencyMs}ms · Jitter ±${playbackShieldState.jitterMs}ms`
                      : 'Measure Wi-Fi Latency'}
                  </span>
                </button>
              </div>

              <div className="grid grid-cols-4 gap-2">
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
                    className={`py-2 px-2 rounded-xl border text-xs font-bold transition-all ${
                      playbackShieldState.wifiLatencyBypass === opt.id
                        ? 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white border-transparent shadow'
                        : 'bg-black/5 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>
            </div>

            <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-black/30 border border-[#B2EBF2] dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
              <div className="text-[11px] font-mono space-y-0.5 opacity-85">
                <p>
                  Active Bypass Window: {playbackShieldState.effectiveBypassMs}ms · RAM Locked:{' '}
                  {playbackShieldState.ramLockedTrackIds.length} track
                  {playbackShieldState.ramLockedTrackIds.length === 1 ? '' : 's'}
                </p>
                <p>
                  Storage: {playbackShieldState.storagePersisted ? 'Persistent' : 'Standard'} · Background Priority:{' '}
                  {playbackShieldState.notificationsPermission === 'granted' ? 'Granted' : 'Tap to Grant'}
                </p>
              </div>
              <button
                type="button"
                onClick={() => requestShieldPermissions()}
                className="px-4 py-2 rounded-xl text-xs font-extrabold text-white bg-gradient-to-r from-emerald-500 to-teal-600 shadow"
              >
                Grant Background &amp; Storage Permission
              </button>
            </div>
          </>
        )}
      </div>

      {/* Audio Quality */}
      <div className="p-5 rounded-3xl border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 space-y-3">
        <div className="flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-[#26c6da] dark:text-[#d946ef]" />
          <h3 className="text-xs font-extrabold uppercase tracking-wider">Audio Quality Preference</h3>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-2">
          {(
            [
              { id: 'auto', label: 'Auto', desc: 'Adaptive Bitrate' },
              { id: '160k', label: 'High', desc: '160 kbps AAC' },
              { id: '320k', label: 'Very High', desc: '320 kbps AAC' },
              { id: 'lossless', label: 'Max Master', desc: '320+ Studio' },
            ] as { id: AudioQualityTier; label: string; desc: string }[]
          ).map((item) => {
            const isSelected = audioQuality === item.id;
            return (
              <button
                key={item.id}
                onClick={() => setAudioQuality(item.id)}
                className={`p-3 rounded-2xl border text-left transition-all ${
                  isSelected
                    ? 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white border-transparent shadow'
                    : 'bg-black/5 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold">{item.label}</span>
                  {isSelected && <Check className="w-3.5 h-3.5" />}
                </div>
                <span className="text-[10px] opacity-80 block mt-0.5">{item.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Studio Playback & 6-Band EQ Presets */}
      <div className="p-5 rounded-3xl border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-[#26c6da] dark:text-[#d946ef]" />
            <h3 className="text-xs font-extrabold uppercase tracking-wider">Studio Mastering</h3>
          </div>
          <span className="text-[10px] font-mono px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
            Limiter {masterSettings.limiterEnabled ? 'Active' : 'Off'}
          </span>
        </div>

        <div className="p-3.5 rounded-2xl bg-black/5 dark:bg-black/30 border border-[#B2EBF2] dark:border-white/10 space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-bold">Normalize Volume</p>
              <p className="text-[11px] opacity-70">Matches loudness across all tracks</p>
            </div>
            <button
              onClick={() => updateMasterSettings({ normalizeVolume: !masterSettings.normalizeVolume })}
              className={`px-3 py-1 rounded-full text-[11px] font-bold ${
                masterSettings.normalizeVolume ? 'bg-emerald-600 text-white' : 'bg-black/10 dark:bg-white/10 opacity-70'
              }`}
            >
              {masterSettings.normalizeVolume ? 'ON' : 'OFF'}
            </button>
          </div>

          {masterSettings.normalizeVolume && (
            <div className="grid grid-cols-3 gap-2 pt-1">
              {(['quiet', 'normal', 'loud'] as NormalizationLevel[]).map((lvl) => (
                <button
                  key={lvl}
                  onClick={() => updateMasterSettings({ normalizationLevel: lvl })}
                  className={`py-2 rounded-xl border text-xs font-bold capitalize ${
                    masterSettings.normalizationLevel === lvl
                      ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white border-transparent'
                      : 'bg-black/5 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          )}
        </div>

        <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
          {STUDIO_EQ_PRESETS.map((preset) => (
            <button
              key={preset.name}
              onClick={() => applyEqPreset(preset.name)}
              className={`py-2.5 px-2 rounded-xl border text-center text-[11px] font-bold transition-all ${
                eqSettings.presetName === preset.name
                  ? 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white border-transparent shadow'
                  : 'bg-black/5 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10'
              }`}
            >
              {preset.name}
            </button>
          ))}
        </div>
      </div>

      {/* Offline Cache Storage */}
      <div className="p-5 rounded-3xl border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 space-y-3">
        <div className="flex items-center gap-2">
          <HardDrive className="w-4 h-4 text-[#26c6da] dark:text-[#d946ef]" />
          <h3 className="text-xs font-extrabold uppercase tracking-wider">Offline Storage &amp; Cache</h3>
        </div>

        <div className="p-4 rounded-2xl bg-black/5 dark:bg-black/30 border border-[#B2EBF2] dark:border-white/10 flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-bold">{cacheStats.trackCount} Permanent Tracks in IndexedDB</p>
            <p className="text-[11px] font-mono opacity-75 mt-0.5">{cacheStats.totalMB} MB Consumed</p>
          </div>

          <button
            onClick={handleClearCache}
            disabled={isClearing}
            className="px-4 py-2 bg-rose-600/15 hover:bg-rose-600/25 text-rose-600 dark:text-rose-300 border border-rose-500/30 text-xs font-extrabold rounded-xl flex items-center gap-1.5"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>CLEAR OFFLINE CACHE</span>
          </button>
        </div>
      </div>

      {/* Engine Summary */}
      <div className="p-4 rounded-2xl border bg-black/5 dark:bg-black/30 border-[#B2EBF2] dark:border-white/10 text-[11px] font-mono space-y-1 opacity-80">
        <div className="font-sans font-extrabold text-xs uppercase tracking-wider flex items-center gap-1.5 mb-1">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-500" />
          <span>Audio Pipeline</span>
        </div>
        <p>
          Mode: {autopilotEnabled ? 'Adaptive Sound Autopilot (Active)' : 'Manual / Hardware Stereo Bypass'}
        </p>
        <p>EQ Profile: {eqSettings.presetName} (60Hz / 230Hz / 910Hz / 3.6kHz / 8kHz / 14kHz)</p>
      </div>
    </div>
  );
};
