import React, { useEffect, useState } from 'react';
import {
  Download,
  FolderPlus,
  Heart,
  ListMusic,
  Play,
  Plus,
  Trash2,
  WifiOff,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { cacheService } from '../services/cacheService';
import { CURATED_CATALOG } from '../services/musicApiService';
import { Playlist, Track } from '../types/music';

export const LibraryTab: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    playTrack,
    likedTrackIds,
    toggleFavorite,
    cachedTrackIds,
    cacheTrackOffline,
    refreshCachedTracks,
    playlists,
    createPlaylist,
    removeTrackFromPlaylist,
    showToast,
  } = usePlayer();

  const [activeSegment, setActiveSegment] = useState<'liked' | 'cached' | 'playlists'>('liked');
  const [cachedTracks, setCachedTracks] = useState<Track[]>([]);
  const [cacheSizeMB, setCacheSizeMB] = useState('0.0');

  // Playlist view & creation state
  const [selectedPlaylist, setSelectedPlaylist] = useState<Playlist | null>(null);
  const [isCreatingPlaylist, setIsCreatingPlaylist] = useState(false);
  const [newPlaylistName, setNewPlaylistName] = useState('');
  const [newPlaylistDesc, setNewPlaylistDesc] = useState('');

  // Load cached tracks from IndexedDB
  useEffect(() => {
    const loadCached = async () => {
      const tracks = await cacheService.getAllCachedTracks();
      const usage = await cacheService.getCacheUsage();
      setCachedTracks(tracks);
      setCacheSizeMB(usage.totalMB);
    };

    loadCached();
  }, [cachedTrackIds]);

  // Liked tracks resolved from catalog + cached
  const allKnownTracksMap = new Map<string, Track>();
  CURATED_CATALOG.forEach((t) => allKnownTracksMap.set(t.id, t));
  cachedTracks.forEach((t) => allKnownTracksMap.set(t.id, t));

  const likedTracks: Track[] = Array.from(likedTrackIds)
    .map((id) => allKnownTracksMap.get(id))
    .filter((t): t is Track => !!t);

  const handleCreatePlaylistSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!newPlaylistName.trim()) return;
    createPlaylist(newPlaylistName.trim(), newPlaylistDesc.trim());
    setNewPlaylistName('');
    setNewPlaylistDesc('');
    setIsCreatingPlaylist(false);
  };

  return (
    <div className="pb-36 pt-2 px-4 max-w-5xl mx-auto space-y-5">
      {/* Header and Segmented Switcher */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-xl font-bold text-white tracking-tight">Your Audio Library</h2>
          {activeSegment === 'playlists' && (
            <button
              onClick={() => setIsCreatingPlaylist(true)}
              className="px-3 py-1.5 bg-violet-600 hover:bg-violet-500 text-white font-semibold text-xs rounded-xl flex items-center gap-1.5 active:scale-95 transition-all shadow-md shadow-violet-900/30"
            >
              <Plus className="w-4 h-4" />
              <span>New Playlist</span>
            </button>
          )}
        </div>

        {/* 3-Tab Segmented Selector */}
        <div className="grid grid-cols-3 p-1 bg-[#131624] rounded-2xl border border-white/5">
          <button
            onClick={() => setActiveSegment('liked')}
            className={`min-h-[44px] py-2 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              activeSegment === 'liked'
                ? 'bg-violet-600 text-white shadow-md shadow-violet-900/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Heart className="w-3.5 h-3.5" />
            <span>Liked ({likedTracks.length})</span>
          </button>

          <button
            onClick={() => setActiveSegment('cached')}
            className={`min-h-[44px] py-2 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              activeSegment === 'cached'
                ? 'bg-violet-600 text-white shadow-md shadow-violet-900/40'
                : 'text-slate-400 hover:text-white'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>Offline ({cachedTracks.length})</span>
          </button>

          <button
            onClick={() => setActiveSegment('playlists')}
            className={`min-h-[44px] py-2 text-xs font-semibold rounded-xl transition-all flex items-center justify-center gap-1.5 ${
              activeSegment === 'playlists'
                ? 'bg-violet-600 text-white shadow-md shadow-violet-900/40'
                : 'text-slate-400 hover:text-white'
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
            <div className="flex items-center justify-between pb-2 border-b border-white/5">
              <span className="text-xs text-slate-400 font-mono">
                {likedTracks.length} Favorite Tracks
              </span>
              <div className="flex items-center gap-2">
                <button
                  onClick={() => playTrack(likedTracks[0], likedTracks)}
                  className="px-3.5 py-1.5 bg-violet-600 hover:bg-violet-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 active:scale-95 transition-all"
                >
                  <Play className="w-3.5 h-3.5 fill-white" />
                  <span>Play All</span>
                </button>
              </div>
            </div>
          )}

          {likedTracks.length === 0 ? (
            <div className="py-16 text-center text-slate-400 space-y-2">
              <Heart className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-sm font-medium text-slate-300">No liked songs yet</p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Tap the heart icon on any track in Home or Search to save it to your favorites.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {likedTracks.map((track, idx) => {
                const isCurrent = currentTrack?.id === track.id;
                const isThisPlaying = isCurrent && isPlaying;

                return (
                  <div
                    key={track.id}
                    onClick={() => playTrack(track, likedTracks)}
                    className="py-3 px-2 flex items-center justify-between gap-3 hover:bg-white/5 rounded-2xl cursor-pointer transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="text-xs font-mono text-slate-500 w-4 text-center shrink-0">
                        {idx + 1}
                      </span>
                      <img
                        src={track.artwork}
                        alt={track.title}
                        className="w-11 h-11 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <h4
                          className={`text-xs sm:text-sm font-semibold truncate ${
                            isCurrent ? 'text-violet-400' : 'text-white'
                          }`}
                        >
                          {track.title}
                        </h4>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {track.artist}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(track);
                        }}
                        className="min-h-[44px] min-w-[36px] flex items-center justify-center text-rose-500 hover:text-slate-400"
                        aria-label="Unlike"
                      >
                        <Heart className="w-4 h-4 fill-rose-500" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 2: OFFLINE / CACHED TRACKS */}
      {activeSegment === 'cached' && (
        <div className="space-y-4">
          <div className="bg-gradient-to-r from-violet-950/40 via-[#141726] to-[#0f121d] p-4 rounded-2xl border border-violet-500/20 flex items-center justify-between">
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-violet-900/60 border border-violet-500/40 flex items-center justify-center text-violet-300">
                <WifiOff className="w-5 h-5" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white">IndexedDB Offline Storage</h4>
                <p className="text-[11px] text-slate-400">
                  {cachedTracks.length} tracks cached ({cacheSizeMB} MB) · Playable without internet
                </p>
              </div>
            </div>

            {cachedTracks.length > 0 && (
              <button
                onClick={() => playTrack(cachedTracks[0], cachedTracks)}
                className="px-3.5 py-1.5 bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 active:scale-95 transition-all shadow-md"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Play Offline</span>
              </button>
            )}
          </div>

          {cachedTracks.length === 0 ? (
            <div className="py-16 text-center text-slate-400 space-y-2">
              <Download className="w-10 h-10 text-slate-600 mx-auto" />
              <p className="text-sm font-medium text-slate-300">No tracks cached offline yet</p>
              <p className="text-xs text-slate-500 max-w-xs mx-auto">
                Tap the download icon on any track to save the audio stream directly to IndexedDB for zero-data offline playback.
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {cachedTracks.map((track, idx) => {
                const isCurrent = currentTrack?.id === track.id;

                return (
                  <div
                    key={track.id}
                    onClick={() => playTrack(track, cachedTracks)}
                    className="py-3 px-2 flex items-center justify-between gap-3 hover:bg-white/5 rounded-2xl cursor-pointer transition-colors"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <span className="text-xs font-mono text-slate-500 w-4 text-center shrink-0">
                        {idx + 1}
                      </span>
                      <img
                        src={track.artwork}
                        alt={track.title}
                        className="w-11 h-11 rounded-xl object-cover shrink-0"
                      />
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <h4
                            className={`text-xs sm:text-sm font-semibold truncate ${
                              isCurrent ? 'text-violet-400' : 'text-white'
                            }`}
                          >
                            {track.title}
                          </h4>
                          <span className="px-1.5 py-0.2 bg-emerald-950 text-emerald-400 border border-emerald-800/40 rounded text-[9px] font-mono shrink-0">
                            OFFLINE
                          </span>
                        </div>
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">
                          {track.artist}
                        </p>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        onClick={async (e) => {
                          e.stopPropagation();
                          await cacheService.removeCachedTrack(track.id);
                          await refreshCachedTracks();
                          showToast(`Removed "${track.title}" from offline storage`);
                        }}
                        className="min-h-[44px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-400 transition-colors"
                        aria-label="Remove from cache"
                        title="Delete from offline storage"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* VIEW 3: CUSTOM PLAYLISTS */}
      {activeSegment === 'playlists' && (
        <div className="space-y-4">
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {playlists.map((pl) => (
              <div
                key={pl.id}
                onClick={() => setSelectedPlaylist(pl)}
                className="p-4 rounded-2xl bg-[#131624] border border-white/5 hover:border-violet-500/30 transition-all cursor-pointer flex items-center gap-3 group"
              >
                <img
                  src={pl.coverImage}
                  alt={pl.name}
                  className="w-14 h-14 rounded-xl object-cover shrink-0 group-hover:scale-105 transition-transform"
                />
                <div className="min-w-0 flex-1">
                  <h4 className="text-sm font-bold text-white truncate group-hover:text-violet-300">
                    {pl.name}
                  </h4>
                  <p className="text-xs text-slate-400 truncate mt-0.5">
                    {pl.description || `${pl.trackIds.length} tracks`}
                  </p>
                  <p className="text-[11px] font-mono text-violet-400 mt-1">
                    {pl.trackIds.length} tracks
                  </p>
                </div>
              </div>
            ))}
          </div>
        </div>
      )}

      {/* Create Playlist Modal */}
      {isCreatingPlaylist && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
            onClick={() => setIsCreatingPlaylist(false)}
          />
          <form
            onSubmit={handleCreatePlaylistSubmit}
            className="relative w-full max-w-sm bg-[#121522] border border-white/10 rounded-3xl p-5 shadow-2xl text-slate-200 z-10 animate-in zoom-in-95 duration-150"
          >
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FolderPlus className="w-4 h-4 text-violet-400" />
                <span>Create New Playlist</span>
              </h3>
              <button
                type="button"
                onClick={() => setIsCreatingPlaylist(false)}
                className="text-slate-400 hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="py-4 space-y-3">
              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Playlist Name
                </label>
                <input
                  type="text"
                  required
                  placeholder="e.g., Night Drive Mix"
                  value={newPlaylistName}
                  onChange={(e) => setNewPlaylistName(e.target.value)}
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-violet-500"
                />
              </div>

              <div>
                <label className="text-xs font-semibold text-slate-300 block mb-1">
                  Description (Optional)
                </label>
                <input
                  type="text"
                  placeholder="High-bitrate 320 kbps favorites"
                  value={newPlaylistDesc}
                  onChange={(e) => setNewPlaylistDesc(e.target.value)}
                  className="w-full px-3 py-2 bg-black/40 border border-white/10 rounded-xl text-xs text-white focus:outline-none focus:border-violet-500"
                />
              </div>
            </div>

            <div className="flex gap-2 justify-end pt-2">
              <button
                type="button"
                onClick={() => setIsCreatingPlaylist(false)}
                className="px-3 py-2 text-xs text-slate-400 hover:text-white"
              >
                Cancel
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white font-semibold text-xs rounded-xl shadow-md active:scale-95 transition-all"
              >
                Create Playlist
              </button>
            </div>
          </form>
        </div>
      )}

      {/* Playlist Detail Modal */}
      {selectedPlaylist && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
            onClick={() => setSelectedPlaylist(null)}
          />
          <div className="relative w-full max-w-lg bg-[#121522] border border-white/10 rounded-3xl p-5 shadow-2xl text-slate-200 z-10 max-h-[85vh] flex flex-col animate-in zoom-in-95 duration-150">
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div className="flex items-center gap-3">
                <img
                  src={selectedPlaylist.coverImage}
                  alt={selectedPlaylist.name}
                  className="w-12 h-12 rounded-xl object-cover"
                />
                <div>
                  <h3 className="text-sm font-bold text-white">{selectedPlaylist.name}</h3>
                  <p className="text-xs text-slate-400">{selectedPlaylist.description}</p>
                </div>
              </div>
              <button
                onClick={() => setSelectedPlaylist(null)}
                className="text-slate-400 hover:text-white min-h-[44px] min-w-[44px] flex items-center justify-center"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Playlist Tracks */}
            <div className="overflow-y-auto no-scrollbar flex-1 py-3 divide-y divide-white/5">
              {selectedPlaylist.trackIds.length === 0 ? (
                <div className="py-8 text-center text-xs text-slate-500">
                  No tracks in this playlist yet. Add tracks from Home or Search!
                </div>
              ) : (
                selectedPlaylist.trackIds.map((tId, idx) => {
                  const track = allKnownTracksMap.get(tId) || CURATED_CATALOG[0];
                  return (
                    <div
                      key={tId}
                      onClick={() => {
                        playTrack(track);
                        setSelectedPlaylist(null);
                      }}
                      className="py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-white/5 rounded-xl cursor-pointer"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <span className="text-xs font-mono text-slate-500">{idx + 1}</span>
                        <div className="min-w-0 flex-1">
                          <h4 className="text-xs font-semibold text-white truncate">{track.title}</h4>
                          <p className="text-[11px] text-slate-400 truncate">{track.artist}</p>
                        </div>
                      </div>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          removeTrackFromPlaylist(selectedPlaylist.id, tId);
                        }}
                        className="min-h-[44px] min-w-[36px] flex items-center justify-center text-slate-500 hover:text-rose-400"
                        title="Remove from playlist"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  );
                })
              )}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
