import React from 'react';
import {
  Check,
  Download,
  Heart,
  ListMusic,
  Loader2,
  Pause,
  Play,
  SkipBack,
  SkipForward,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';

export const MiniPlayer: React.FC = () => {
  const {
    view,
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
    setIsQueueOpen,
    priorityQueue,
    seekTo,
  } = usePlayer();

  // Hide mini-player when inside Play Together room view (bottom bar is also hidden)
  if (!currentTrack || view === 'play-together') return null;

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
      className="fixed bottom-16 left-0 right-0 z-20 bg-white/85 dark:bg-[#150620]/90 backdrop-blur-2xl border-t border-[#B2EBF2] dark:border-white/10 shadow-[0_-8px_24px_rgba(0,0,0,0.12)] dark:shadow-[0_-8px_28px_rgba(0,0,0,0.65)] cursor-pointer select-none transition-all group"
    >
      {/* Top Scrubber Bar */}
      <div
        onClick={handleScrubberClick}
        className="w-full h-1 bg-[#B2EBF2]/60 dark:bg-white/10 relative overflow-hidden group-hover:h-1.5 transition-all"
        title="Tap to scrub"
      >
        <div
          className="h-full bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:via-[#a855f7] dark:to-[#22d3ee] relative transition-[width] duration-150"
          style={{ width: `${progressPercent}%` }}
        />
      </div>

      <div className="h-14 px-3 flex items-center justify-between gap-2 max-w-5xl mx-auto">
        <div className="flex items-center gap-3 min-w-0 flex-1">
          <div className="relative w-10 h-10 rounded-xl overflow-hidden shrink-0 border border-[#B2EBF2] dark:border-white/15 bg-black/10 dark:bg-white/5">
            <img
              src={currentTrack.artwork}
              alt={currentTrack.title}
              referrerPolicy="no-referrer"
              className="w-full h-full object-cover transition-transform group-hover:scale-105"
            />
            {isPlaying && (
              <div className="absolute inset-0 bg-black/20 flex items-center justify-center">
                <span className="w-1.5 h-1.5 rounded-full bg-[#26c6da] dark:bg-[#d946ef] animate-ping" />
              </div>
            )}
          </div>

          <div className="min-w-0 flex-1">
            <h4 className="text-xs font-bold text-[#004D40] dark:text-white truncate leading-tight">
              {currentTrack.title}
            </h4>
            <p className="text-[11px] text-[#004D40]/70 dark:text-white/60 truncate leading-tight mt-0.5">
              {currentTrack.artist}
            </p>
          </div>
        </div>

        {/* Like Button (auto-downloads offline) */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            toggleFavorite(currentTrack);
          }}
          className="min-h-[44px] min-w-[36px] flex items-center justify-center text-[#004D40]/60 dark:text-white/60 hover:text-rose-500 transition-colors active:scale-90"
          aria-label={isLiked ? 'Unlike song' : 'Like song'}
        >
          <Heart className={`w-4 h-4 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
        </button>

        {/* Download Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            cacheTrackOffline(currentTrack);
          }}
          className="min-h-[44px] min-w-[36px] flex items-center justify-center text-[#004D40]/60 dark:text-white/60 hover:text-[#26c6da] dark:hover:text-[#d946ef] transition-colors active:scale-90"
          aria-label="Download for offline playback"
        >
          {isCurrentlyCaching ? (
            <div className="flex items-center gap-1">
              <Loader2 className="w-4 h-4 animate-spin text-[#26c6da] dark:text-[#d946ef]" />
              {cachingProgress > 0 && <span className="text-[9px] font-mono">{cachingProgress}%</span>}
            </div>
          ) : isCached ? (
            <span className="w-5 h-5 rounded-full bg-[#26c6da]/20 dark:bg-[#d946ef]/25 border border-[#26c6da] dark:border-[#d946ef] flex items-center justify-center">
              <Check className="w-3 h-3 text-[#004D40] dark:text-[#d946ef] stroke-[2.5]" />
            </span>
          ) : (
            <Download className="w-4 h-4" />
          )}
        </button>

        {/* Queue Drawer Button */}
        <button
          onClick={(e) => {
            e.stopPropagation();
            setIsQueueOpen(true);
          }}
          className="relative min-h-[44px] min-w-[36px] flex items-center justify-center text-[#004D40]/70 dark:text-white/75 hover:text-[#26c6da] dark:hover:text-[#d946ef] transition-colors active:scale-90"
          aria-label="Open Playback Queue"
          title="Open Queue"
        >
          <ListMusic className="w-4 h-4" />
          {priorityQueue.length > 0 && (
            <span className="absolute top-2 right-1 min-w-[14px] h-[14px] px-0.5 rounded-full bg-[#26c6da] dark:bg-[#d946ef] text-white text-[9px] font-bold flex items-center justify-center font-mono tabular-nums">
              {priorityQueue.length}
            </span>
          )}
        </button>

        {/* Playback Controls */}
        <div className="flex items-center gap-1 shrink-0">
          <button
            onClick={(e) => {
              e.stopPropagation();
              prevTrack();
            }}
            className="min-h-[44px] min-w-[36px] flex items-center justify-center text-[#004D40]/80 dark:text-white/80 hover:text-[#004D40] dark:hover:text-white transition-colors active:scale-90"
            aria-label="Previous track"
          >
            <SkipBack className="w-4 h-4" />
          </button>

          <button
            onClick={(e) => {
              e.stopPropagation();
              togglePlayPause();
            }}
            className="w-9 h-9 rounded-full bg-gradient-to-tr from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white flex items-center justify-center shadow-lg hover:scale-105 active:scale-95 transition-transform"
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
            className="min-h-[44px] min-w-[36px] flex items-center justify-center text-[#004D40]/80 dark:text-white/80 hover:text-[#004D40] dark:hover:text-white transition-colors active:scale-90"
            aria-label="Next track"
          >
            <SkipForward className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
