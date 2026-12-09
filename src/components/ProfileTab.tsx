import React, { useEffect, useState } from 'react';
import {
  AudioLines,
  Check,
  CheckCircle2,
  Globe,
  HardDrive,
  Loader2,
  Server,
  ShieldCheck,
  Sliders,
  Trash2,
  Volume2,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { STUDIO_EQ_PRESETS } from '../services/audioEngine';
import { cacheService } from '../services/cacheService';
import { musicApiService } from '../services/musicApiService';
import { AudioQualityTier, NormalizationLevel } from '../types/music';

export const ProfileTab: React.FC = () => {
  const {
    eqSettings,
    applyEqPreset,
    masterSettings,
    updateMasterSettings,
    audioQuality,
    setAudioQuality,
    showToast,
    refreshCachedTracks,
    setIsSettingsModalOpen,
  } = usePlayer();

  const [cacheStats, setCacheStats] = useState<{ trackCount: number; totalMB: string }>({
    trackCount: 0,
    totalMB: '0.0',
  });
  const [isClearing, setIsClearing] = useState(false);

  const [endpoints, setEndpoints] = useState(musicApiService.getConfig());
  const [customUrl, setCustomUrl] = useState(endpoints.custom || '');
  const [testResult, setTestResult] = useState<{ success: boolean; latencyMs: number } | null>(null);
  const [isTesting, setIsTesting] = useState(false);

  useEffect(() => {
    loadCacheStats();
  }, []);

  const loadCacheStats = async () => {
    const stats = await cacheService.getCacheUsage();
    setCacheStats({ trackCount: stats.trackCount, totalMB: stats.totalMB });
  };

  const handleClearCache = async () => {
    if (!window.confirm('Clear all offline downloaded audio tracks?')) return;
    setIsClearing(true);
    try {
      await cacheService.clearAllCache();
      await refreshCachedTracks();
      await loadCacheStats();
      showToast('Offline cache storage cleared');
    } catch {
      showToast('Failed to clear cache');
    } finally {
      setIsClearing(false);
    }
  };

  const handleSaveEndpoint = () => {
    musicApiService.setCustomEndpoint(customUrl);
    setEndpoints(musicApiService.getConfig());
    showToast('Updated active endpoint');
  };

  const handleTestLatency = async () => {
    setIsTesting(true);
    setTestResult(null);
    const target = customUrl.trim() || endpoints.primary;
    const res = await musicApiService.testEndpoint(target);
    setTestResult(res);
    setIsTesting(false);
  };

  return (
    <div className="pb-36 pt-2 px-4 max-w-5xl mx-auto space-y-6">
      {/* User Header Profile Card */}
      <div className="p-5 rounded-3xl bg-gradient-to-r from-[#171b2e] via-[#121524] to-[#0c0e17] border border-white/10 shadow-xl flex items-center justify-between">
        <div className="flex items-center gap-4">
          <div className="w-14 h-14 rounded-full bg-gradient-to-tr from-violet-600 to-indigo-600 text-white font-extrabold text-xl flex items-center justify-center shadow-lg shadow-violet-900/40 border-2 border-violet-400/40">
            G
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white">Audiophile Member</h2>
              <span className="px-2 py-0.5 rounded-full bg-violet-950 text-violet-300 border border-violet-700/50 text-[10px] font-semibold">
                HI-FI
              </span>
            </div>
            <p className="text-xs text-slate-400 mt-0.5">nabamitaparal1234@gmail.com</p>
            <div className="flex items-center gap-2 mt-1 text-[11px] text-violet-400 font-mono">
              <AudioLines className="w-3 h-3" />
              <span>320 kbps Studio Audio Engine</span>
            </div>
          </div>
        </div>
      </div>

      {/* 1. AUDIO QUALITY PREFERENCE */}
      <div className="p-5 rounded-2xl bg-[#121522] border border-white/5 space-y-3">
        <div className="flex items-center gap-2">
          <Volume2 className="w-4 h-4 text-violet-400" />
          <h3 className="text-xs font-bold text-white uppercase tracking-wider">
            Audio Quality Preference
          </h3>
        </div>
        <p className="text-[11px] text-slate-400">
          Stream resolution and bitrate tier used when fetching full-length tracks.
        </p>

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
                className={`p-3 rounded-xl border text-left transition-all ${
                  isSelected
                    ? 'bg-violet-950/80 border-violet-500/60 shadow-md shadow-violet-950/50'
                    : 'bg-white/5 border-white/5 hover:border-violet-500/20'
                }`}
              >
                <div className="flex items-center justify-between">
                  <span className={`text-xs font-bold ${isSelected ? 'text-violet-300' : 'text-slate-200'}`}>
                    {item.label}
                  </span>
                  {isSelected && <Check className="w-3.5 h-3.5 text-violet-400" />}
                </div>
                <span className="text-[10px] text-slate-400 block mt-0.5">{item.desc}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2. PLAYBACK & VOLUME NORMALIZATION + DEFAULT EQ */}
      <div className="p-5 rounded-2xl bg-[#121522] border border-white/5 space-y-4">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Sliders className="w-4 h-4 text-violet-400" />
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Studio Playback &amp; Mastering
            </h3>
          </div>
          <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/80 border border-emerald-800/40 px-2 py-0.5 rounded-full">
            Zero-Clip Limiter {masterSettings.limiterEnabled ? 'Active' : 'Off'}
          </span>
        </div>

        {/* Volume Normalization */}
        <div className="p-3.5 rounded-xl bg-black/30 border border-white/5 space-y-2.5">
          <div className="flex items-center justify-between">
            <div>
              <p className="text-xs font-semibold text-white">Normalize Volume</p>
              <p className="text-[11px] text-slate-400">
                Set the same volume level for all tracks
              </p>
            </div>
            <button
              onClick={() =>
                updateMasterSettings({ normalizeVolume: !masterSettings.normalizeVolume })
              }
              className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
                masterSettings.normalizeVolume
                  ? 'bg-emerald-600 text-white'
                  : 'bg-white/10 text-slate-400'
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
                  className={`py-2 rounded-xl border text-xs font-semibold capitalize transition-all ${
                    masterSettings.normalizationLevel === lvl
                      ? 'bg-violet-600 border-violet-400 text-white shadow-md'
                      : 'bg-white/5 border-white/5 text-slate-300 hover:text-white'
                  }`}
                >
                  {lvl}
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Anti-Clip Peak Limiter */}
        <div className="p-3.5 rounded-xl bg-black/30 border border-white/5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-white">Anti-Clip Peak Limiter</p>
            <p className="text-[11px] text-slate-400">
              Soft-knee -0.8 dB ceiling prevents distortion on bass-heavy mixes
            </p>
          </div>
          <button
            onClick={() =>
              updateMasterSettings({ limiterEnabled: !masterSettings.limiterEnabled })
            }
            className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
              masterSettings.limiterEnabled
                ? 'bg-emerald-600 text-white'
                : 'bg-white/10 text-slate-400'
            }`}
          >
            {masterSettings.limiterEnabled ? 'ON' : 'OFF'}
          </button>
        </div>

        {/* Default 5-Band EQ Preset */}
        <div>
          <p className="text-[11px] text-slate-400 mb-2">Default 5-Band Equalizer Profile</p>
          <div className="grid grid-cols-3 sm:grid-cols-6 gap-2">
            {STUDIO_EQ_PRESETS.map((preset) => {
              const isSelected = eqSettings.presetName === preset.name;
              return (
                <button
                  key={preset.name}
                  onClick={() => applyEqPreset(preset.name)}
                  className={`py-2.5 px-2 rounded-xl border text-center transition-all ${
                    isSelected
                      ? 'bg-gradient-to-r from-violet-600 to-purple-600 border-violet-400 text-white font-bold shadow-md shadow-violet-950/50'
                      : 'bg-white/5 border-white/5 text-slate-300 hover:text-white'
                  }`}
                >
                  <span className="text-[11px] block truncate">{preset.name}</span>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 3. CACHE USAGE STATS & MANAGEMENT */}
      <div className="p-5 rounded-2xl bg-[#121522] border border-white/5 space-y-3">
        <div className="flex items-center gap-2">
          <HardDrive className="w-4 h-4 text-violet-400" />
          <h3 className="text-xs font-bold text-white uppercase tracking-wider">
            Offline Storage &amp; Cache
          </h3>
        </div>

        <div className="bg-black/30 p-4 rounded-xl border border-white/5 flex items-center justify-between">
          <div>
            <p className="text-xs font-semibold text-white">
              {cacheStats.trackCount} Tracks Cached in IndexedDB
            </p>
            <p className="text-[11px] font-mono text-violet-300 mt-0.5">
              {cacheStats.totalMB} MB Storage Consumed
            </p>
          </div>

          <button
            onClick={handleClearCache}
            disabled={isClearing || cacheStats.trackCount === 0}
            className="px-3.5 py-2 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs font-medium rounded-xl flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
          >
            <Trash2 className="w-3.5 h-3.5" />
            <span>Clear Cache</span>
          </button>
        </div>
      </div>

      {/* 4. MUSIC API SERVICE ENDPOINTS */}
      <div className="p-5 rounded-2xl bg-[#121522] border border-white/5 space-y-3">
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Server className="w-4 h-4 text-violet-400" />
            <h3 className="text-xs font-bold text-white uppercase tracking-wider">
              Music API Mirrors &amp; Endpoints
            </h3>
          </div>
          <button
            onClick={() => setIsSettingsModalOpen(true)}
            className="text-xs text-violet-400 hover:text-violet-300 font-medium"
          >
            Manage All
          </button>
        </div>

        <p className="text-[11px] text-slate-400">
          Built-in direct JioSaavn bridge (/api/jiosaavn) plus third-party mirrors. Only full-length tracks (&gt;60s) are permitted.
        </p>

        <div className="flex gap-2">
          <input
            type="text"
            placeholder="https://jiosaavn-api-privatecvc2.vercel.app"
            value={customUrl}
            onChange={(e) => setCustomUrl(e.target.value)}
            className="flex-1 px-3 py-2 text-xs bg-black/40 border border-white/10 rounded-xl text-white font-mono focus:outline-none focus:border-violet-500"
          />
          <button
            onClick={handleSaveEndpoint}
            className="px-3.5 py-2 bg-violet-600 hover:bg-violet-500 text-white font-medium text-xs rounded-xl active:scale-95 transition-all"
          >
            Save
          </button>
        </div>

        <div className="flex items-center gap-2 pt-1">
          <button
            onClick={handleTestLatency}
            disabled={isTesting}
            className="px-3 py-1.5 text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-300 flex items-center gap-1.5 active:scale-95 transition-all"
          >
            {isTesting ? (
              <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-400" />
            ) : (
              <Globe className="w-3.5 h-3.5 text-violet-400" />
            )}
            <span>Test Mirror Latency</span>
          </button>

          {testResult && (
            <div
              className={`text-[11px] px-2 py-1 rounded-md flex items-center gap-1 font-mono ${
                testResult.success
                  ? 'text-emerald-400 bg-emerald-950/60 border border-emerald-800/40'
                  : 'text-rose-400 bg-rose-950/60 border border-rose-800/40'
              }`}
            >
              {testResult.success ? (
                <>
                  <CheckCircle2 className="w-3 h-3" />
                  <span>Online ({testResult.latencyMs}ms)</span>
                </>
              ) : (
                <span>Mirror offline (Fallback engaged)</span>
              )}
            </div>
          )}
        </div>
      </div>

      {/* 5. AUDIO ENGINE ARCHITECTURE SUMMARY */}
      <div className="p-4 rounded-2xl bg-black/30 border border-white/5 space-y-1.5 text-[11px] text-slate-400 font-mono">
        <div className="font-sans font-bold text-xs text-white uppercase tracking-wider mb-1 flex items-center gap-1.5">
          <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
          <span>Studio Mastering Pipeline</span>
        </div>
        <p>Graph: MediaElementSource &rarr; 5-Band EQ &rarr; LUFS Normalizer &rarr; Peak Limiter &rarr; Master</p>
        <p>EQ Profile: {eqSettings.presetName} (60Hz / 230Hz / 910Hz / 3.6kHz / 12kHz)</p>
        <p>
          Loudness Target:{' '}
          {masterSettings.normalizeVolume
            ? `${masterSettings.normalizationLevel.toUpperCase()} (${
                masterSettings.normalizationLevel === 'quiet'
                  ? '-23'
                  : masterSettings.normalizationLevel === 'loud'
                  ? '-11'
                  : '-14'
              } LUFS)`
            : 'Bypass (Native Dynamic Range)'}
        </p>
        <p>Peak Protection: {masterSettings.limiterEnabled ? '-0.8 dB Soft-Knee Brickwall Limiter' : 'Disabled'}</p>
      </div>
    </div>
  );
};
