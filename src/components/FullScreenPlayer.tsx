import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Check,
  ChevronDown,
  Download,
  Heart,
  Loader2,
  Pause,
  Play,
  Repeat,
  Repeat1,
  RotateCcw,
  Share2,
  ShieldCheck,
  Shuffle,
  SkipBack,
  SkipForward,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { audioEngine, STUDIO_EQ_PRESETS } from '../services/audioEngine';
import { AudioQualityTier, NormalizationLevel } from '../types/music';

export const FullScreenPlayer: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    togglePlayPause,
    seekTo,
    nextTrack,
    prevTrack,
    volume,
    setVolume,
    isMuted,
    toggleMute,
    repeatMode,
    cycleRepeatMode,
    isShuffled,
    toggleShuffle,
    likedTrackIds,
    toggleFavorite,
    cachedTrackIds,
    cachingTrackId,
    cachingProgress,
    cacheTrackOffline,
    isFullScreenPlayerOpen,
    setIsFullScreenPlayerOpen,
    eqSettings,
    updateEq,
    applyEqPreset,
    masterSettings,
    updateMasterSettings,
    audioQuality,
    setAudioQuality,
    setIsQrModalOpen,
  } = usePlayer();

  const [activeAudioTab, setActiveAudioTab] = useState<'eq' | 'quality'>('eq');
  const canvasRef = useRef<HTMLCanvasElement | null>(null);

  const formatTime = (secs: number) => {
    if (!Number.isFinite(secs) || secs < 0) return '0:00';
    const m = Math.floor(secs / 60);
    const s = Math.floor(secs % 60);
    return `${m}:${s < 10 ? '0' : ''}${s}`;
  };

  useEffect(() => {
    if (!isFullScreenPlayerOpen) return;

    let animId: number;
    const canvas = canvasRef.current;
    if (!canvas) return;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    const freqData = new Uint8Array(64);

    const render = () => {
      animId = requestAnimationFrame(render);
      audioEngine.getFrequencyData(freqData);

      const width = canvas.width;
      const height = canvas.height;
      ctx.clearRect(0, 0, width, height);

      const barWidth = width / 32 - 2;
      let x = 0;

      for (let i = 0; i < 32; i++) {
        const rawVal = isPlaying ? (freqData[i * 2] + freqData[i * 2 + 1]) / 2 : 8;
        const normalized = Math.min(1, rawVal / 255);
        const barHeight = Math.max(4, normalized * height);

        const gradient = ctx.createLinearGradient(0, height, 0, height - barHeight);
        gradient.addColorStop(0, '#7c3aed');
        gradient.addColorStop(0.5, '#a855f7');
        gradient.addColorStop(1, '#c084fc');

        ctx.fillStyle = gradient;
        ctx.beginPath();
        ctx.roundRect(x, height - barHeight, Math.max(2, barWidth), barHeight, [2, 2, 0, 0]);
        ctx.fill();

        x += barWidth + 2;
      }
    };

    render();

    return () => {
      cancelAnimationFrame(animId);
    };
  }, [isFullScreenPlayerOpen, isPlaying]);

  if (!isFullScreenPlayerOpen || !currentTrack) return null;

  const isLiked = likedTrackIds.has(currentTrack.id);
  const isCached = cachedTrackIds.has(currentTrack.id);
  const isCurrentlyCaching = cachingTrackId === currentTrack.id;

  const eqBands: {
    key: 'band60' | 'band230' | 'band910' | 'band3600' | 'band12000';
    label: string;
    freq: string;
  }[] = [
    { key: 'band60', label: 'Sub-Bass', freq: '60 Hz' },
    { key: 'band230', label: 'Warmth', freq: '230 Hz' },
    { key: 'band910', label: 'Vocals', freq: '910 Hz' },
    { key: 'band3600', label: 'Clarity', freq: '3.6 kHz' },
    { key: 'band12000', label: 'Air', freq: '12 kHz' },
  ];

  const qualityLabel =
    audioQuality === '160k' ? '160 KBPS AAC' : audioQuality === 'lossless' ? 'MAX MASTER' : '320 KBPS AAC';

  return (
    <div className="fixed inset-0 z-50 bg-[#0a0c12]/98 backdrop-blur-2xl flex flex-col justify-between overflow-y-auto no-scrollbar animate-in fade-in duration-200">
      {/* Top Header Bar */}
      <div className="sticky top-0 z-10 px-4 py-3 flex items-center justify-between border-b border-white/5 bg-[#0a0c12]/90 backdrop-blur-md">
        <button
          onClick={() => setIsFullScreenPlayerOpen(false)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-300 hover:text-white transition-colors active:scale-95"
          aria-label="Dismiss Player"
        >
          <ChevronDown className="w-6 h-6" />
        </button>

        <div className="text-center">
          <p className="text-[10px] uppercase tracking-widest text-violet-400 font-semibold">
            PLAYING FROM HARMONIX
          </p>
          <h3 className="text-xs font-medium text-slate-200 truncate max-w-[200px]">
            {currentTrack.album}
          </h3>
        </div>

        <button
          onClick={() => setIsQrModalOpen(true)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-300 hover:text-white transition-colors active:scale-95"
          aria-label="Share QR"
          title="Share Track QR"
        >
          <Share2 className="w-4 h-4" />
        </button>
      </div>

      <div className="px-5 py-4 max-w-lg mx-auto w-full flex-1 flex flex-col justify-around">
        {/* Album Artwork with Ambient Glow */}
        <div className="relative my-2 mx-auto w-64 h-64 sm:w-72 sm:h-72 aspect-square">
          <div
            className="absolute inset-0 rounded-2xl filter blur-2xl opacity-40 scale-95 transition-opacity"
            style={{
              backgroundImage: `url(${currentTrack.artwork})`,
              backgroundSize: 'cover',
            }}
          />
          <img
            src={currentTrack.artwork}
            alt={currentTrack.title}
            referrerPolicy="no-referrer"
            className="relative w-full h-full object-cover rounded-2xl shadow-2xl border border-white/10"
          />

          {/* Audio Bitrate Indicator overlay badge */}
          <div className="absolute top-3 right-3 px-2.5 py-1 bg-black/65 backdrop-blur-md border border-violet-400/40 rounded-full flex items-center gap-1.5 shadow-lg">
            <AudioLines className="w-3 h-3 text-violet-400" />
            <span className="text-[10px] font-bold text-violet-200 uppercase tracking-wider font-mono">
              {qualityLabel}
            </span>
          </div>
        </div>

        {/* Live Visualizer Canvas */}
        <div className="w-full h-10 px-4 my-1 flex items-center justify-center">
          <canvas
            ref={canvasRef}
            width={280}
            height={36}
            className="w-full max-w-xs h-9 opacity-85"
          />
        </div>

        {/* Track Title, Artist, and Secondary Actions */}
        <div className="flex items-center justify-between mt-1 mb-2">
          <div className="min-w-0 flex-1 pr-2">
            <h1 className="text-lg sm:text-xl font-bold text-white truncate leading-snug">
              {currentTrack.title}
            </h1>
            <p className="text-sm text-slate-400 truncate mt-0.5">
              {currentTrack.artist}
            </p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => cacheTrackOffline(currentTrack)}
              className="min-h-[44px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-violet-400 transition-colors active:scale-95"
              aria-label="Download for offline"
              title={isCached ? 'Saved offline' : 'Download track offline'}
            >
              {isCurrentlyCaching ? (
                <div className="flex items-center gap-1 text-violet-400">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span className="text-[10px] font-mono tabular-nums">{cachingProgress}%</span>
                </div>
              ) : isCached ? (
                <span className="w-6 h-6 rounded-full bg-violet-900/80 border border-violet-400 flex items-center justify-center">
                  <Check className="w-3.5 h-3.5 text-violet-200 stroke-[2.5]" />
                </span>
              ) : (
                <Download className="w-5 h-5" />
              )}
            </button>

            <button
              onClick={() => toggleFavorite(currentTrack)}
              className="min-h-[44px] min-w-[40px] flex items-center justify-center text-slate-400 hover:text-rose-400 transition-colors active:scale-95"
              aria-label="Like song"
            >
              <Heart
                className={`w-5 h-5 ${
                  isLiked ? 'fill-rose-500 text-rose-500' : 'text-slate-400'
                }`}
              />
            </button>
          </div>
        </div>

        {/* Scrubber Progress Slider */}
        <div className="my-2">
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={currentTime}
            onChange={(e) => seekTo(parseFloat(e.target.value))}
            className="w-full accent-violet-500 cursor-pointer"
            aria-label="Audio scrubber"
          />
          <div className="flex justify-between text-[11px] text-slate-400 font-mono tabular-nums mt-1">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Playback Controls */}
        <div className="flex items-center justify-between px-2 my-2">
          <button
            onClick={toggleShuffle}
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center transition-colors active:scale-90 ${
              isShuffled ? 'text-violet-400 font-bold' : 'text-slate-400 hover:text-white'
            }`}
            aria-label="Toggle Shuffle"
          >
            <Shuffle className="w-5 h-5" />
          </button>

          <button
            onClick={prevTrack}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-200 hover:text-white transition-transform active:scale-90"
            aria-label="Previous track"
          >
            <SkipBack className="w-6 h-6" />
          </button>

          <button
            onClick={togglePlayPause}
            className="w-16 h-16 rounded-full bg-gradient-to-tr from-violet-600 via-purple-500 to-indigo-500 text-white flex items-center justify-center shadow-xl shadow-violet-900/50 hover:scale-105 active:scale-95 transition-transform"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause className="w-7 h-7 fill-white text-white" />
            ) : (
              <Play className="w-7 h-7 fill-white text-white ml-1" />
            )}
          </button>

          <button
            onClick={nextTrack}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-200 hover:text-white transition-transform active:scale-90"
            aria-label="Next track"
          >
            <SkipForward className="w-6 h-6" />
          </button>

          <button
            onClick={cycleRepeatMode}
            className={`min-h-[44px] min-w-[44px] flex items-center justify-center transition-colors active:scale-90 ${
              repeatMode !== 'off' ? 'text-violet-400 font-bold' : 'text-slate-400 hover:text-white'
            }`}
            aria-label="Cycle repeat mode"
          >
            {repeatMode === 'one' ? (
              <Repeat1 className="w-5 h-5" />
            ) : (
              <Repeat className="w-5 h-5" />
            )}
          </button>
        </div>

        {/* Volume Bar */}
        <div className="flex items-center gap-3 px-3 py-1 my-1">
          <button
            onClick={toggleMute}
            className="min-h-[44px] min-w-[32px] flex items-center justify-center text-slate-400 hover:text-white transition-colors"
            aria-label={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-4 h-4 text-rose-400" />
            ) : (
              <Volume2 className="w-4 h-4" />
            )}
          </button>

          <input
            type="range"
            min={0}
            max={1}
            step={0.01}
            value={isMuted ? 0 : volume}
            onChange={(e) => setVolume(parseFloat(e.target.value))}
            className="w-full accent-violet-500 cursor-pointer"
            aria-label="Volume slider"
          />
        </div>

        {/* STUDIO AUDIO ENGINE (5-BAND EQ & QUALITY / NORMALIZATION) */}
        <div className="mt-4 pt-3 border-t border-white/10 bg-[#0e111a] rounded-2xl p-4 shadow-lg border">
          <div className="flex items-center justify-between pb-3 border-b border-white/5 gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveAudioTab('eq')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  activeAudioTab === 'eq'
                    ? 'bg-violet-600 text-white shadow-md shadow-violet-900/50'
                    : 'text-slate-400 hover:text-white bg-white/5'
                }`}
              >
                5-BAND EQ
              </button>
              <button
                onClick={() => setActiveAudioTab('quality')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-lg transition-all ${
                  activeAudioTab === 'quality'
                    ? 'bg-violet-600 text-white shadow-md shadow-violet-900/50'
                    : 'text-slate-400 hover:text-white bg-white/5'
                }`}
              >
                AUDIO QUALITY
              </button>
            </div>

            <span className="text-[10px] font-mono text-emerald-400 bg-emerald-950/60 border border-emerald-800/40 px-2 py-0.5 rounded-full flex items-center gap-1 shrink-0">
              <ShieldCheck className="w-3 h-3" />
              <span>Hi-Fi Mastering</span>
            </span>
          </div>

          {activeAudioTab === 'eq' ? (
            <div className="pt-3 space-y-3">
              {/* Presets Header + Reset */}
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-medium text-slate-400 uppercase tracking-wider">
                  Sound Profile Presets
                </span>
                <button
                  onClick={() => applyEqPreset('Flat')}
                  className="text-[11px] text-slate-400 hover:text-white flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset</span>
                </button>
              </div>

              {/* EQ Quick Presets */}
              <div className="flex flex-wrap gap-1.5 pb-1">
                {STUDIO_EQ_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    onClick={() => applyEqPreset(p.name)}
                    className={`px-2.5 py-1.5 text-[11px] rounded-lg transition-all ${
                      eqSettings.presetName === p.name
                        ? 'bg-violet-600 text-white font-semibold shadow-sm'
                        : 'bg-white/5 text-slate-300 hover:bg-white/10'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>

              {/* 5 Frequency Bands */}
              <div className="space-y-2.5 pt-1">
                {eqBands.map((band) => {
                  const val = eqSettings[band.key];
                  return (
                    <div key={band.key}>
                      <div className="flex justify-between text-xs text-slate-300 mb-1">
                        <span>
                          {band.label}{' '}
                          <span className="text-slate-500 font-mono text-[10px]">({band.freq})</span>
                        </span>
                        <span className="font-mono tabular-nums text-violet-400">
                          {val > 0 ? `+${val.toFixed(1)}` : val.toFixed(1)} dB
                        </span>
                      </div>
                      <input
                        type="range"
                        min={-12}
                        max={12}
                        step={0.5}
                        value={val}
                        onChange={(e) =>
                          updateEq({
                            ...eqSettings,
                            [band.key]: parseFloat(e.target.value),
                            presetName: 'Custom',
                          })
                        }
                        className="w-full accent-violet-500 cursor-pointer"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            /* Audio Quality & Normalization Controls */
            <div className="pt-3 space-y-4">
              {/* Streaming Quality Selector */}
              <div>
                <label className="text-[11px] font-medium text-slate-400 uppercase tracking-wider block mb-2">
                  Streaming Bitrate Tier
                </label>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: '160k', label: 'High', sub: '160 kbps AAC' },
                      { id: '320k', label: 'Very High', sub: '320 kbps AAC' },
                      { id: 'lossless', label: 'Max Master', sub: '320+ Studio' },
                    ] as { id: AudioQualityTier; label: string; sub: string }[]
                  ).map((tier) => (
                    <button
                      key={tier.id}
                      onClick={() => setAudioQuality(tier.id)}
                      className={`py-2 px-2 rounded-xl border text-center transition-all ${
                        audioQuality === tier.id
                          ? 'bg-gradient-to-r from-violet-600 to-purple-600 text-white border-violet-400 shadow-md'
                          : 'bg-white/5 text-slate-300 border-white/5 hover:border-violet-500/30'
                      }`}
                    >
                      <span className="text-xs font-bold block">{tier.label}</span>
                      <span className="text-[10px] opacity-80 block mt-0.5">{tier.sub}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Volume Normalization Toggle & Level */}
              <div className="p-3 rounded-xl bg-black/30 border border-white/5 space-y-2.5">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-semibold text-white">Volume Normalization</p>
                    <p className="text-[11px] text-slate-400">
                      Balances loudness across all tracks (LUFS leveling)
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
                  <div className="grid grid-cols-3 gap-1.5 pt-1">
                    {(['quiet', 'normal', 'loud'] as NormalizationLevel[]).map((lvl) => (
                      <button
                        key={lvl}
                        onClick={() => updateMasterSettings({ normalizationLevel: lvl })}
                        className={`py-1.5 rounded-lg text-[11px] font-semibold capitalize border transition-all ${
                          masterSettings.normalizationLevel === lvl
                            ? 'bg-violet-600 text-white border-violet-400'
                            : 'bg-white/5 text-slate-400 border-white/5 hover:text-white'
                        }`}
                      >
                        {lvl}
                      </button>
                    ))}
                  </div>
                )}
              </div>

              {/* Anti-Clip Peak Limiter Toggle */}
              <div className="p-3 rounded-xl bg-black/30 border border-white/5 flex items-center justify-between">
                <div>
                  <p className="text-xs font-semibold text-white">Anti-Clip Peak Limiter</p>
                  <p className="text-[11px] text-slate-400">
                    Prevents distortion when bass or treble EQ is boosted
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
