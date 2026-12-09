import React, { useEffect, useState } from 'react';
import {
  Clock,
  Disc,
  Download,
  Heart,
  ListMusic,
  Loader2,
  Play,
  Search,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import {
  AlbumResult,
  musicApiService,
  PlaylistResult,
} from '../services/musicApiService';
import { Track } from '../types/music';

const STORAGE_KEY_RECENT_SEARCHES = 'harmonix_recent_searches';

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const SearchTab: React.FC = () => {
  const {
    playTrack,
    currentTrack,
    isPlaying,
    likedTrackIds,
    toggleFavorite,
    cachedTrackIds,
    cacheTrackOffline,
    cachingTrackId,
    showToast,
  } = usePlayer();

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [searchScope, setSearchScope] = useState<'songs' | 'albums' | 'playlists'>('songs');

  const [results, setResults] = useState<Track[]>([]);
  const [albumResults, setAlbumResults] = useState<AlbumResult[]>([]);
  const [playlistResults, setPlaylistResults] = useState<PlaylistResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Recent searches
  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_RECENT_SEARCHES);
      return stored ? JSON.parse(stored) : ['Arijit Singh', 'Blinding Lights', 'Kesariya', 'Lo-Fi Chill'];
    } catch {
      return ['Arijit Singh', 'Blinding Lights'];
    }
  });

  // Debounce input by 300ms
  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  // Execute search when debouncedQuery or searchScope changes
  useEffect(() => {
    if (!debouncedQuery) {
      setResults([]);
      setAlbumResults([]);
      setPlaylistResults([]);
      setIsSearching(false);
      return;
    }

    let isMounted = true;
    setIsSearching(true);

    const runSearch = async () => {
      try {
        if (searchScope === 'songs') {
          const res = await musicApiService.search(debouncedQuery);
          if (isMounted) {
            setResults(res);
            if (res.length > 0) {
              setRecentSearches((prev) => {
                const next = [
                  debouncedQuery,
                  ...prev.filter((item) => item.toLowerCase() !== debouncedQuery.toLowerCase()),
                ].slice(0, 8);
                localStorage.setItem(STORAGE_KEY_RECENT_SEARCHES, JSON.stringify(next));
                return next;
              });
            }
          }
        } else if (searchScope === 'albums') {
          const res = await musicApiService.searchAlbums(debouncedQuery);
          if (isMounted) setAlbumResults(res);
        } else {
          const res = await musicApiService.searchPlaylists(debouncedQuery);
          if (isMounted) setPlaylistResults(res);
        }
      } finally {
        if (isMounted) setIsSearching(false);
      }
    };

    runSearch();

    return () => {
      isMounted = false;
    };
  }, [debouncedQuery, searchScope]);

  const clearRecentSearches = () => {
    setRecentSearches([]);
    localStorage.removeItem(STORAGE_KEY_RECENT_SEARCHES);
  };

  const handleRecentClick = (term: string) => {
    setQuery(term);
  };

  const handleOpenAlbum = async (album: AlbumResult) => {
    showToast(`Loading full-length tracks from "${album.name}"...`);
    const tracks = await musicApiService.getAlbumTracks(album.id);
    if (tracks.length > 0) {
      playTrack(tracks[0], tracks);
    } else {
      showToast('No full-length tracks available in this album');
    }
  };

  const handleOpenPlaylist = async (playlist: PlaylistResult) => {
    showToast(`Loading full-length tracks from "${playlist.name}"...`);
    const tracks = await musicApiService.getPlaylistTracks(playlist.id);
    if (tracks.length > 0) {
      playTrack(tracks[0], tracks);
    } else {
      showToast('No full-length tracks available in this playlist');
    }
  };

  const genreCards = [
    { title: 'Bollywood & Hindi', color: 'from-amber-600 to-rose-700', query: 'Arijit Singh' },
    { title: 'Synthwave & Electronic', color: 'from-violet-600 to-indigo-800', query: 'The Weeknd' },
    { title: 'Global Pop & Dance', color: 'from-purple-600 to-pink-700', query: 'Harry Styles' },
    { title: 'Chill Lo-Fi Study', color: 'from-teal-600 to-emerald-800', query: 'Lo-Fi' },
    { title: 'Acoustic & Unplugged', color: 'from-orange-600 to-amber-800', query: 'Acoustic' },
    { title: 'Deep Electro & Bass', color: 'from-cyan-600 to-blue-800', query: 'Daft Punk' },
  ];

  return (
    <div className="pb-36 pt-2 px-4 max-w-5xl mx-auto space-y-5">
      {/* Search Input Bar */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 text-slate-400" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search full-length songs, artists, albums, or playlists..."
          className="w-full pl-10 pr-10 py-3 bg-[#131624] border border-white/10 rounded-2xl text-sm text-white placeholder-slate-400 focus:outline-none focus:border-violet-500 focus:ring-1 focus:ring-violet-500 transition-all shadow-inner"
        />
        {query && (
          <button
            onClick={() => setQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 min-h-[32px] min-w-[32px] flex items-center justify-center text-slate-400 hover:text-white"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Scope Tabs (Songs / Albums / Playlists) */}
      {debouncedQuery && (
        <div className="flex items-center gap-1.5 p-1 bg-[#131624] rounded-2xl border border-white/5 w-full sm:w-auto sm:inline-flex">
          {(['songs', 'albums', 'playlists'] as const).map((scope) => (
            <button
              key={scope}
              onClick={() => setSearchScope(scope)}
              className={`flex-1 sm:flex-initial px-4 py-2 text-xs font-semibold rounded-xl capitalize transition-all ${
                searchScope === scope
                  ? 'bg-violet-600 text-white shadow-md shadow-violet-900/40'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              {scope}
            </button>
          ))}
        </div>
      )}

      {/* Recent Search Chips (if query is empty and recents exist) */}
      {!debouncedQuery && recentSearches.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-semibold text-slate-400 flex items-center gap-1.5 uppercase tracking-wider">
              <Clock className="w-3.5 h-3.5 text-violet-400" />
              <span>Recent Searches</span>
            </span>
            <button
              onClick={clearRecentSearches}
              className="text-[11px] text-slate-500 hover:text-slate-300 transition-colors"
            >
              Clear History
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {recentSearches.map((term) => (
              <button
                key={term}
                onClick={() => handleRecentClick(term)}
                className="px-3 py-1.5 bg-white/5 hover:bg-white/10 border border-white/5 rounded-full text-xs text-slate-300 hover:text-white transition-all active:scale-95 flex items-center gap-1.5"
              >
                <span>{term}</span>
              </button>
            ))}
          </div>
        </div>
      )}

      {/* Loading state indicator */}
      {isSearching && (
        <div className="py-12 flex flex-col items-center justify-center text-slate-400 gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-violet-400" />
          <p className="text-xs">Searching full-length JioSaavn catalog...</p>
        </div>
      )}

      {/* Search Results: SONGS */}
      {!isSearching && debouncedQuery && searchScope === 'songs' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/5 pb-2">
            <h3 className="text-sm font-semibold text-white">
              Full-Length Songs for &ldquo;{debouncedQuery}&rdquo; ({results.length})
            </h3>
            <span className="text-xs font-mono text-emerald-400">320 kbps · Full Tracks</span>
          </div>

          {results.length === 0 ? (
            <div className="py-12 text-center text-slate-400 space-y-2">
              <p className="text-sm">No full-length tracks found for &ldquo;{debouncedQuery}&rdquo;</p>
              <p className="text-xs text-slate-500">
                Try searching for &quot;Arijit Singh&quot;, &quot;Blinding Lights&quot;, or &quot;Kesariya&quot;
              </p>
            </div>
          ) : (
            <div className="divide-y divide-white/5">
              {results.map((track) => {
                const isCurrent = currentTrack?.id === track.id;
                const isThisPlaying = isCurrent && isPlaying;
                const isLiked = likedTrackIds.has(track.id);
                const isCached = cachedTrackIds.has(track.id);

                return (
                  <div
                    key={track.id}
                    onClick={() => playTrack(track, results)}
                    className="py-3 px-2 flex items-center justify-between gap-3 hover:bg-white/5 rounded-2xl cursor-pointer transition-colors group"
                  >
                    <div className="flex items-center gap-3 min-w-0 flex-1">
                      <div className="relative w-12 h-12 rounded-xl overflow-hidden bg-slate-800 shrink-0 border border-white/10">
                        <img
                          src={track.artwork}
                          alt={track.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover"
                        />
                        <div
                          className={`absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity ${
                            isThisPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          {isThisPlaying ? (
                            <Volume2 className="w-5 h-5 text-violet-400 animate-pulse" />
                          ) : (
                            <Play className="w-5 h-5 fill-white text-white ml-0.5" />
                          )}
                        </div>
                      </div>

                      <div className="min-w-0 flex-1">
                        <h4
                          className={`text-xs sm:text-sm font-semibold truncate ${
                            isCurrent ? 'text-violet-400' : 'text-white group-hover:text-violet-300'
                          }`}
                        >
                          {track.title}
                        </h4>
                        <div className="flex items-center gap-1.5 text-[11px] text-slate-400 truncate mt-0.5">
                          <span>{track.artist}</span>
                          <span aria-hidden="true">·</span>
                          <span>{track.album}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-mono tabular-nums text-violet-300">
                            {formatDuration(track.duration)}
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Secondary Actions */}
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          cacheTrackOffline(track);
                        }}
                        className="min-h-[44px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-violet-400 transition-colors"
                        aria-label="Cache track"
                      >
                        {cachingTrackId === track.id ? (
                          <Loader2 className="w-4 h-4 animate-spin text-violet-400" />
                        ) : isCached ? (
                          <span className="w-4 h-4 rounded-full bg-violet-900 border border-violet-400 flex items-center justify-center text-[9px] text-violet-200">
                            ✓
                          </span>
                        ) : (
                          <Download className="w-4 h-4" />
                        )}
                      </button>

                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          toggleFavorite(track);
                        }}
                        className="min-h-[44px] min-w-[36px] flex items-center justify-center text-slate-400 hover:text-rose-400 transition-colors"
                        aria-label="Like track"
                      >
                        <Heart
                          className={`w-4 h-4 ${
                            isLiked ? 'fill-rose-500 text-rose-500' : 'text-slate-400'
                          }`}
                        />
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      )}

      {/* Search Results: ALBUMS */}
      {!isSearching && debouncedQuery && searchScope === 'albums' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/5 pb-2">
            <h3 className="text-sm font-semibold text-white">
              Albums for &ldquo;{debouncedQuery}&rdquo; ({albumResults.length})
            </h3>
            <span className="text-xs font-mono text-violet-400">Tap to Play Full Album</span>
          </div>

          {albumResults.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-sm">
              No albums found for &ldquo;{debouncedQuery}&rdquo;
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {albumResults.map((album) => (
                <div
                  key={album.id}
                  onClick={() => handleOpenAlbum(album)}
                  className="group cursor-pointer rounded-2xl bg-[#131624] border border-white/5 hover:border-violet-500/40 p-3 transition-all"
                >
                  <div className="relative aspect-square rounded-xl overflow-hidden mb-2 bg-slate-800">
                    <img
                      src={album.artwork}
                      alt={album.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <div className="w-10 h-10 rounded-full bg-violet-600 flex items-center justify-center text-white shadow-lg">
                        <Disc className="w-5 h-5" />
                      </div>
                    </div>
                  </div>
                  <h4 className="text-xs font-semibold text-white truncate">{album.name}</h4>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">{album.artist}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Search Results: PLAYLISTS */}
      {!isSearching && debouncedQuery && searchScope === 'playlists' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-white/5 pb-2">
            <h3 className="text-sm font-semibold text-white">
              Playlists for &ldquo;{debouncedQuery}&rdquo; ({playlistResults.length})
            </h3>
            <span className="text-xs font-mono text-violet-400">Tap to Play Playlist</span>
          </div>

          {playlistResults.length === 0 ? (
            <div className="py-12 text-center text-slate-400 text-sm">
              No playlists found for &ldquo;{debouncedQuery}&rdquo;
            </div>
          ) : (
            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
              {playlistResults.map((pl) => (
                <div
                  key={pl.id}
                  onClick={() => handleOpenPlaylist(pl)}
                  className="group cursor-pointer rounded-2xl bg-[#131624] border border-white/5 hover:border-violet-500/40 p-3 transition-all"
                >
                  <div className="relative aspect-square rounded-xl overflow-hidden mb-2 bg-slate-800">
                    <img
                      src={pl.artwork}
                      alt={pl.name}
                      referrerPolicy="no-referrer"
                      className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                    />
                    <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                      <div className="w-10 h-10 rounded-full bg-violet-600 flex items-center justify-center text-white shadow-lg">
                        <ListMusic className="w-5 h-5" />
                      </div>
                    </div>
                  </div>
                  <h4 className="text-xs font-semibold text-white truncate">{pl.name}</h4>
                  <p className="text-[11px] text-slate-400 truncate mt-0.5">{pl.subtitle}</p>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Browse Mood & Genre Tiles (when search query is blank) */}
      {!debouncedQuery && (
        <div className="pt-2">
          <h3 className="text-sm font-bold text-white uppercase tracking-wider mb-3">
            Explore Audio Realms
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {genreCards.map((card) => (
              <div
                key={card.title}
                onClick={() => setQuery(card.query)}
                className={`cursor-pointer rounded-2xl p-4 bg-gradient-to-br ${card.color} shadow-lg hover:scale-[1.02] active:scale-98 transition-all flex flex-col justify-between h-28 relative overflow-hidden border border-white/10`}
              >
                <div className="relative z-10">
                  <h4 className="font-bold text-white text-sm leading-tight">{card.title}</h4>
                </div>
                <div className="relative z-10 flex items-center justify-between text-[11px] text-white/80 font-medium">
                  <span>Explore</span>
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
                <div className="absolute -right-4 -bottom-4 w-16 h-16 rounded-full bg-white/10 filter blur-sm pointer-events-none" />
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
