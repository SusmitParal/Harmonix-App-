import React, { useEffect, useState } from 'react';
import {
  Check,
  Globe,
  Link2,
  ListPlus,
  Loader2,
  Lock,
  Plus,
  Save,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { resolveHiddenCuratedCode } from '../services/curatedPlaylists';
import { searchTracks } from '../services/musicApiService';
import { Playlist, Track } from '../types/music';
import { SongActionMenu } from './SongActionMenu';

export const PlaylistGenerator: React.FC = () => {
  const { saveCustomPlaylist, setView, showToast } = usePlayer();

  const [playlistName, setPlaylistName] = useState('My Custom Mix');
  const [isPublic, setIsPublic] = useState(true);
  const [sourceMode, setSourceMode] = useState<'internal' | 'external'>('internal');

  // Internal search state (supports hidden curated codes without UI hints)
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Track[]>([]);
  const [isSearching, setIsSearching] = useState(false);
  const [curatedUnlocked, setCuratedUnlocked] = useState(false);
  const [langFilter, setLangFilter] = useState<'all' | 'hindi' | 'english'>('all');

  // External import state
  const [extTitle, setExtTitle] = useState('');
  const [extArtist, setExtArtist] = useState('');
  const [extUrl, setExtUrl] = useState('');

  // Draft track queue
  const [draftSongs, setDraftSongs] = useState<Track[]>([]);

  const hasExternalSources = draftSongs.some((t) => t.isExternal || t.id.startsWith('ext_'));

  // Automatically enforce External-Source Privacy Lock whenever external audio is present
  useEffect(() => {
    if (hasExternalSources && isPublic) {
      setIsPublic(false);
    }
  }, [hasExternalSources, isPublic]);

  // Debounced 500ms live search
  useEffect(() => {
    const trimmed = query.trim();
    if (!trimmed) {
      setResults([]);
      setCuratedUnlocked(false);
      setIsSearching(false);
      return;
    }

    const hidden = resolveHiddenCuratedCode(trimmed);
    if (hidden) {
      setCuratedUnlocked(true);
      setResults(hidden.tracks);
      setIsSearching(false);
      return;
    }

    setCuratedUnlocked(false);
    setLangFilter('all');
    setIsSearching(true);

    const timer = setTimeout(async () => {
      try {
        const hits = await searchTracks(trimmed);
        setResults(hits);
      } finally {
        setIsSearching(false);
      }
    }, 500);

    return () => clearTimeout(timer);
  }, [query]);

  const displayedResults = curatedUnlocked
    ? results.filter((t) => langFilter === 'all' || t.language === langFilter)
    : results;

  const makeDraftTrack = (song: Track): Track => ({
    ...song,
    id: `${song.id}_gen_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
  });

  const handleAddSingle = (song: Track) => {
    setDraftSongs((prev) => [...prev, makeDraftTrack(song)]);
    showToast(`Added "${song.title}" to draft`);
  };

  const handleAddAll = () => {
    if (displayedResults.length === 0) return;
    const stamped = displayedResults.map((s) => makeDraftTrack(s));
    setDraftSongs((prev) => [...prev, ...stamped]);
    showToast(`Added ${stamped.length} tracks to draft`);
  };

  const handleImportExternal = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = extUrl.trim();
    if (!cleanUrl) return;

    const extTrack: Track = {
      id: `ext_${Date.now()}_${Math.random().toString(36).slice(2, 6)}`,
      title: extTitle.trim() || 'External Audio Stream',
      artist: extArtist.trim() || 'Direct Link',
      album: 'External Import',
      artwork: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=600&auto=format&fit=crop',
      duration: 210,
      streamUrl: cleanUrl,
      isExternal: true,
    };

    setDraftSongs((prev) => [...prev, extTrack]);
    setExtTitle('');
    setExtArtist('');
    setExtUrl('');
    showToast('External track added (Playlist locked to Private)');
  };

  const handleRemoveDraft = (id: string) => {
    setDraftSongs((prev) => prev.filter((t) => t.id !== id));
  };

  const handleSavePlaylist = () => {
    if (draftSongs.length === 0) {
      showToast('Add at least one track before saving');
      return;
    }

    const newPlaylist: Playlist = {
      id: `pl_gen_${Date.now()}`,
      name: playlistName.trim() || 'My Custom Mix',
      description: hasExternalSources
        ? `${draftSongs.length} tracks · Private custom mix`
        : `${draftSongs.length} tracks · Generated mix`,
      coverImage:
        draftSongs[0]?.artwork ||
        'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=600&auto=format&fit=crop',
      trackIds: draftSongs.map((t) => t.id),
      tracks: draftSongs,
      isPublic: hasExternalSources ? false : isPublic,
      containsExternalSources: hasExternalSources,
      createdAt: Date.now(),
    };

    saveCustomPlaylist(newPlaylist);
    setView('library');
  };

  return (
    <div className="pb-36 pt-3 px-4 max-w-4xl mx-auto space-y-5">
      {/* Page Title */}
      <div className="flex items-center justify-between">
        <div>
          <h1 className="text-xl font-black tracking-tight flex items-center gap-2">
            <ListPlus className="w-5 h-5 text-[#26c6da] dark:text-[#d946ef]" />
            <span>Playlist Generator</span>
          </h1>
          <p className="text-xs opacity-70 mt-0.5">
            Curate custom full-length mixes or import direct audio URLs
          </p>
        </div>
      </div>

      {/* Playlist Metadata & Privacy Card */}
      <div className="rounded-3xl p-5 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 backdrop-blur-md space-y-4">
        <div>
          <label className="text-[11px] font-bold uppercase tracking-wider opacity-70 block mb-1.5">
            Playlist Name
          </label>
          <input
            type="text"
            value={playlistName}
            onChange={(e) => setPlaylistName(e.target.value)}
            placeholder="My Custom Mix"
            className="w-full px-4 py-2.5 rounded-xl text-sm font-semibold border bg-[#E0F7F9]/60 dark:bg-black/40 border-[#B2EBF2] dark:border-white/15 focus:outline-none focus:border-[#26c6da] dark:focus:border-[#d946ef]"
          />
        </div>

        <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
          <div className="flex items-center gap-2">
            {hasExternalSources ? (
              <Lock className="w-4 h-4 text-amber-500" />
            ) : (
              <Globe className="w-4 h-4 text-[#26c6da] dark:text-[#22d3ee]" />
            )}
            <div>
              <p className="text-xs font-bold">Post Publicly</p>
              <p className="text-[11px] opacity-70">
                {hasExternalSources
                  ? 'Private Only — Public sharing not available for this selection'
                  : isPublic
                  ? 'Discoverable in your library as a public mix'
                  : 'Private Only — saved locally on this device'}
              </p>
            </div>
          </div>

          <button
            type="button"
            disabled={hasExternalSources}
            onClick={() => setIsPublic((p) => !p)}
            className={`px-3.5 py-1.5 rounded-full text-xs font-bold transition-all ${
              hasExternalSources
                ? 'bg-amber-500/20 text-amber-700 dark:text-amber-300 border border-amber-500/30 cursor-not-allowed'
                : isPublic
                ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white'
                : 'bg-black/10 dark:bg-white/10 opacity-75'
            }`}
          >
            {hasExternalSources ? 'Private Only' : isPublic ? 'Public' : 'Private'}
          </button>
        </div>
      </div>

      {/* Source Switcher: Internal Search vs External URL */}
      <div className="grid grid-cols-2 p-1 rounded-2xl border bg-white/70 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10">
        <button
          type="button"
          onClick={() => setSourceMode('internal')}
          className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
            sourceMode === 'internal'
              ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white shadow'
              : 'opacity-70 hover:opacity-100'
          }`}
        >
          Search Full-Length Catalog
        </button>
        <button
          type="button"
          onClick={() => setSourceMode('external')}
          className={`py-2.5 rounded-xl text-xs font-bold transition-all ${
            sourceMode === 'external'
              ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white shadow'
              : 'opacity-70 hover:opacity-100'
          }`}
        >
          External Audio URL
        </button>
      </div>

      {sourceMode === 'internal' ? (
        <div className="space-y-3">
          <div className="relative">
            <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-50" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search tracks or artists to add..."
              className="w-full pl-10 pr-10 py-3 rounded-2xl text-sm border bg-white/80 dark:bg-white/5 border-[#B2EBF2] dark:border-white/15 focus:outline-none focus:border-[#26c6da] dark:focus:border-[#d946ef]"
            />
            {query && (
              <button
                type="button"
                onClick={() => setQuery('')}
                className="absolute right-3 top-1/2 -translate-y-1/2 p-1 opacity-60 hover:opacity-100"
              >
                <X className="w-4 h-4" />
              </button>
            )}
          </div>

          {/* Language Filter Pills & Add All */}
          {displayedResults.length > 0 && (
            <div className="flex flex-wrap items-center justify-between gap-2">
              {curatedUnlocked ? (
                <div className="flex items-center gap-1.5">
                  {(['all', 'hindi', 'english'] as const).map((lang) => (
                    <button
                      key={lang}
                      type="button"
                      onClick={() => setLangFilter(lang)}
                      className={`px-3 py-1.5 rounded-xl text-xs font-bold capitalize border transition-all ${
                        langFilter === lang
                          ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white border-transparent'
                          : 'bg-white/60 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10'
                      }`}
                    >
                      {lang}
                    </button>
                  ))}
                </div>
              ) : (
                <span className="text-xs opacity-65">{displayedResults.length} results</span>
              )}

              <button
                type="button"
                onClick={handleAddAll}
                className="px-3.5 py-1.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] flex items-center gap-1.5 shadow"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>+ Add All ({displayedResults.length})</span>
              </button>
            </div>
          )}

          {isSearching && (
            <div className="py-8 flex flex-col items-center gap-2 opacity-70">
              <Loader2 className="w-5 h-5 animate-spin text-[#26c6da] dark:text-[#d946ef]" />
              <span className="text-xs">Searching full-length streams...</span>
            </div>
          )}

          {!isSearching && displayedResults.length > 0 && (
            <div className="rounded-3xl p-3 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 divide-y divide-[#B2EBF2]/50 dark:divide-white/10 max-h-80 overflow-y-auto">
              {displayedResults.map((song) => (
                <div key={song.id} className="py-2.5 px-1 flex items-center justify-between gap-3">
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <img
                      src={song.artwork}
                      alt={song.title}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <h4 className="text-xs font-bold truncate">{song.title}</h4>
                      <p className="text-[11px] opacity-65 truncate">{song.artist}</p>
                    </div>
                  </div>
                  <div className="flex items-center gap-1 shrink-0">
                    <button
                      type="button"
                      onClick={() => handleAddSingle(song)}
                      className="px-3 py-1.5 rounded-xl text-xs font-bold bg-[#26c6da] dark:bg-[#d946ef] text-white active:scale-95 transition-transform"
                    >
                      + Add
                    </button>
                    <SongActionMenu track={song} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      ) : (
        <form
          onSubmit={handleImportExternal}
          className="rounded-3xl p-5 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 space-y-3"
        >
          <div className="flex items-center gap-2 text-xs font-bold">
            <Link2 className="w-4 h-4 text-[#26c6da] dark:text-[#22d3ee]" />
            <span>Import Direct Audio Stream URL</span>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
            <input
              type="text"
              value={extTitle}
              onChange={(e) => setExtTitle(e.target.value)}
              placeholder="Track Title"
              className="px-3.5 py-2.5 rounded-xl text-xs border bg-[#E0F7F9]/60 dark:bg-black/40 border-[#B2EBF2] dark:border-white/15 focus:outline-none"
            />
            <input
              type="text"
              value={extArtist}
              onChange={(e) => setExtArtist(e.target.value)}
              placeholder="Artist Name"
              className="px-3.5 py-2.5 rounded-xl text-xs border bg-[#E0F7F9]/60 dark:bg-black/40 border-[#B2EBF2] dark:border-white/15 focus:outline-none"
            />
          </div>
          <input
            type="url"
            required
            value={extUrl}
            onChange={(e) => setExtUrl(e.target.value)}
            placeholder="https://example.com/audio.mp3"
            className="w-full px-3.5 py-2.5 rounded-xl text-xs font-mono border bg-[#E0F7F9]/60 dark:bg-black/40 border-[#B2EBF2] dark:border-white/15 focus:outline-none"
          />
          <button
            type="submit"
            className="w-full py-2.5 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] flex items-center justify-center gap-2"
          >
            <Plus className="w-4 h-4" />
            <span>Add External Track</span>
          </button>
        </form>
      )}

      {/* Draft Queue Card */}
      <div className="rounded-3xl p-5 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider opacity-75">
            Draft Queue ({draftSongs.length} Tracks)
          </h3>
          {draftSongs.length > 0 && (
            <button
              type="button"
              onClick={() => setDraftSongs([])}
              className="text-xs font-semibold text-rose-500 hover:underline"
            >
              Clear All
            </button>
          )}
        </div>

        {draftSongs.length === 0 ? (
          <p className="text-xs opacity-60 py-6 text-center">
            No tracks added yet. Search songs or import an external audio link above.
          </p>
        ) : (
          <div className="divide-y divide-[#B2EBF2]/50 dark:divide-white/10 max-h-72 overflow-y-auto">
            {draftSongs.map((song, idx) => (
              <div key={song.id} className="py-2.5 flex items-center justify-between gap-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="text-xs font-mono opacity-55 w-5 text-center">{idx + 1}</span>
                  <img
                    src={song.artwork}
                    alt={song.title}
                    referrerPolicy="no-referrer"
                    className="w-9 h-9 rounded-lg object-cover shrink-0"
                  />
                  <div className="min-w-0 flex-1">
                    <p className="text-xs font-bold truncate">{song.title}</p>
                    <p className="text-[11px] opacity-65 truncate">{song.artist}</p>
                  </div>
                </div>
                <button
                  type="button"
                  onClick={() => handleRemoveDraft(song.id)}
                  className="p-2 text-rose-500 hover:bg-rose-500/10 rounded-xl"
                  aria-label="Remove track from draft"
                >
                  <Trash2 className="w-4 h-4" />
                </button>
              </div>
            ))}
          </div>
        )}

        <button
          type="button"
          onClick={handleSavePlaylist}
          disabled={draftSongs.length === 0}
          className="w-full py-3.5 rounded-2xl text-xs font-bold text-white bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] shadow-lg flex items-center justify-center gap-2 disabled:opacity-40 active:scale-98 transition-all"
        >
          {draftSongs.length > 0 ? <Check className="w-4 h-4" /> : <Save className="w-4 h-4" />}
          <span>Save Playlist to Library</span>
        </button>
      </div>
    </div>
  );
};
