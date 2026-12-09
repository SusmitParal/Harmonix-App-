import React from 'react';
import {
  Check,
  Download,
  Heart,
  Loader2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export const MiniPlayer: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    currentTime,
    duration,
    togglePlayPause,
    nextTrack,
    prevTrack,
    likedTrackIds,
    toggleFavorite,
    cachedTrackIds,
    cachingTrackId,
    cachingProgress,
    cacheTrackOffline,
    setIsFullScreenPlayerOpen,
    seekTo,
  } = usePlayer();

  if (!currentTrack) return null;

  const isLiked = likedTrackIds.has(currentTrack.id);
  const isCached = cachedTrackIds.has(currentTrack.id);
  const isCurrentlyCaching = cachingTrackId === currentTrack.id;

  const progressPercent = duration > 0 ? Math.min(100, Math.max(0, (currentTime / duration) * 100)) : 0;

  const handleScrubberClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const clickX = e.clientX - rect.left;
    const ratio = Math.max(0, Math.min(1, clickX / rect.width));
    seekTo(ratio * duration);
  };

  return (
    <div
      onClick={() => setIsFullScreenPlayerOpen(true)}
      className="fixed bottom-16 left-0 right-0 z-20 bg-[#121520]/95 backdrop-blur-xl border-t border-violet-500/10 shadow-[0_-8px_24px_rgba(0,0,0,0.5)] cursor-pointer select-none transition-all group"
    >
      {/* Thin purple progress scrubber bar along the top edge */}
      <div
        onClick={handleScrubberClick}
        className="w-full h-1 bg-white/10 relative overflow-hidden group-hover:h-1.5 transition-all"
        title="Tap to scrub"
      >
        <div
          className="h-full bg-gradient-to-r from-violet-600 via-purple-500 to-indigo-400 relative transition-[width] duration-150 shadow-[0_0_8px_rgba(168,85,247,0.8)]"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="h-14 px-3 flex items-center justify-between gap-2 max-w-5xl mx-auto">
        {/* Track thumbnail and Title / Subtitle */}
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="relative w-10 h-10 rounded-lg overflow-hidden shrink-0 border border-white/10 bg-slate-800">
            <img
              src={currentTrack.artwork}
              alt={currentTrack.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform group-hover:scale-105"
            />
            {isPlaying && (
              <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                <span className="w-1.5 h-1.5 rounded-full bg-violet-400 animate-ping" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-semibold text-white truncate leading-tight">
              {currentTrack.title}
            </h4>
            <p className="text-[11px] text-slate-400 truncate leading-tight mt-0.5">
              {currentTrack.artist}
            </p>
          </div>
        </div>

        {/* Favorite Heart Toggle */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleFavorite(currentTrack);
          }}
          className="min-h-[44px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-400 transition-colors active:scale-90"
          aria-label={isLiked ? 'Unlike song' : 'Like song'}
          title={isLiked ? 'In your Liked Songs' : 'Add to Liked Songs'}
        >
          <Heart
            className={`w-4 h-4 ${
              isLiked ? 'fill-rose-500 text-rose-500' : 'text-slate-400'
            }`}
          />
        </button>

        {/* Download / Cache Icon Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            cacheTrackOffline(currentTrack);
          }}
          className="min-h-[44px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-violet-400 transition-colors active:scale-90"
          aria-label="Cache for offline playback"
          title={isCached ? 'Downloaded offline' : 'Download for offline playback'}
        >
          {isCurrentlyCaching ? (
            <div className="flex items-center gap-1">
              <Loader2 className="w-4 h-4 text-violet-400 animate-spin" />
              {cachingProgress > 0 && (
                <span className="text-[9px] font-mono text-violet-300">{cachingProgress}%</span>
              )}
            </div>
          ) : isCached ? (
            <span className="w-5 h-5 rounded-full bg-violet-900/60 border border-violet-400/50 flex items-center justify-center">
              <Check className="w-3 h-3 text-violet-300 stroke-[2.5]" />
            </span>
          ) : (
            <Download className="w-4 h-4" />
          )}
        </button>

        {/* Previous, Play/Pause, Next Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              prevTrack();
            }}
            className="min-h-[44px] min-w-[36px] flex items-center justify-center text-slate-300 hover:text-white transition-colors active:scale-90"
            aria-label="Previous track"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              togglePlayPause();
            }}
            className="w-8 h-8 rounded-full bg-gradient-to-tr from-violet-600 to-purple-500 text-white flex items-center justify-center shadow-md shadow-violet-900/50 hover:scale-105 active:scale-95 transition-transform"
            aria-label={isPlaying ? 'Pause' : 'Play'}
          >
            {isPlaying ? (
              <Pause className="w-4 h-4 fill-white text-white" />
            ) : (
              <Play className="w-4 h-4 fill-white text-white ml-0.5" />
            )}
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              nextTrack();
            }}
            className="min-h-[44px] min-w-[36px] flex items-center justify-center text-slate-300 hover:text-white transition-colors active:scale-90"
            aria-label="Next track"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
