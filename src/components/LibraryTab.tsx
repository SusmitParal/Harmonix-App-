import React, { useEffect, useState } from 'react';
import {
  Download,
  FolderPlus,
  Globe,
  Heart,
  ListMusic,
  ListPlus,
  Lock,
  Play,
  Plus,
  Shuffle,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { cacheService } from '../services/cacheService';
import { CURATED_CATALOG } from '../services/musicApiService';
import { Playlist, Track } from '../types/music';
import { SongActionMenu } from './SongActionMenu';

export const LibraryTab: React.FC = () => {
  const {
    currentTrack,
    playTrack,
    shufflePlayTracks,
    likedTrackIds,
    toggleFavorite,
    cachedTrackIds,
    refreshCachedTracks,
    playlists,
    createPlaylist,
    deletePlaylist,
    removeTrackFromPlaylist,
    knownTracks,
    setView,
    showToast,
  } = usePlayer();

  const [activeSegment, setActiveSegment] = useState<'liked' | 'cached' | 'playlists'>('liked');
  const [cachedTracks, setCachedTracks] = useState<Track[]>([]);
  const [cacheSizeMB, setCacheSizeMB] = useState('0.0');

  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistDesc, setNewPlaylistDesc] = useState('');

  useEffect(() => {
    const loadCached = async () => {
      const tracks = await cacheService.getAllCachedTracks();
      const usage = await cacheService.getCacheUsage();
      setCachedTracks(tracks);
      setCacheSizeMB(usage.totalMB);
    };
    loadCached();
  }, [cachedTrackIds]);

  const allKnownTracksMap = new Map<string, Track>(knownTracks);
  CURATED_CATALOG.forEach((t) => allKnownTracksMap.set(t.id, t));
  cachedTracks.forEach((t) => allKnownTracksMap.set(t.id, t));

  const likedTracks: Track[] = Array.from(likedTrackIds)
    .map((id) => allKnownTracksMap.get(id))
    .filter((t): t is Track => Boolean(t));

  const handleCreatePlaylistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    createPlaylist(newPlaylistName.trim(), newPlaylistDesc.trim());
    setNewPlaylistName('');
    setNewPlaylistDesc('');
    setIsCreatingPlaylist(false);
  };

  const resolvePlaylistTracks = (pl: Playlist): Track[] => {
    if (pl.tracks && pl.tracks.length > 0) return pl.tracks;
    return pl.trackIds
      .map((id) => allKnownTracksMap.get(id))
      .filter((t): t is Track => Boolean(t));
  };

  return (
    <div className="pb-36 pt-3 px-4 max-w-5xl mx-auto space-y-5">
      <div className="space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-xl font-black tracking-tight">Your Library</h2>
          {activeSegment === 'playlists' && (
            <div className="flex items-center gap-2">
              <button
                onClick={() => setView('generator')}
                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[#26c6da]/40 dark:border-[#d946ef]/40 bg-[#26c6da]/10 dark:bg-[#d946ef]/15 flex items-center gap-1"
              >
                <ListPlus className="w-3.5 h-3.5" />
                <span>Generator</span>
              </button>
              <button
                onClick={() => setIsCreatingPlaylist(true)}
                className="px-3 py-1.5 bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white font-bold text-xs rounded-xl flex items-center gap-1 shadow"
              >
                <Plus className="w-4 h-4" />
                <span>New</span>
              </button>
            </div>
          )}
        </div>

        {/* 3-Tab Segmented Selector */}
        <div className="grid grid-cols-3 p-1 rounded-2xl border bg-white/70 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10">
          <button
            onClick={() => setActiveSegment('liked')}
            className={`min-h-[44px] py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              activeSegment === 'liked'
                ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white shadow'
                : 'opacity-70 hover:opacity-100'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>Liked ({likedTracks.length})</span>
          </button>

          <button
            onClick={() => setActiveSegment('cached')}
            className={`min-h-[44px] py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              activeSegment === 'cached'
                ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white shadow'
                : 'opacity-70 hover:opacity-100'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Offline ({cachedTracks.length})</span>
          </button>

          <button
            onClick={() => setActiveSegment('playlists')}
            className={`min-h-[44px] py-2 text-xs font-bold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              activeSegment === 'playlists'
                ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white shadow'
                : 'opacity-70 hover:opacity-100'
            }`}
          >
            <ListMusic className="w-3.5 h-3.5" />
            <span>Playlists ({playlists.length})</span>
          </button>
        </div>
      </div>

      {/* VIEW 1: LIKED SONGS */}
      {activeSegment === 'liked' && (
        <div className="space-y-4">
          {likedTracks.length > 0 && (
            <div className="flex items-center justify-between gap-2 pb-2 border-b border-[#B2EBF2] dark:border-white/10">
              <span className="text-xs opacity-70 font-mono">
                {likedTracks.length} Liked Tracks (Auto-cached offline)
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => shufflePlayTracks(likedTracks, 'Liked Songs')}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[#26c6da]/40 dark:border-[#d946ef]/40 bg-[#26c6da]/10 dark:bg-[#d946ef]/15 flex items-center gap-1.5"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Shuffle</span>
                </button>
                <button
                  onClick={() => playTrack(likedTracks[0], likedTracks, 0, 'Liked Songs')}
                  className="px-3.5 py-1.5 bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Play All</span>
                </button>
              </div>
            </div>
          )}

          {likedTracks.length === 0 ? (
            <div className="py-16 text-center opacity-70 space-y-2">
              <Heart className="w-10 h-10 mx-auto opacity-45" />
              <p className="text-sm font-bold">No liked songs yet</p>
              <p className="text-xs max-w-xs mx-auto opacity-75">
                Tap Like on any song to bookmark it and cache it automatically for offline listening.
              </p>
            </div>
          ) : (
            <div className="rounded-3xl p-2 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 divide-y divide-[#B2EBF2]/50 dark:divide-white/10">
              {likedTracks.map((track, idx) => {
                const isCurrent = currentTrack?.id === track.id;
                return (
                  <div
                    key={track.id}
                    onClick={() => playTrack(track, likedTracks, 0, 'Liked Songs')}
                    className="py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-black/5 dark:hover:bg-white/5 rounded-2xl cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="text-xs font-mono opacity-55 w-4 text-center shrink-0">{idx + 1}</span>
                      <img src={track.artwork} alt={track.title} className="w-11 h-11 rounded-xl object-cover shrink-0" />
                      <div className="min-w-0 flex-1">
                        <h4
                          className={`text-xs sm:text-sm font-bold truncate ${
                            isCurrent ? 'text-[#26c6da] dark:text-[#d946ef]' : ''
                          }`}
                        >
                          {track.title}
                        </h4>
                        <p className="text-[11px] opacity-65 truncate mt-0.5">{track.artist}</p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(track);
                        }}
                        className="min-h-[40px] min-w-[36px] flex items-center justify-center text-rose-500"
                        aria-label="Unlike"
                      >
                        <Heart className="w-4 h-4 fill-rose-500" />
                      </button>
                      <SongActionMenu track={track} />
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: OFFLINE */}
      {activeSegment === 'cached' && (
        <div className="space-y-4">
          <div className="rounded-2xl p-4 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-[#26c6da]/15 dark:bg-[#d946ef]/20 flex items-center justify-center text-[#00796B] dark:text-[#d946ef]">
                <WifiOff className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold">HarmonixDB Offline Storage</h4>
                <p className="text-[11px] opacity-70">
                  {cachedTracks.length} tracks ({cacheSizeMB} MB) · Zero internet needed
                </p>
              </div>
            </div>

            {cachedTracks.length > 0 && (
              <div className="flex items-center gap-2">
                <button
                  onClick={() => shufflePlayTracks(cachedTracks, 'Offline Downloads')}
                  className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[#26c6da]/40 dark:border-[#d946ef]/40 bg-[#26c6da]/10 dark:bg-[#d946ef]/15 flex items-center gap-1.5"
                >
                  <Shuffle className="w-3.5 h-3.5" />
                  <span>Shuffle</span>
                </button>
                <button
                  onClick={() => playTrack(cachedTracks[0], cachedTracks, 0, 'Offline Downloads')}
                  className="px-3.5 py-1.5 bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white text-xs font-bold rounded-xl flex items-center gap-1.5 shadow"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Play Offline</span>
                </button>
              </div>
            )}
          </div>

          {cachedTracks.length === 0 ? (
            <div className="py-16 text-center opacity-70 space-y-2">
              <Download className="w-10 h-10 mx-auto opacity-45" />
              <p className="text-sm font-bold">No offline tracks yet</p>
            </div>
          ) : (
            <div className="rounded-3xl p-2 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 divide-y divide-[#B2EBF2]/50 dark:divide-white/10">
              {cachedTracks.map((track, idx) => (
                <div
                  key={track.id}
                  onClick={() => playTrack(track, cachedTracks)}
                  className="py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-black/5 dark:hover:bg-white/5 rounded-2xl cursor-pointer"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="text-xs font-mono opacity-55 w-4 text-center">{idx + 1}</span>
                    <img src={track.artwork} alt={track.title} className="w-11 h-11 rounded-xl object-cover shrink-0" />
                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs sm:text-sm font-bold truncate">{track.title}</h4>
                      <p className="text-[11px] opacity-65 truncate">{track.artist}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      onClick={async (e) => {
                        e.stopPropagation();
                        await cacheService.removeCachedTrack(track.id);
                        await refreshCachedTracks();
                        showToast(`Removed "${track.title}" from offline storage`);
                      }}
                      className="min-h-[40px] min-w-[36px] flex items-center justify-center text-rose-500"
                      title="Delete offline track"
                    >
                      <Trash2 className="w-4 h-4" />
                    </button>
                    <SongActionMenu track={track} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: SAVED PLAYLISTS */}
      {activeSegment === 'playlists' && (
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          {playlists.map((pl) => {
            const count = pl.tracks?.length || pl.trackIds.length;
            return (
              <div
                key={pl.id}
                onClick={() => setSelectedPlaylist(pl)}
                className="p-4 rounded-2xl border bg-white/75 hover:bg-white dark:bg-white/5 dark:hover:bg-white/10 border-[#B2EBF2] dark:border-white/10 transition-all cursor-pointer flex items-center gap-3 group"
              >
                <img
                  src={pl.coverImage}
                  alt={pl.name}
                  className="w-14 h-14 rounded-xl object-cover shrink-0 group-hover:scale-105 transition-transform"
                />
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1.5">
                    <h4 className="text-sm font-extrabold truncate">{pl.name}</h4>
                    {pl.isPublic === false ? (
                      <Lock className="w-3 h-3 text-amber-500 shrink-0" />
                    ) : (
                      <Globe className="w-3 h-3 text-[#26c6da] dark:text-[#22d3ee] shrink-0" />
                    )}
                  </div>
                  <p className="text-xs opacity-65 truncate mt-0.5">{pl.description || `${count} tracks`}</p>
                  <p className="text-[11px] font-mono text-[#00897B] dark:text-[#22d3ee] mt-1">
                    {count} tracks · {pl.isPublic === false ? 'Private' : 'Public'}
                  </p>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Create Playlist Modal */}
      {isCreatingPlaylist && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-md" onClick={() => setIsCreatingPlaylist(false)} />
          <form
            onSubmit={handleCreatePlaylistSubmit}
            className="relative w-full max-w-sm rounded-3xl p-5 shadow-2xl z-10 border bg-white dark:bg-[#140722] border-[#B2EBF2] dark:border-white/15 text-[#004D40] dark:text-white"
          >
            <div className="flex items-center justify-between pb-3 border-b border-[#B2EBF2] dark:border-white/10">
              <h3 className="text-sm font-bold flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-[#26c6da] dark:text-[#d946ef]" />
                <span>Create New Playlist</span>
              </h3>
              <button type="button" onClick={() => setIsCreatingPlaylist(false)}>
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 space-y-3">
              <input
                type="text"
                required
                placeholder="Playlist Name"
                value={newPlaylistName}
                onChange={(e) => setNewPlaylistName(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl text-xs border bg-[#E0F7F9]/60 dark:bg-black/40 border-[#B2EBF2] dark:border-white/15 focus:outline-none"
              />
              <input
                type="text"
                placeholder="Description (Optional)"
                value={newPlaylistDesc}
                onChange={(e) => setNewPlaylistDesc(e.target.value)}
                className="w-full px-3 py-2.5 rounded-xl text-xs border bg-[#E0F7F9]/60 dark:bg-black/40 border-[#B2EBF2] dark:border-white/15 focus:outline-none"
              />
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <button type="button" onClick={() => setIsCreatingPlaylist(false)} className="px-3 py-2 text-xs opacity-70">
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white font-bold text-xs rounded-xl shadow"
              >
                Create Playlist
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Playlist Detail Modal */}
      {selectedPlaylist && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-md" onClick={() => setSelectedPlaylist(null)} />
          <div className="relative w-full max-w-lg rounded-3xl p-5 shadow-2xl z-10 max-h-[85vh] flex flex-col border bg-white dark:bg-[#140722] border-[#B2EBF2] dark:border-white/15 text-[#004D40] dark:text-white">
            <div className="flex items-center justify-between pb-3 border-b border-[#B2EBF2] dark:border-white/10">
              <div className="flex items-center gap-3 min-w-0">
                <img src={selectedPlaylist.coverImage} alt={selectedPlaylist.name} className="w-12 h-12 rounded-xl object-cover" />
                <div className="min-w-0">
                  <h3 className="text-sm font-extrabold truncate">{selectedPlaylist.name}</h3>
                  <p className="text-xs opacity-65 truncate">{selectedPlaylist.description}</p>
                </div>
              </div>
              <button onClick={() => setSelectedPlaylist(null)} className="min-h-[40px] min-w-[40px] flex items-center justify-center">
                <X className="w-5 h-5" />
              </button>
            </div>

            {(() => {
              const tracks = resolvePlaylistTracks(selectedPlaylist);
              return (
                <>
                  <div className="py-3 flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2">
                      <button
                        onClick={() => {
                          if (tracks.length > 0) {
                            playTrack(tracks[0], tracks, 0, selectedPlaylist.name);
                            setSelectedPlaylist(null);
                          }
                        }}
                        disabled={tracks.length === 0}
                        className="px-4 py-2 bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white font-bold text-xs rounded-xl flex items-center gap-1.5 disabled:opacity-40"
                      >
                        <Play className="w-3.5 h-3.5 fill-white" />
                        <span>Play All ({tracks.length})</span>
                      </button>

                      <button
                        onClick={() => {
                          if (tracks.length > 0) {
                            shufflePlayTracks(tracks, selectedPlaylist.name);
                            setSelectedPlaylist(null);
                          }
                        }}
                        disabled={tracks.length === 0}
                        className="px-3.5 py-2 rounded-xl text-xs font-bold border border-[#26c6da]/40 dark:border-[#d946ef]/40 bg-[#26c6da]/10 dark:bg-[#d946ef]/15 flex items-center gap-1.5 disabled:opacity-40"
                      >
                        <Shuffle className="w-3.5 h-3.5" />
                        <span>Shuffle</span>
                      </button>
                    </div>

                    <button
                      onClick={() => {
                        deletePlaylist(selectedPlaylist.id);
                        setSelectedPlaylist(null);
                      }}
                      className="px-3 py-2 text-xs font-bold text-rose-500 hover:bg-rose-500/10 rounded-xl"
                    >
                      Delete Playlist
                    </button>
                  </div>

                  <div className="overflow-y-auto no-scrollbar flex-1 divide-y divide-[#B2EBF2]/50 dark:divide-white/10">
                    {tracks.length === 0 ? (
                      <div className="py-8 text-center text-xs opacity-65">No tracks in this playlist yet.</div>
                    ) : (
                      tracks.map((track, idx) => (
                        <div
                          key={`${track.id}_${idx}`}
                          onClick={() => {
                            playTrack(track, tracks, 0, selectedPlaylist.name);
                            setSelectedPlaylist(null);
                          }}
                          className="py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-black/5 dark:hover:bg-white/5 rounded-xl cursor-pointer"
                        >
                          <div className="flex items-center gap-3 min-w-0 flex-1">
                            <span className="text-xs font-mono opacity-55">{idx + 1}</span>
                            <div className="min-w-0 flex-1">
                              <h4 className="text-xs font-bold truncate">{track.title}</h4>
                              <p className="text-[11px] opacity-65 truncate">{track.artist}</p>
                            </div>
                          </div>
                          <button
                            onClick={(e) => {
                              e.stopPropagation();
                              removeTrackFromPlaylist(selectedPlaylist.id, track.id);
                            }}
                            className="p-2 text-rose-500"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))
                    )}
                  </div>
                </>
              );
            })()}
          </div>
        </div>
      )}
    </div>
  );
};
