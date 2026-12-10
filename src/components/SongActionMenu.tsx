import React, { useState } from 'react';
import {
  Check,
  Download,
  Heart,
  ListEnd,
  ListMusic,
  ListPlus,
  MoreVertical,
  Play,
  QrCode,
  SkipForward,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { Track } from '../types/music';

interface SongActionMenuProps {
  track: Track;
}

export const SongActionMenu: React.FC<SongActionMenuProps> = ({ track }) => {
  const {
    playNext,
    addToQueue,
    cacheTrackOffline,
    cachedTrackIds,
    likedTrackIds,
    toggleFavorite,
    playlists,
    addTrackToPlaylist,
    openQrShareForTrack,
    setIsQueueOpen,
    priorityQueue,
  } = usePlayer();

  const [isOpen, setIsOpen] = useState(false);
  const [showPlaylistPicker, setShowPlaylistPicker] = useState(false);

  const isLiked = likedTrackIds.has(track.id);
  const isCached = cachedTrackIds.has(track.id);

  return (
    <>
      <button
        type="button"
        onClick={(e) => {
          e.stopPropagation();
          setIsOpen(true);
          setShowPlaylistPicker(false);
        }}
        className="min-h-[40px] min-w-[36px] flex items-center justify-center rounded-xl text-[#004D40]/60 dark:text-white/60 hover:text-[#004D40] dark:hover:text-white hover:bg-black/5 dark:hover:bg-white/10 transition-colors"
        aria-label={`More options for ${track.title}`}
      >
        <MoreVertical className="w-4 h-4" />
      </button>

      {isOpen && (
        <div
          className="fixed inset-0 z-[75] flex items-end sm:items-center justify-center p-0 sm:p-4"
          onClick={(e) => {
            e.stopPropagation();
            setIsOpen(false);
          }}
        >
          <div className="fixed inset-0 bg-black/70 backdrop-blur-sm" />

          <div
            onClick={(e) => e.stopPropagation()}
            className="relative w-full sm:max-w-sm rounded-t-3xl sm:rounded-3xl p-5 shadow-2xl z-10 border bg-white dark:bg-[#160824] border-[#B2EBF2] dark:border-white/15 text-[#004D40] dark:text-white"
          >
            <div className="flex items-center justify-between gap-3 pb-3 border-b border-[#B2EBF2] dark:border-white/10">
              <div className="flex items-center gap-3 min-w-0">
                <img
                  src={track.artwork}
                  alt={track.title}
                  referrerPolicy="no-referrer"
                  className="w-11 h-11 rounded-xl object-cover shrink-0"
                />
                <div className="min-w-0">
                  <h4 className="text-sm font-bold truncate">{track.title}</h4>
                  <p className="text-xs opacity-70 truncate">{track.artist}</p>
                </div>
              </div>
              <button
                type="button"
                onClick={() => setIsOpen(false)}
                className="p-2 rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            {!showPlaylistPicker ? (
              <div className="pt-3 space-y-1">
                <button
                  type="button"
                  onClick={() => {
                    addToQueue(track);
                    setIsOpen(false);
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-3 rounded-xl text-xs font-semibold hover:bg-[#E0F7F9] dark:hover:bg-white/10 transition-colors text-left"
                >
                  <span className="flex items-center gap-3">
                    <ListEnd className="w-4 h-4 text-[#26c6da] dark:text-[#22d3ee]" />
                    <span>Add to Queue</span>
                  </span>
                  <span className="text-[10px] opacity-60">End of Next in Queue</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    playNext(track);
                    setIsOpen(false);
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-3 rounded-xl text-xs font-semibold hover:bg-[#E0F7F9] dark:hover:bg-white/10 transition-colors text-left"
                >
                  <span className="flex items-center gap-3">
                    <SkipForward className="w-4 h-4 text-[#26c6da] dark:text-[#d946ef]" />
                    <span>Play Next</span>
                  </span>
                  <span className="text-[10px] opacity-60">Immediately next</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    setIsQueueOpen(true);
                  }}
                  className="w-full flex items-center justify-between gap-3 px-3 py-3 rounded-xl text-xs font-semibold hover:bg-[#E0F7F9] dark:hover:bg-white/10 transition-colors text-left"
                >
                  <span className="flex items-center gap-3">
                    <ListMusic className="w-4 h-4 text-[#00897B] dark:text-[#22d3ee]" />
                    <span>Open Queue</span>
                  </span>
                  {priorityQueue.length > 0 && (
                    <span className="text-[10px] font-mono opacity-75">{priorityQueue.length} queued</span>
                  )}
                </button>

                <button
                  type="button"
                  onClick={() => {
                    toggleFavorite(track);
                    setIsOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-xs font-semibold hover:bg-[#E0F7F9] dark:hover:bg-white/10 transition-colors text-left"
                >
                  <Heart className={`w-4 h-4 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
                  <span>{isLiked ? 'Remove from Liked Songs' : 'Like & Save Offline'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    cacheTrackOffline(track);
                    setIsOpen(false);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-xs font-semibold hover:bg-[#E0F7F9] dark:hover:bg-white/10 transition-colors text-left"
                >
                  {isCached ? (
                    <Check className="w-4 h-4 text-emerald-500" />
                  ) : (
                    <Download className="w-4 h-4 text-[#26c6da] dark:text-[#d946ef]" />
                  )}
                  <span>{isCached ? 'Remove Offline Download' : 'Download for Offline'}</span>
                </button>

                <button
                  type="button"
                  onClick={() => setShowPlaylistPicker(true)}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-xs font-semibold hover:bg-[#E0F7F9] dark:hover:bg-white/10 transition-colors text-left"
                >
                  <ListPlus className="w-4 h-4 text-[#26c6da] dark:text-[#22d3ee]" />
                  <span>Add to Playlist</span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    setIsOpen(false);
                    openQrShareForTrack(track);
                  }}
                  className="w-full flex items-center gap-3 px-3 py-3 rounded-xl text-xs font-semibold hover:bg-[#E0F7F9] dark:hover:bg-white/10 transition-colors text-left"
                >
                  <QrCode className="w-4 h-4 text-[#26c6da] dark:text-[#d946ef]" />
                  <span>Share Track QR</span>
                </button>
              </div>
            ) : (
              <div className="pt-3 space-y-2 max-h-60 overflow-y-auto">
                <div className="flex items-center justify-between text-xs font-bold opacity-75 px-1">
                  <span>Choose a Playlist</span>
                  <button
                    type="button"
                    onClick={() => setShowPlaylistPicker(false)}
                    className="text-[#26c6da] dark:text-[#d946ef]"
                  >
                    Back
                  </button>
                </div>
                {playlists.map((pl) => (
                  <button
                    key={pl.id}
                    type="button"
                    onClick={() => {
                      addTrackToPlaylist(pl.id, track);
                      setIsOpen(false);
                    }}
                    className="w-full flex items-center justify-between px-3 py-2.5 rounded-xl text-xs font-semibold hover:bg-[#E0F7F9] dark:hover:bg-white/10 transition-colors text-left"
                  >
                    <span className="truncate">{pl.name}</span>
                    <Play className="w-3.5 h-3.5 opacity-50" />
                  </button>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </>
  );
};
