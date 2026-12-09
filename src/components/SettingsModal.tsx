import React, { useEffect, useState } from 'react';
import {
  AlertTriangle,
  CheckCircle2,
  Database,
  Globe,
  Loader2,
  RefreshCw,
  Server,
  Trash2,
  Volume2,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { cacheService } from '../services/cacheService';
import { musicApiService } from '../services/musicApiService';
import { AudioQualityTier } from '../types/music';

export const SettingsModal: React.FC = () => {
  const {
    isSettingsModalOpen,
    setIsSettingsModalOpen,
    showToast,
    refreshCachedTracks,
    audioQuality,
    setAudioQuality,
  } = usePlayer();

  const [endpoints, setEndpoints] = useState(musicApiService.getConfig());
  const [customInput, setCustomInput] = useState(endpoints.custom || '');
  const [isTestingEndpoint, setIsTestingEndpoint] = useState(false);
  const [testResult, setTestResult] = useState<{ success: boolean; latencyMs: number; error?: string } | null>(null);

  // Storage cache statistics
  const [cacheStats, setCacheStats] = useState<{ trackCount: number; totalMB: string }>({
    trackCount: 0,
    totalMB: '0.0',
  });
  const [isClearingCache, setIsClearingCache] = useState(false);

  useEffect(() => {
    if (isSettingsModalOpen) {
      const cfg = musicApiService.getConfig();
      setEndpoints(cfg);
      setCustomInput(cfg.custom || '');
      loadCacheStats();
    }
  }, [isSettingsModalOpen]);

  const loadCacheStats = async () => {
    const stats = await cacheService.getCacheUsage();
    setCacheStats({ trackCount: stats.trackCount, totalMB: stats.totalMB });
  };

  if (!isSettingsModalOpen) return null;

  const handleSaveCustomEndpoint = () => {
    musicApiService.setCustomEndpoint(customInput);
    setEndpoints(musicApiService.getConfig());
    showToast('Updated Music API endpoint configuration');
  };

  const handleResetEndpoints = () => {
    musicApiService.resetEndpoints();
    setEndpoints(musicApiService.getConfig());
    setCustomInput('');
    setTestResult(null);
    showToast('Reset endpoints to default mirrors');
  };

  const handleTestEndpoint = async () => {
    setIsTestingEndpoint(true);
    setTestResult(null);
    const targetUrl = customInput.trim() || endpoints.primary;
    const res = await musicApiService.testEndpoint(targetUrl);
    setTestResult(res);
    setIsTestingEndpoint(false);
  };

  const handleClearAllCache = async () => {
    if (!window.confirm('Are you sure you want to delete all offline cached audio tracks?')) {
      return;
    }
    setIsClearingCache(true);
    try {
      await cacheService.clearAllCache();
      await refreshCachedTracks();
      await loadCacheStats();
      showToast('All offline cached audio cleared');
    } catch {
      showToast('Failed to clear cache');
    } finally {
      setIsClearingCache(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/80 backdrop-blur-md transition-opacity"
        onClick={() => setIsSettingsModalOpen(false)}
      />

      {/* Settings Dialog */}
      <div className="relative w-full max-w-md bg-[#121522] border border-white/10 rounded-3xl p-5 shadow-2xl text-slate-200 z-10 max-h-[90vh] overflow-y-auto no-scrollbar animate-in zoom-in-95 duration-150">
        <div className="flex items-center justify-between pb-3 border-b border-white/10">
          <div className="flex items-center gap-2">
            <Server className="w-5 h-5 text-violet-400" />
            <h3 className="text-base font-bold text-white">Settings & Endpoints</h3>
          </div>
          <button
            onClick={() => setIsSettingsModalOpen(false)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white"
            aria-label="Close Settings"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <div className="py-4 space-y-5">
          {/* Section 1: Music API Service Layer Configuration */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold text-white uppercase tracking-wider">
                Music API Service Layer
              </label>
              <button
                onClick={handleResetEndpoints}
                className="text-[11px] text-violet-400 hover:text-violet-300 flex items-center gap-1"
              >
                <RefreshCw className="w-3 h-3" />
                <span>Reset Defaults</span>
              </button>
            </div>
            <p className="text-[11px] text-slate-400 mb-2 leading-relaxed">
              Harmonix uses a built-in JioSaavn upstream bridge plus third-party mirrors with zero API keys required. Strictly enforces full-length tracks (&gt;60s) and blocks 30s previews.
            </p>

            {/* Custom Override Input */}
            <div className="space-y-2">
              <div className="flex gap-2">
                <input
                  type="text"
                  placeholder="https://jiosaavn-api-privatecvc2.vercel.app"
                  value={customInput}
                  onChange={(e) => setCustomInput(e.target.value)}
                  className="flex-1 px-3 py-2 text-xs bg-black/40 border border-white/10 rounded-xl text-white focus:outline-none focus:border-violet-500 font-mono"
                />
                <button
                  onClick={handleSaveCustomEndpoint}
                  className="px-3 py-2 bg-violet-600 hover:bg-violet-500 text-white font-medium text-xs rounded-xl active:scale-95 transition-all"
                >
                  Save
                </button>
              </div>

              {/* Endpoint ping tester */}
              <div className="flex items-center gap-2 pt-1">
                <button
                  onClick={handleTestEndpoint}
                  disabled={isTestingEndpoint}
                  className="px-3 py-1.5 text-xs bg-white/5 hover:bg-white/10 border border-white/10 rounded-lg text-slate-300 flex items-center gap-1.5 active:scale-95 transition-all"
                >
                  {isTestingEndpoint ? (
                    <Loader2 className="w-3.5 h-3.5 animate-spin text-violet-400" />
                  ) : (
                    <Globe className="w-3.5 h-3.5 text-violet-400" />
                  )}
                  <span>{isTestingEndpoint ? 'Testing Ping...' : 'Test Mirror Latency'}</span>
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
                      <>
                        <AlertTriangle className="w-3 h-3" />
                        <span>Offline - will use fallback</span>
                      </>
                    )}
                  </div>
                )}
              </div>

              {/* Mirror Fallback Hierarchy list */}
              <div className="mt-3 bg-black/30 p-2.5 rounded-xl border border-white/5 space-y-1 text-[11px] font-mono text-slate-400">
                <div className="text-[10px] uppercase font-bold text-slate-400 tracking-wider mb-1 font-sans">
                  Active JioSaavn Fallback Hierarchy
                </div>
                {endpoints.custom && (
                  <div className="flex items-center gap-1.5 text-violet-300">
                    <span className="w-1.5 h-1.5 rounded-full bg-violet-400" />
                    <span>Custom: {endpoints.custom}</span>
                  </div>
                )}
                <div className="flex items-center gap-1.5 text-violet-300">
                  <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                  <span>1. {endpoints.primary} (Built-in Direct Bridge · Always On)</span>
                </div>
                {endpoints.fallbacks.map((fb, idx) => (
                  <div key={fb} className="flex items-center gap-1.5 pl-3 text-slate-400">
                    <span>{idx + 2}. {fb} (3rd-Party Mirror)</span>
                  </div>
                ))}
                <div className="flex items-center gap-1.5 pl-3 text-emerald-400">
                  <span>{endpoints.fallbacks.length + 2}. Curated Full-Length Catalog (Offline Safe)</span>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Storage & Cache Management */}
          <div className="pt-3 border-t border-white/10">
            <div className="flex items-center gap-2 mb-1.5">
              <Database className="w-4 h-4 text-violet-400" />
              <label className="text-xs font-semibold text-white uppercase tracking-wider">
                Offline Cache Storage
              </label>
            </div>
            <p className="text-[11px] text-slate-400 mb-3">
              Audio streams and album metadata are stored locally in IndexedDB for full offline playback.
            </p>

            <div className="bg-black/30 p-3 rounded-xl border border-white/5 flex items-center justify-between">
              <div>
                <p className="text-xs font-semibold text-white">
                  {cacheStats.trackCount} Tracks Cached
                </p>
                <p className="text-[11px] font-mono text-violet-300">
                  {cacheStats.totalMB} MB Storage Consumed
                </p>
              </div>

              <button
                onClick={handleClearAllCache}
                disabled={isClearingCache || cacheStats.trackCount === 0}
                className="px-3 py-1.5 bg-rose-600/20 hover:bg-rose-600/30 text-rose-300 border border-rose-500/30 text-xs font-medium rounded-xl flex items-center gap-1.5 disabled:opacity-40 disabled:cursor-not-allowed transition-all"
              >
                <Trash2 className="w-3.5 h-3.5" />
                <span>Clear Cache</span>
              </button>
            </div>
          </div>

          {/* Section 3: Audio Streaming Bitrate Quality */}
          <div className="pt-3 border-t border-white/10">
            <div className="flex items-center gap-2 mb-2">
              <Volume2 className="w-4 h-4 text-violet-400" />
              <label className="text-xs font-semibold text-white uppercase tracking-wider">
                Audio Stream Quality
              </label>
            </div>
            <div className="grid grid-cols-3 gap-2">
              {(
                [
                  { id: '160k', label: '160 kbps AAC' },
                  { id: '320k', label: '320 kbps High' },
                  { id: 'lossless', label: 'Max Master' },
                ] as { id: AudioQualityTier; label: string }[]
              ).map((quality) => {
                const active = audioQuality === quality.id;
                return (
                  <button
                    key={quality.id}
                    onClick={() => setAudioQuality(quality.id)}
                    className={`py-2 px-2 text-center rounded-xl border text-[11px] font-medium transition-all ${
                      active
                        ? 'bg-violet-950/80 text-violet-300 border-violet-500/50 font-bold'
                        : 'bg-white/5 text-slate-400 border-white/5 hover:text-white'
                    }`}
                  >
                    {quality.label}
                  </button>
                );
              })}
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};
