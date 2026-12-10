import React, { useEffect, useState } from 'react';
import { Download, Play, Trash2, WifiOff } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { getAllDownloadedSongs, offlineCache } from '../services/offlineCache';
import { Track } from '../types/music';
import { SongActionMenu } from './SongActionMenu';

export const DownloadsTab: React.FC = () => {
  const { currentTrack, playTrack, cachedTrackIds, refreshCachedTracks, showToast } = usePlayer();
  const [tracks, setTracks] = useState<Track[]>([]);
  const [usageMB, setUsageMB] = useState('0.0');

  useEffect(() => {
    const load = async () => {
      const list = await getAllDownloadedSongs();
      const usage = await offlineCache.getCacheUsage();
      setTracks(list);
      setUsageMB(usage.totalMB);
    };
    load();
  }, [cachedTrackIds]);

  return (
    <div className="pb-36 pt-3 px-4 max-w-4xl mx-auto space-y-5">
      <div className="rounded-3xl p-5 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 backdrop-blur-md flex flex-wrap items-center justify-between gap-4">
        <div className="flex items-center gap-3.5">
          <div className="w-12 h-12 rounded-2xl bg-[#26c6da]/15 dark:bg-[#d946ef]/20 border border-[#26c6da]/30 dark:border-[#d946ef]/30 flex items-center justify-center text-[#00796B] dark:text-[#d946ef]">
            <WifiOff className="w-6 h-6" />
          </div>
          <div>
            <h1 className="text-lg font-black tracking-tight">Offline Downloads</h1>
            <p className="text-xs opacity-70">
              {tracks.length} tracks in HarmonixDB · {usageMB} MB cached
            </p>
          </div>
        </div>

        {tracks.length > 0 && (
          <button
            onClick={() => playTrack(tracks[0], tracks)}
            className="px-4 py-2.5 rounded-xl bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white text-xs font-bold flex items-center gap-1.5 shadow"
          >
            <Play className="w-3.5 h-3.5 fill-white" />
            <span>Play Offline</span>
          </button>
        )}
      </div>

      {tracks.length === 0 ? (
        <div className="py-16 text-center space-y-2 opacity-70">
          <Download className="w-10 h-10 mx-auto opacity-50" />
          <p className="text-sm font-bold">No offline downloads yet</p>
          <p className="text-xs max-w-xs mx-auto opacity-75">
            Tap Like or Download on any song to store full audio inside IndexedDB for zero-network playback.
          </p>
        </div>
      ) : (
        <div className="rounded-3xl p-3 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 divide-y divide-[#B2EBF2]/50 dark:divide-white/10">
          {tracks.map((track, idx) => {
            const isCurrent = currentTrack?.id === track.id;
            return (
              <div
                key={track.id}
                onClick={() => playTrack(track, tracks)}
                className="py-2.5 px-2 flex items-center justify-between gap-3 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 rounded-xl"
              >
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="text-xs font-mono opacity-55 w-5 text-center">{idx + 1}</span>
                  <img
                    src={track.artwork}
                    alt={track.title}
                    referrerPolicy="no-referrer"
                    className="w-11 h-11 rounded-xl object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-1.5">
                      <h4
                        className={`text-xs font-bold truncate ${
                          isCurrent ? 'text-[#26c6da] dark:text-[#d946ef]' : ''
                        }`}
                      >
                        {track.title}
                      </h4>
                      <span className="px-1.5 py-0.5 rounded text-[9px] font-mono bg-emerald-500/15 text-emerald-700 dark:text-emerald-300 shrink-0">
                        OFFLINE
                      </span>
                    </div>
                    <p className="text-[11px] opacity-65 truncate">{track.artist}</p>
                  </div>
                </div>

                <div className="flex items-center gap-1 shrink-0">
                  <button
                    onClick={async (e) => {
                      e.stopPropagation();
                      await offlineCache.deleteCachedSong(track.id);
                      await refreshCachedTracks();
                      showToast(`Removed "${track.title}" from Downloads`);
                    }}
                    className="min-h-[40px] min-w-[36px] flex items-center justify-center text-rose-500 hover:bg-rose-500/10 rounded-xl"
                    aria-label="Delete download"
                  >
                    <Trash2 className="w-4 h-4" />
                  </button>
                  <SongActionMenu track={track} />
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
};
