import React, { useEffect, useRef, useState } from 'react';
import {
  AudioLines,
  Check,
  ChevronDown,
  Download,
  Flame,
  Heart,
  ListMusic,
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
    theme,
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
    setIsQueueOpen,
    priorityQueue,
    getUpcomingNextTrack,
    eqSettings,
    updateEq,
    applyEqPreset,
    resetAudioToBypass,
    masterSettings,
    updateMasterSettings,
    audioQuality,
    setAudioQuality,
    openQrShareForTrack,
  } = usePlayer();

  const [activeAudioTab, setActiveAudioTab] = useState<'eq' | 'mastering'>('eq');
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
        const rawVal = isPlaying ? (freqData[i * 2] + freqData[i * 2 + 1]) / 2 : 10;
        const normalized = Math.min(1, rawVal / 255);
        const barHeight = Math.max(4, normalized * height);

        const gradient = ctx.createLinearGradient(0, height, 0, height - barHeight);
        if (theme === 'dark') {
          gradient.addColorStop(0, '#d946ef');
          gradient.addColorStop(0.5, '#a855f7');
          gradient.addColorStop(1, '#22d3ee');
        } else {
          gradient.addColorStop(0, '#004D40');
          gradient.addColorStop(0.5, '#26c6da');
          gradient.addColorStop(1, '#E5C16C');
        }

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
  }, [isFullScreenPlayerOpen, isPlaying, theme]);

  if (!isFullScreenPlayerOpen || !currentTrack) return null;

  const isLiked = likedTrackIds.has(currentTrack.id);
  const isCached = cachedTrackIds.has(currentTrack.id);
  const isCurrentlyCaching = cachingTrackId === currentTrack.id;
  const dspActive = audioEngine.isDspGraphActive();

  const eqBands: {
    key: 'band60' | 'band230' | 'band910' | 'band3600' | 'band8000' | 'band14000';
    label: string;
    freq: string;
  }[] = [
    { key: 'band60', label: 'Sub-Bass', freq: '60 Hz' },
    { key: 'band230', label: 'Warmth', freq: '230 Hz' },
    { key: 'band910', label: 'Vocals', freq: '910 Hz' },
    { key: 'band3600', label: 'Presence', freq: '3.6 kHz' },
    { key: 'band8000', label: 'Brilliance', freq: '8 kHz' },
    { key: 'band14000', label: 'Air', freq: '14 kHz' },
  ];

  const qualityLabel =
    audioQuality === '160k' ? '160 KBPS AAC' : audioQuality === 'lossless' ? 'MAX MASTER' : '320 KBPS AAC';

  return (
    <div className="fixed inset-0 z-50 bg-[#E0F7F9]/98 dark:bg-[#0f0518]/98 backdrop-blur-2xl flex flex-col justify-between overflow-y-auto no-scrollbar text-[#004D40] dark:text-white">
      {/* Top Header Bar */}
      <div className="sticky top-0 z-10 px-4 py-3 flex items-center justify-between border-b border-[#B2EBF2] dark:border-white/10 bg-white/70 dark:bg-[#0f0518]/80 backdrop-blur-xl">
        <button
          onClick={() => setIsFullScreenPlayerOpen(false)}
          className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors active:scale-95"
          aria-label="Dismiss Player"
        >
          <ChevronDown className="w-6 h-6" />
        </button>

        <div className="text-center">
          <p className="text-[10px] uppercase tracking-widest text-[#26c6da] dark:text-[#d946ef] font-bold">
            PLAYING IN HI-FI STEREO
          </p>
          <h3 className="text-xs font-semibold opacity-85 truncate max-w-[200px]">
            {currentTrack.album}
          </h3>
        </div>

        <div className="flex items-center gap-1">
          <button
            onClick={() => setIsQueueOpen(true)}
            className="relative min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors active:scale-95"
            aria-label="Open Queue"
            title="View & Edit Queue"
          >
            <ListMusic className="w-5 h-5" />
            {priorityQueue.length > 0 && (
              <span className="absolute top-2 right-1.5 min-w-[15px] h-[15px] px-1 rounded-full bg-[#26c6da] dark:bg-[#d946ef] text-white text-[9px] font-bold flex items-center justify-center font-mono tabular-nums">
                {priorityQueue.length}
              </span>
            )}
          </button>
          <button
            onClick={() => openQrShareForTrack(currentTrack)}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10 transition-colors active:scale-95"
            aria-label="Share QR"
            title="Share Track QR"
          >
            <Share2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      <div className="px-5 py-4 max-w-lg mx-auto w-full flex-1 flex flex-col justify-around">
        {/* Album Artwork */}
        <div className="relative my-2 mx-auto w-64 h-64 sm:w-72 sm:h-72 aspect-square">
          <div
            className="absolute inset-0 rounded-3xl filter blur-2xl opacity-45 scale-95"
            style={{
              backgroundImage: `url(${currentTrack.artwork})`,
              backgroundSize: 'cover',
            }}
          />
          <img
            src={currentTrack.artwork}
            alt={currentTrack.title}
            referrerPolicy="no-referrer"
            className="relative w-full h-full object-cover rounded-3xl shadow-2xl border border-[#B2EBF2] dark:border-white/15"
          />

          <div className="absolute top-3 right-3 px-2.5 py-1 bg-black/65 backdrop-blur-md border border-[#22d3ee]/40 rounded-full flex items-center gap-1.5 shadow-lg">
            <AudioLines className="w-3 h-3 text-[#22d3ee]" />
            <span className="text-[10px] font-bold text-white uppercase tracking-wider font-mono">
              {qualityLabel}
            </span>
          </div>
        </div>

        {/* Visualizer Canvas */}
        <div className="w-full h-10 px-4 my-1 flex items-center justify-center">
          <canvas ref={canvasRef} width={280} height={36} className="w-full max-w-xs h-9 opacity-90" />
        </div>

        {/* Track Title, Artist & Actions */}
        <div className="flex items-center justify-between mt-1 mb-2">
          <div className="min-w-0 flex-1 pr-2">
            <h1 className="text-lg sm:text-xl font-extrabold truncate leading-snug">
              {currentTrack.title}
            </h1>
            <p className="text-sm opacity-70 truncate mt-0.5">{currentTrack.artist}</p>
          </div>

          <div className="flex items-center gap-1 shrink-0">
            <button
              onClick={() => cacheTrackOffline(currentTrack)}
              className="min-h-[44px] min-w-[40px] flex items-center justify-center opacity-80 hover:opacity-100 transition-colors active:scale-95"
              aria-label="Download for offline"
            >
              {isCurrentlyCaching ? (
                <div className="flex items-center gap-1 text-[#26c6da] dark:text-[#d946ef]">
                  <Loader2 className="w-5 h-5 animate-spin" />
                  <span className="text-[10px] font-mono tabular-nums">{cachingProgress}%</span>
                </div>
              ) : isCached ? (
                <span className="w-6 h-6 rounded-full bg-[#26c6da]/20 dark:bg-[#d946ef]/25 border border-[#26c6da] dark:border-[#d946ef] flex items-center justify-center">
                  <Check className="w-3.5 h-3.5 stroke-[2.5]" />
                </span>
              ) : (
                <Download className="w-5 h-5" />
              )}
            </button>

            <button
              onClick={() => toggleFavorite(currentTrack)}
              className="min-h-[44px] min-w-[40px] flex items-center justify-center hover:text-rose-500 transition-colors active:scale-95"
              aria-label="Like song"
            >
              <Heart className={`w-5 h-5 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
            </button>
          </div>
        </div>

        {/* Scrubber */}
        <div className="my-2">
          <input
            type="range"
            min={0}
            max={duration || 100}
            value={currentTime}
            onChange={(e) => seekTo(parseFloat(e.target.value))}
            className="w-full cursor-pointer"
            aria-label="Audio scrubber"
          />
          <div className="flex justify-between text-[11px] opacity-70 font-mono tabular-nums mt-1">
            <span>{formatTime(currentTime)}</span>
            <span>{formatTime(duration)}</span>
          </div>
        </div>

        {/* Playback Controls */}
        <div className="flex items-center justify-between px-2 my-2">
          <button
            onClick={toggleShuffle}
            className={`relative min-h-[44px] min-w-[44px] flex flex-col items-center justify-center transition-colors active:scale-90 ${
              isShuffled ? 'text-[#26c6da] dark:text-[#d946ef]' : 'opacity-65 hover:opacity-100'
            }`}
            aria-label={isShuffled ? 'Shuffle On' : 'Shuffle Off'}
            title={isShuffled ? 'Shuffle On (Fisher-Yates)' : 'Shuffle Off'}
          >
            <Shuffle className="w-5 h-5" />
            {isShuffled && <span className="w-1 h-1 rounded-full bg-current mt-1" />}
          </button>

          <button
            onClick={prevTrack}
            className="min-h-[44px] min-w-[44px] flex items-center justify-center hover:scale-105 active:scale-90 transition-transform"
            aria-label="Previous track"
          >
            <SkipBack className="w-6 h-6" />
          </button>

          <button
            onClick={togglePlayPause}
            className="w-16 h-16 rounded-full bg-gradient-to-tr from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white flex items-center justify-center shadow-xl hover:scale-105 active:scale-95 transition-transform"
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
            className="min-h-[44px] min-w-[44px] flex items-center justify-center hover:scale-105 active:scale-90 transition-transform"
            aria-label="Next track"
          >
            <SkipForward className="w-6 h-6" />
          </button>

          <button
            onClick={cycleRepeatMode}
            className={`relative min-h-[44px] min-w-[44px] flex flex-col items-center justify-center transition-colors active:scale-90 ${
              repeatMode !== 'off' ? 'text-[#26c6da] dark:text-[#d946ef]' : 'opacity-65 hover:opacity-100'
            }`}
            aria-label="Cycle repeat mode"
          >
            {repeatMode === 'one' ? <Repeat1 className="w-5 h-5" /> : <Repeat className="w-5 h-5" />}
            {repeatMode !== 'off' && <span className="w-1 h-1 rounded-full bg-current mt-1" />}
          </button>
        </div>

        {/* Volume Slider */}
        <div className="flex items-center gap-3 px-3 py-1 my-1">
          <button
            onClick={toggleMute}
            className="min-h-[44px] min-w-[32px] flex items-center justify-center opacity-75 hover:opacity-100"
            aria-label={isMuted ? 'Unmute' : 'Mute'}
          >
            {isMuted || volume === 0 ? (
              <VolumeX className="w-4 h-4 text-rose-500" />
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
            className="w-full cursor-pointer"
            aria-label="Volume slider"
          />
        </div>

        {/* Up Next & Queue Bar */}
        {(() => {
          const nextUp = getUpcomingNextTrack();
          return (
            <button
              onClick={() => setIsQueueOpen(true)}
              className="mt-2 w-full px-3.5 py-2.5 rounded-2xl border border-[#B2EBF2] dark:border-white/10 bg-white/60 dark:bg-white/5 hover:bg-white/85 dark:hover:bg-white/10 flex items-center justify-between gap-3 text-left transition-colors"
            >
              <div className="flex items-center gap-2.5 min-w-0 flex-1">
                <ListMusic className="w-4 h-4 text-[#00897B] dark:text-[#22d3ee] shrink-0" />
                <div className="min-w-0 flex-1">
                  <span className="text-[10px] font-bold uppercase tracking-wider opacity-65 block">
                    {priorityQueue.length > 0 ? `Next in Queue (${priorityQueue.length} queued)` : 'Up Next'}
                  </span>
                  <span className="text-xs font-semibold truncate block">
                    {nextUp ? `${nextUp.title} · ${nextUp.artist}` : 'Open Queue'}
                  </span>
                </div>
              </div>
              <span className="text-[11px] font-bold text-[#00897B] dark:text-[#d946ef] shrink-0">
                Queue
              </span>
            </button>
          );
        })()}

        {/* 6-Band EQ & Mastering Rack */}
        <div className="mt-4 rounded-3xl p-4 shadow-lg border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 backdrop-blur-md">
          <div className="flex items-center justify-between pb-3 border-b border-[#B2EBF2] dark:border-white/10 gap-2">
            <div className="flex items-center gap-2">
              <button
                onClick={() => setActiveAudioTab('eq')}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
                  activeAudioTab === 'eq'
                    ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white shadow-md'
                    : 'bg-black/5 dark:bg-white/5 opacity-70 hover:opacity-100'
                }`}
              >
                6-BAND EQ
              </button>
              <button
                onClick={() => setActiveAudioTab('mastering')}
                className={`px-3 py-1.5 text-xs font-bold rounded-xl transition-all ${
                  activeAudioTab === 'mastering'
                    ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white shadow-md'
                    : 'bg-black/5 dark:bg-white/5 opacity-70 hover:opacity-100'
                }`}
              >
                MASTERING
              </button>
            </div>

            <span className="text-[10px] font-mono px-2.5 py-1 rounded-full flex items-center gap-1 shrink-0 bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 border border-emerald-500/30">
              <ShieldCheck className="w-3 h-3" />
              <span>{dspActive ? 'DSP Active' : 'Hardware Bypass'}</span>
            </span>
          </div>

          {activeAudioTab === 'eq' ? (
            <div className="pt-3 space-y-3">
              <div className="flex items-center justify-between gap-2">
                <span className="text-[11px] font-bold opacity-70 uppercase tracking-wider">
                  Presets
                </span>
                <button
                  onClick={resetAudioToBypass}
                  className="text-[11px] font-semibold opacity-75 hover:opacity-100 flex items-center gap-1"
                >
                  <RotateCcw className="w-3 h-3" />
                  <span>Reset (Bypass)</span>
                </button>
              </div>

              <div className="flex flex-wrap gap-1.5 pb-1">
                {STUDIO_EQ_PRESETS.map((p) => (
                  <button
                    key={p.name}
                    onClick={() => applyEqPreset(p.name)}
                    className={`px-2.5 py-1.5 text-[11px] rounded-xl font-semibold transition-all ${
                      eqSettings.presetName === p.name
                        ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white shadow-sm'
                        : 'bg-black/5 dark:bg-white/10 opacity-75 hover:opacity-100'
                    }`}
                  >
                    {p.name}
                  </button>
                ))}
              </div>

              <div className="space-y-2.5 pt-1">
                {eqBands.map((band) => {
                  const val = eqSettings[band.key];
                  return (
                    <div key={band.key}>
                      <div className="flex justify-between text-xs mb-1">
                        <span className="font-semibold">
                          {band.label}{' '}
                          <span className="opacity-60 font-mono text-[10px]">({band.freq})</span>
                        </span>
                        <span className="font-mono tabular-nums font-bold text-[#00897B] dark:text-[#22d3ee]">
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
                        className="w-full cursor-pointer"
                      />
                    </div>
                  );
                })}
              </div>
            </div>
          ) : (
            <div className="pt-3 space-y-3.5">
              {/* Bitrate Tier */}
              <div>
                <label className="text-[11px] font-bold opacity-70 uppercase tracking-wider block mb-2">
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
                          ? 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white border-transparent shadow-md'
                          : 'bg-black/5 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10'
                      }`}
                    >
                      <span className="text-xs font-bold block">{tier.label}</span>
                      <span className="text-[10px] opacity-85 block mt-0.5">{tier.sub}</span>
                    </button>
                  ))}
                </div>
              </div>

              {/* Tube Saturation */}
              <div className="p-3 rounded-2xl bg-black/5 dark:bg-black/30 border border-[#B2EBF2] dark:border-white/10 flex items-center justify-between">
                <div className="flex items-center gap-2.5">
                  <Flame className="w-4 h-4 text-[#E5C16C] dark:text-[#d946ef]" />
                  <div>
                    <p className="text-xs font-bold">Warm Tube Saturation</p>
                    <p className="text-[11px] opacity-70">Analog 2nd-order harmonic warmth</p>
                  </div>
                </div>
                <button
                  onClick={() => updateMasterSettings({ tubeSaturation: !masterSettings.tubeSaturation })}
                  className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
                    masterSettings.tubeSaturation
                      ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white'
                      : 'bg-black/10 dark:bg-white/10 opacity-70'
                  }`}
                >
                  {masterSettings.tubeSaturation ? 'ON' : 'OFF'}
                </button>
              </div>

              {/* Sub-Bass & Treble Exciters */}
              <div className="p-3 rounded-2xl bg-black/5 dark:bg-black/30 border border-[#B2EBF2] dark:border-white/10 space-y-2.5">
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-bold">Sub-Bass Exciter (48 Hz)</span>
                    <span className="font-mono font-bold">{masterSettings.subBassExciter}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={masterSettings.subBassExciter}
                    onChange={(e) => updateMasterSettings({ subBassExciter: parseInt(e.target.value, 10) })}
                    className="w-full cursor-pointer"
                  />
                </div>
                <div>
                  <div className="flex justify-between text-xs mb-1">
                    <span className="font-bold">Treble Air Exciter (10.5 kHz)</span>
                    <span className="font-mono font-bold">{masterSettings.trebleExciter}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={masterSettings.trebleExciter}
                    onChange={(e) => updateMasterSettings({ trebleExciter: parseInt(e.target.value, 10) })}
                    className="w-full cursor-pointer"
                  />
                </div>
              </div>

              {/* Volume Normalization */}
              <div className="p-3 rounded-2xl bg-black/5 dark:bg-black/30 border border-[#B2EBF2] dark:border-white/10 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <p className="text-xs font-bold">LUFS Volume Normalization</p>
                    <p className="text-[11px] opacity-70">Matches loudness with anti-clip headroom</p>
                  </div>
                  <button
                    onClick={() => updateMasterSettings({ normalizeVolume: !masterSettings.normalizeVolume })}
                    className={`px-3 py-1 rounded-full text-[11px] font-bold transition-all ${
                      masterSettings.normalizeVolume
                        ? 'bg-emerald-600 text-white'
                        : 'bg-black/10 dark:bg-white/10 opacity-70'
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
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
