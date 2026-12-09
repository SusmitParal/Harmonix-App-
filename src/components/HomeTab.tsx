import React, { useEffect, useState } from 'react';
import {
  AudioLines,
  ChevronRight,
  Heart,
  Play,
  Volume2,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import {
  CURATED_CATALOG,
  musicApiService,
} from '../services/musicApiService';
import { Track } from '../types/music';

interface ShelfSection {
  id: string;
  title: string;
  subtitle: string;
  tracks: Track[];
}

export const HomeTab: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    playTrack,
    togglePlayPause,
    likedTrackIds,
    toggleFavorite,
    setIsFullScreenPlayerOpen,
  } = usePlayer();

  const [activeMood, setActiveMood] = useState('All');
  const [shelves, setShelves] = useState<ShelfSection[]>([]);
  const [selectedShelf, setSelectedShelf] = useState<ShelfSection | null>(null);

  // Initialize shelf data
  useEffect(() => {
    const loadShelves = async () => {
      const trending = await musicApiService.getTrendingTracks();
      const arijit = await musicApiService.getPickedForYou();
      const electronic = await musicApiService.getElectronicMasterTracks();
      const lofi = await musicApiService.getChillLofiTracks();
      const acoustic = await musicApiService.getAcousticVocalTracks();

      setShelves([
        {
          id: 'trending',
          title: 'Trending Global',
          subtitle: 'Handpicked for your current vibe',
          tracks: trending,
        },
        {
          id: 'arijit',
          title: 'Picked for You: Arijit Singh',
          subtitle: 'Soulful vocals mastered in 320 kbps AAC',
          tracks: arijit,
        },
        {
          id: 'electronic',
          title: 'Electronic & Synth Master',
          subtitle: 'Punchy low-end & studio stereo clarity',
          tracks: electronic,
        },
        {
          id: 'lofi',
          title: 'Chill & Lo-Fi Beats',
          subtitle: 'Warm late-night focus grooves',
          tracks: lofi,
        },
        {
          id: 'acoustic',
          title: 'Acoustic & Vocal Unplugged',
          subtitle: 'Natural room acoustics and crisp strings',
          tracks: acoustic,
        },
      ]);
    };

    loadShelves();
  }, []);

  const moodFilters = ['All', 'Electronic', 'Arijit Singh', 'Global Hits', 'Lo-Fi Chill', 'Acoustic'];

  const heroTrack = CURATED_CATALOG[0];

  return (
    <div className="pb-36 pt-2 px-4 max-w-5xl mx-auto space-y-6">
      {/* Featured Hero Banner */}
      <div className="relative rounded-3xl overflow-hidden border border-white/10 shadow-2xl bg-gradient-to-br from-violet-950/80 via-[#131626] to-[#0d0f15]">
        <div className="absolute inset-0 bg-gradient-to-r from-black/90 via-black/60 to-transparent z-10" />
        <img
          src={heroTrack.artwork}
          alt={heroTrack.title}
          className="absolute right-0 top-0 bottom-0 w-2/3 h-full object-cover opacity-60 filter blur-xs"
        />

        <div className="relative z-20 p-5 sm:p-7 max-w-md">
          <div className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full bg-violet-600/30 border border-violet-400/40 text-[10px] font-bold text-violet-300 tracking-wider uppercase mb-3">
            <AudioLines className="w-3 h-3 text-violet-400" />
            <span>320 kbps Hi-Fi Studio Master</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-extrabold text-white leading-tight mb-1">
            {heroTrack.title}
          </h2>
          <p className="text-xs text-slate-300 mb-4 line-clamp-2">
            Stream full-length tracks at 320 kbps AAC with 5-band graphic EQ, LUFS volume normalization, and zero-clipping peak limiting.
          </p>

          <div className="flex items-center gap-3">
            <button
              onClick={() => {
                if (currentTrack?.id === heroTrack.id) {
                  togglePlayPause();
                } else {
                  playTrack(heroTrack, CURATED_CATALOG);
                }
              }}
              className="px-5 py-2.5 bg-gradient-to-r from-violet-600 to-purple-600 hover:from-violet-500 hover:to-purple-500 text-white font-semibold text-xs rounded-xl flex items-center gap-2 shadow-lg shadow-violet-900/50 active:scale-95 transition-all"
            >
              <Play className="w-4 h-4 fill-white text-white" />
              <span>{isPlaying && currentTrack?.id === heroTrack.id ? 'Pause' : 'Play Hi-Fi'}</span>
            </button>

            <button
              onClick={() => setIsFullScreenPlayerOpen(true)}
              className="px-4 py-2.5 bg-white/10 hover:bg-white/15 text-slate-200 text-xs font-semibold rounded-xl border border-white/10 transition-colors"
            >
              Equalizer &amp; Audio
            </button>
          </div>
        </div>
      </div>

      {/* Mood / Category Segmented Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
        {moodFilters.map((mood) => (
          <button
            key={mood}
            onClick={() => setActiveMood(mood)}
            className={`min-h-[44px] px-4 py-2 rounded-xl text-xs font-medium whitespace-nowrap shrink-0 transition-all border ${
              activeMood === mood
                ? 'bg-violet-600 text-white border-violet-400 shadow-md shadow-violet-900/30 font-semibold'
                : 'bg-white/5 text-slate-300 border-white/5 hover:text-white hover:bg-white/10'
            }`}
          >
            {mood}
          </button>
        ))}
      </div>

      {/* Vertical Scrollable Shelves with Horizontal Cards */}
      <div className="space-y-7">
        {shelves
          .filter((s) => {
            if (activeMood === 'All') return true;
            if (activeMood === 'Electronic') return s.id === 'electronic' || s.id === 'trending';
            if (activeMood === 'Arijit Singh') return s.id === 'arijit';
            if (activeMood === 'Global Hits') return s.id === 'trending';
            if (activeMood === 'Lo-Fi Chill') return s.id === 'lofi';
            if (activeMood === 'Acoustic') return s.id === 'acoustic';
            return true;
          })
          .map((shelf) => (
            <section key={shelf.id} className="space-y-3">
              {/* Shelf Header */}
              <div className="flex items-end justify-between">
                <div>
                  <h3 className="text-base sm:text-lg font-bold text-white tracking-tight">
                    {shelf.title}
                  </h3>
                  <p className="text-xs text-slate-400 mt-0.5">
                    {shelf.subtitle}
                  </p>
                </div>

                <button
                  onClick={() => setSelectedShelf(shelf)}
                  className="min-h-[44px] flex items-center gap-0.5 text-xs font-semibold text-violet-400 hover:text-violet-300 tracking-wider uppercase whitespace-nowrap active:scale-95 transition-colors"
                >
                  <span>SHOW ALL</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Horizontal Scroll Shelf Cards */}
              <div className="flex gap-4 overflow-x-auto no-scrollbar pb-2 pt-1 -mx-4 px-4 sm:mx-0 sm:px-0">
                {shelf.tracks.map((track) => {
                  const isCurrent = currentTrack?.id === track.id;
                  const isThisPlaying = isCurrent && isPlaying;
                  const isLiked = likedTrackIds.has(track.id);

                  return (
                    <div
                      key={track.id}
                      onClick={() => playTrack(track, shelf.tracks)}
                      className="group cursor-pointer w-36 sm:w-40 shrink-0 select-none"
                    >
                      {/* Artwork Card */}
                      <div className="relative aspect-square rounded-2xl overflow-hidden bg-slate-800 border border-white/5 shadow-md mb-2">
                        <img
                          src={track.artwork}
                          alt={track.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />

                        {/* Hover / Active Play Button Overlay */}
                        <div
                          className={`absolute inset-0 bg-black/40 flex items-center justify-center transition-opacity ${
                            isThisPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <div className="w-10 h-10 rounded-full bg-violet-600 text-white flex items-center justify-center shadow-lg shadow-violet-900/60 transform transition-transform group-hover:scale-110">
                            {isThisPlaying ? (
                              <Volume2 className="w-5 h-5 animate-pulse text-white" />
                            ) : (
                              <Play className="w-5 h-5 fill-white text-white ml-0.5" />
                            )}
                          </div>
                        </div>

                        {/* Favorite Button */}
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(track);
                          }}
                          className="absolute top-2 right-2 min-h-[32px] min-w-[32px] rounded-full bg-black/50 backdrop-blur-xs flex items-center justify-center text-white/80 hover:text-rose-400 transition-colors"
                          aria-label="Like song"
                        >
                          <Heart
                            className={`w-3.5 h-3.5 ${
                              isLiked ? 'fill-rose-500 text-rose-500' : 'text-white'
                            }`}
                          />
                        </button>
                      </div>

                      {/* Single-line Title and Artist */}
                      <h4
                        className={`text-xs font-semibold truncate ${
                          isCurrent ? 'text-violet-400 font-bold' : 'text-white group-hover:text-violet-300'
                        }`}
                      >
                        {track.title}
                      </h4>
                      <p className="text-[11px] text-slate-400 truncate mt-0.5">
                        {track.artist}
                      </p>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
      </div>

      {/* "SHOW ALL" Expanded Category Modal / Sheet */}
      {selectedShelf && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <div
            className="fixed inset-0 bg-black/80 backdrop-blur-md"
            onClick={() => setSelectedShelf(null)}
          />
          <div className="relative w-full max-w-2xl bg-[#121522] border border-white/10 rounded-3xl p-6 shadow-2xl text-slate-200 z-10 max-h-[85vh] flex flex-col animate-in zoom-in-95 duration-150">
            {/* Header */}
            <div className="flex items-center justify-between pb-3 border-b border-white/10">
              <div>
                <h3 className="text-lg font-bold text-white">{selectedShelf.title}</h3>
                <p className="text-xs text-slate-400">{selectedShelf.subtitle}</p>
              </div>
              <button
                onClick={() => setSelectedShelf(null)}
                className="min-h-[44px] min-w-[44px] flex items-center justify-center text-slate-400 hover:text-white"
                aria-label="Close"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            {/* Actions: Play All */}
            <div className="py-3 flex items-center gap-3">
              <button
                onClick={() => {
                  if (selectedShelf.tracks.length > 0) {
                    playTrack(selectedShelf.tracks[0], selectedShelf.tracks);
                    setSelectedShelf(null);
                  }
                }}
                className="px-4 py-2 bg-violet-600 hover:bg-violet-500 text-white font-semibold text-xs rounded-xl flex items-center gap-2 active:scale-95 transition-all"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Play All ({selectedShelf.tracks.length})</span>
              </button>
            </div>

            {/* List */}
            <div className="overflow-y-auto no-scrollbar flex-1 divide-y divide-white/5">
              {selectedShelf.tracks.map((track, idx) => (
                <div
                  key={track.id}
                  onClick={() => {
                    playTrack(track, selectedShelf.tracks);
                    setSelectedShelf(null);
                  }}
                  className="py-2.5 px-2 flex items-center gap-3 hover:bg-white/5 rounded-xl cursor-pointer transition-colors"
                >
                  <span className="text-xs font-mono text-slate-500 w-5 text-center">
                    {idx + 1}
                  </span>
                  <img
                    src={track.artwork}
                    alt={track.title}
                    className="w-10 h-10 rounded-lg object-cover"
                  />
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs font-semibold text-white truncate">{track.title}</h4>
                    <p className="text-[11px] text-slate-400 truncate">{track.artist}</p>
                  </div>
                  <span className="text-[11px] font-mono text-violet-400">
                    {Math.floor(track.duration / 60)}:{(track.duration % 60).toString().padStart(2, '0')}
                  </span>
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
