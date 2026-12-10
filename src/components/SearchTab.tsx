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
  Shuffle,
  Sparkles,
  Volume2,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { resolveHiddenCuratedCode } from '../services/curatedPlaylists';
import {
  AlbumResult,
  musicApiService,
  normalizeTrackIdentity,
  PlaylistResult,
} from '../services/musicApiService';
import { Track } from '../types/music';
import { SongActionMenu } from './SongActionMenu';

const STORAGE_KEY_RECENT_SEARCHES = 'harmonix_recent_searches';

function formatDuration(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = Math.floor(sec % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

export const SearchTab: React.FC = () => {
  const {
    playTrack,
    shufflePlayTracks,
    currentTrack,
    isPlaying,
    likedTrackIds,
    toggleFavorite,
    cachedTrackIds,
    cacheTrackOffline,
    cachingTrackId,
    registerTracks,
    showToast,
  } = usePlayer();

  const [query, setQuery] = useState('');
  const [debouncedQuery, setDebouncedQuery] = useState('');
  const [searchScope, setSearchScope] = useState<'songs' | 'albums' | 'playlists'>('songs');

  const [results, setResults] = useState<Track[]>([]);
  const [searchPage, setSearchPage] = useState(1);
  const [hasMoreResults, setHasMoreResults] = useState(false);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const [albumResults, setAlbumResults] = useState<AlbumResult[]>([]);
  const [playlistResults, setPlaylistResults] = useState<PlaylistResult[]>([]);
  const [isSearching, setIsSearching] = useState(false);

  // Silent curated collection filter state (Hindi / English)
  const [curatedUnlocked, setCuratedUnlocked] = useState(false);
  const [langFilter, setLangFilter] = useState<'all' | 'hindi' | 'english'>('all');

  const [recentSearches, setRecentSearches] = useState<string[]>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_RECENT_SEARCHES);
      return stored
        ? JSON.parse(stored)
        : ['Taylor Swift', 'Billie Eilish', 'Alan Walker', 'Arijit Singh', 'BTS', 'The Weeknd'];
    } catch {
      return ['Taylor Swift', 'Billie Eilish', 'Alan Walker', 'Arijit Singh'];
    }
  });

  useEffect(() => {
    const timer = setTimeout(() => {
      setDebouncedQuery(query.trim());
    }, 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    if (!debouncedQuery) {
      setResults([]);
      setSearchPage(1);
      setHasMoreResults(false);
      setAlbumResults([]);
      setPlaylistResults([]);
      setCuratedUnlocked(false);
      setIsSearching(false);
      return;
    }

    // Check silent curated collection code first
    const hidden = resolveHiddenCuratedCode(debouncedQuery);
    if (hidden) {
      setCuratedUnlocked(true);
      setLangFilter('all');
      setSearchScope('songs');
      setResults(hidden.tracks);
      setHasMoreResults(false);
      registerTracks(hidden.tracks);
      setIsSearching(false);
      return;
    }

    setCuratedUnlocked(false);
    setSearchPage(1);
    setHasMoreResults(false);
    let isMounted = true;
    setIsSearching(true);

    const runSearch = async () => {
      try {
        if (searchScope === 'songs') {
          const { tracks, hasMore } = await musicApiService.searchPaged(debouncedQuery, 1);
          if (isMounted) {
            setResults(tracks);
            setHasMoreResults(hasMore);
            registerTracks(tracks);
            if (tracks.length > 0) {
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
  }, [debouncedQuery, searchScope, registerTracks]);

  const handleLoadMoreSongs = async () => {
    if (!debouncedQuery || isLoadingMore || !hasMoreResults) return;
    const nextPage = searchPage + 1;
    setIsLoadingMore(true);
    try {
      const { tracks, hasMore } = await musicApiService.searchPaged(debouncedQuery, nextPage);
      const seen = new Set(results.map((t) => normalizeTrackIdentity(t.title, t.artist)));
      const fresh = tracks.filter((t) => !seen.has(normalizeTrackIdentity(t.title, t.artist)));
      registerTracks(fresh);
      setResults((prev) => [...prev, ...fresh]);
      setSearchPage(nextPage);
      setHasMoreResults(hasMore && fresh.length > 0);
    } finally {
      setIsLoadingMore(false);
    }
  };

  const filteredSongs = curatedUnlocked
    ? results.filter((t) => langFilter === 'all' || t.language === langFilter)
    : results;

  const clearRecentSearches = () => {
    setRecentSearches([]);
    localStorage.removeItem(STORAGE_KEY_RECENT_SEARCHES);
  };

  const handleOpenAlbum = async (album: AlbumResult) => {
    showToast(`Loading full-length tracks from "${album.name}"...`);
    const tracks = await musicApiService.getAlbumTracks(album.id);
    if (tracks.length > 0) {
      registerTracks(tracks);
      playTrack(tracks[0], tracks, 0, album.name);
    } else {
      showToast('No full-length tracks available in this album');
    }
  };

  const handleOpenPlaylist = async (playlist: PlaylistResult) => {
    showToast(`Loading full-length tracks from "${playlist.name}"...`);
    const tracks = await musicApiService.getPlaylistTracks(playlist.id);
    if (tracks.length > 0) {
      registerTracks(tracks);
      playTrack(tracks[0], tracks, 0, playlist.name);
    } else {
      showToast('No full-length tracks available in this playlist');
    }
  };

  const genreCards = [
    { title: 'Taylor Swift · Eras & Hits', color: 'from-fuchsia-600 to-purple-800', query: 'Taylor Swift' },
    { title: 'Billie Eilish · Alt Pop', color: 'from-cyan-600 to-teal-800', query: 'Billie Eilish' },
    { title: 'Alan Walker · EDM & DJ', color: 'from-indigo-600 to-cyan-800', query: 'Alan Walker' },
    { title: 'Bollywood & Arijit Singh', color: 'from-amber-600 to-rose-700', query: 'Arijit Singh' },
    { title: 'K-Pop · BTS & BLACKPINK', color: 'from-pink-600 to-purple-900', query: 'BTS' },
    { title: 'Latin & Global Pop', color: 'from-teal-600 to-emerald-800', query: 'Dua Lipa' },
  ];

  return (
    <div className="pb-36 pt-3 px-4 max-w-5xl mx-auto space-y-5">
      {/* Search Bar */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-50" />
        <input
          type="text"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder="Search full-length songs, artists, albums, or playlists..."
          className="w-full pl-10 pr-10 py-3 rounded-2xl text-sm border bg-white/80 dark:bg-white/5 border-[#B2EBF2] dark:border-white/15 focus:outline-none focus:border-[#26c6da] dark:focus:border-[#d946ef] transition-all"
        />
        {query && (
          <button
            onClick={() => setQuery('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 min-h-[32px] min-w-[32px] flex items-center justify-center opacity-60 hover:opacity-100"
            aria-label="Clear search"
          >
            <X className="w-4 h-4" />
          </button>
        )}
      </div>

      {/* Scope Tabs OR Language Filter Pills for curated collection */}
      {debouncedQuery && !curatedUnlocked && (
        <div className="flex items-center gap-1.5 p-1 rounded-2xl border bg-white/70 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 w-full sm:w-auto sm:inline-flex">
          {(['songs', 'albums', 'playlists'] as const).map((scope) => (
            <button
              key={scope}
              onClick={() => setSearchScope(scope)}
              className={`flex-1 sm:flex-initial px-4 py-2 text-xs font-bold rounded-xl capitalize transition-all ${
                searchScope === scope
                  ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white shadow'
                  : 'opacity-70 hover:opacity-100'
              }`}
            >
              {scope}
            </button>
          ))}
        </div>
      )}

      {curatedUnlocked && (
        <div className="flex items-center justify-between flex-wrap gap-2">
          <div className="flex items-center gap-1.5">
            {(['all', 'hindi', 'english'] as const).map((lang) => (
              <button
                key={lang}
                onClick={() => setLangFilter(lang)}
                className={`px-3.5 py-1.5 rounded-xl text-xs font-bold capitalize border transition-all ${
                  langFilter === lang
                    ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white border-transparent'
                    : 'bg-white/70 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10'
                }`}
              >
                {lang}
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2">
            <button
              onClick={() => filteredSongs.length > 0 && shufflePlayTracks(filteredSongs, 'Curated Collection')}
              className="px-3.5 py-1.5 rounded-xl text-xs font-bold border border-[#26c6da]/40 dark:border-[#d946ef]/40 bg-[#26c6da]/10 dark:bg-[#d946ef]/15 flex items-center gap-1.5"
            >
              <Shuffle className="w-3.5 h-3.5" />
              <span>Shuffle</span>
            </button>
            <button
              onClick={() => filteredSongs.length > 0 && playTrack(filteredSongs[0], filteredSongs, 0, 'Curated Collection')}
              className="px-4 py-1.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] flex items-center gap-1.5"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>Play Collection ({filteredSongs.length})</span>
            </button>
          </div>
        </div>
      )}

      {/* Recent Search Chips */}
      {!debouncedQuery && recentSearches.length > 0 && (
        <div>
          <div className="flex items-center justify-between mb-2">
            <span className="text-xs font-bold opacity-70 flex items-center gap-1.5 uppercase tracking-wider">
              <Clock className="w-3.5 h-3.5 text-[#26c6da] dark:text-[#d946ef]" />
              <span>Recent Searches</span>
            </span>
            <button onClick={clearRecentSearches} className="text-[11px] opacity-65 hover:opacity-100">
              Clear History
            </button>
          </div>

          <div className="flex flex-wrap gap-2">
            {recentSearches.map((term) => (
              <button
                key={term}
                onClick={() => setQuery(term)}
                className="px-3 py-1.5 rounded-full text-xs font-medium border bg-white/70 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 hover:bg-white dark:hover:bg-white/10 transition-all"
              >
                {term}
              </button>
            ))}
          </div>
        </div>
      )}

      {isSearching && (
        <div className="py-12 flex flex-col items-center justify-center opacity-70 gap-2">
          <Loader2 className="w-6 h-6 animate-spin text-[#26c6da] dark:text-[#d946ef]" />
          <p className="text-xs">Searching across 6 full-length endpoints...</p>
        </div>
      )}

      {/* SONGS RESULTS */}
      {!isSearching && debouncedQuery && searchScope === 'songs' && (
        <div className="space-y-4">
          <div className="flex items-center justify-between border-b border-[#B2EBF2] dark:border-white/10 pb-2 gap-2">
            <h3 className="text-sm font-bold">
              Full-Length Songs ({filteredSongs.length})
            </h3>
            {filteredSongs.length > 1 ? (
              <button
                onClick={() => shufflePlayTracks(filteredSongs, `Search: ${debouncedQuery}`)}
                className="px-3 py-1.5 rounded-xl text-xs font-bold border border-[#26c6da]/40 dark:border-[#d946ef]/40 bg-[#26c6da]/10 dark:bg-[#d946ef]/15 flex items-center gap-1.5"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Shuffle Results</span>
              </button>
            ) : (
              <span className="text-xs font-mono text-emerald-700 dark:text-emerald-400">
                320 kbps · Full Tracks
              </span>
            )}
          </div>

          {filteredSongs.length === 0 ? (
            <div className="py-12 text-center opacity-70 space-y-2">
              <p className="text-sm font-semibold">No full-length tracks found for &ldquo;{debouncedQuery}&rdquo;</p>
              <p className="text-xs opacity-75">Try &quot;Taylor Swift&quot;, &quot;Billie Eilish&quot;, &quot;Alan Walker&quot;, or &quot;Arijit Singh&quot;</p>
            </div>
          ) : (
            <>
              <div className="rounded-3xl p-2 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 divide-y divide-[#B2EBF2]/50 dark:divide-white/10">
                {filteredSongs.map((track) => {
                  const isCurrent = currentTrack?.id === track.id;
                  const isThisPlaying = isCurrent && isPlaying;
                  const isLiked = likedTrackIds.has(track.id);
                  const isCached = cachedTrackIds.has(track.id);

                  return (
                    <div
                      key={track.id}
                      onClick={() => playTrack(track, filteredSongs, 0, `Search: ${debouncedQuery}`)}
                      className="py-2.5 px-2 flex items-center justify-between gap-3 hover:bg-black/5 dark:hover:bg-white/5 rounded-2xl cursor-pointer transition-colors group"
                    >
                      <div className="flex items-center gap-3 min-w-0 flex-1">
                        <div className="relative w-11 h-11 rounded-xl overflow-hidden shrink-0 border border-[#B2EBF2] dark:border-white/15">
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
                              <Volume2 className="w-5 h-5 text-[#22d3ee] animate-pulse" />
                            ) : (
                              <Play className="w-5 h-5 fill-white text-white ml-0.5" />
                            )}
                          </div>
                        </div>

                        <div className="min-w-0 flex-1">
                          <h4
                            className={`text-xs sm:text-sm font-bold truncate ${
                              isCurrent ? 'text-[#26c6da] dark:text-[#d946ef]' : ''
                            }`}
                          >
                            {track.title}
                          </h4>
                          <div className="flex items-center gap-1.5 text-[11px] opacity-65 truncate mt-0.5">
                            <span>{track.artist}</span>
                            <span>·</span>
                            <span className="font-mono">{formatDuration(track.duration)}</span>
                          </div>
                        </div>
                      </div>

                      <div className="flex items-center gap-0.5 shrink-0">
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            cacheTrackOffline(track);
                          }}
                          className="min-h-[40px] min-w-[34px] flex items-center justify-center opacity-70 hover:opacity-100"
                          aria-label="Download track"
                        >
                          {cachingTrackId === track.id ? (
                            <Loader2 className="w-4 h-4 animate-spin text-[#26c6da] dark:text-[#d946ef]" />
                          ) : isCached ? (
                            <span className="w-4 h-4 rounded-full bg-[#26c6da] dark:bg-[#d946ef] text-white flex items-center justify-center text-[9px]">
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
                          className="min-h-[40px] min-w-[34px] flex items-center justify-center hover:text-rose-500"
                          aria-label="Like track"
                        >
                          <Heart className={`w-4 h-4 ${isLiked ? 'fill-rose-500 text-rose-500' : ''}`} />
                        </button>

                        <SongActionMenu track={track} />
                      </div>
                    </div>
                  );
                })}
              </div>

              {hasMoreResults && !curatedUnlocked && (
                <div className="flex justify-center pt-2">
                  <button
                    onClick={handleLoadMoreSongs}
                    disabled={isLoadingMore}
                    className="px-6 py-2.5 rounded-2xl text-xs font-bold border border-[#B2EBF2] dark:border-white/15 bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 shadow flex items-center gap-2"
                  >
                    {isLoadingMore ? (
                      <>
                        <Loader2 className="w-4 h-4 animate-spin text-[#26c6da] dark:text-[#d946ef]" />
                        <span>Loading Page {searchPage + 1}...</span>
                      </>
                    ) : (
                      <span>Load More Full-Length Tracks</span>
                    )}
                  </button>
                </div>
              )}
            </>
          )}
        </div>
      )}

      {/* ALBUMS */}
      {!isSearching && debouncedQuery && searchScope === 'albums' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {albumResults.map((album) => (
            <div
              key={album.id}
              onClick={() => handleOpenAlbum(album)}
              className="group cursor-pointer rounded-2xl border bg-white/70 hover:bg-white dark:bg-white/5 dark:hover:bg-white/10 border-[#B2EBF2] dark:border-white/10 p-3 transition-all"
            >
              <div className="relative aspect-square rounded-xl overflow-hidden mb-2">
                <img
                  src={album.artwork}
                  alt={album.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                  <div className="w-10 h-10 rounded-full bg-[#26c6da] dark:bg-[#d946ef] flex items-center justify-center text-white shadow-lg">
                    <Disc className="w-5 h-5" />
                  </div>
                </div>
              </div>
              <h4 className="text-xs font-bold truncate">{album.name}</h4>
              <p className="text-[11px] opacity-65 truncate mt-0.5">{album.artist}</p>
            </div>
          ))}
        </div>
      )}

      {/* PLAYLISTS */}
      {!isSearching && debouncedQuery && searchScope === 'playlists' && (
        <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 gap-4">
          {playlistResults.map((pl) => (
            <div
              key={pl.id}
              onClick={() => handleOpenPlaylist(pl)}
              className="group cursor-pointer rounded-2xl border bg-white/70 hover:bg-white dark:bg-white/5 dark:hover:bg-white/10 border-[#B2EBF2] dark:border-white/10 p-3 transition-all"
            >
              <div className="relative aspect-square rounded-xl overflow-hidden mb-2">
                <img
                  src={pl.artwork}
                  alt={pl.name}
                  referrerPolicy="no-referrer"
                  className="w-full h-full object-cover group-hover:scale-105 transition-transform"
                />
                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 flex items-center justify-center transition-opacity">
                  <div className="w-10 h-10 rounded-full bg-[#26c6da] dark:bg-[#d946ef] flex items-center justify-center text-white shadow-lg">
                    <ListMusic className="w-5 h-5" />
                  </div>
                </div>
              </div>
              <h4 className="text-xs font-bold truncate">{pl.name}</h4>
              <p className="text-[11px] opacity-65 truncate mt-0.5">{pl.subtitle}</p>
            </div>
          ))}
        </div>
      )}

      {/* Browse Mood & Genre Tiles */}
      {!debouncedQuery && (
        <div className="pt-2">
          <h3 className="text-sm font-extrabold uppercase tracking-wider mb-3">
            Explore Audio Realms
          </h3>
          <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
            {genreCards.map((card) => (
              <div
                key={card.title}
                onClick={() => setQuery(card.query)}
                className={`cursor-pointer rounded-2xl p-4 bg-gradient-to-br ${card.color} shadow-lg hover:scale-[1.02] active:scale-98 transition-all flex flex-col justify-between h-28 relative overflow-hidden border border-white/15`}
              >
                <h4 className="font-bold text-white text-sm leading-tight relative z-10">{card.title}</h4>
                <div className="relative z-10 flex items-center justify-between text-[11px] text-white/85 font-semibold">
                  <span>Explore</span>
                  <Sparkles className="w-3.5 h-3.5" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </div>
  );
};
