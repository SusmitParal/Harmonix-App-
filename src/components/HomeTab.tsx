import React, { useEffect, useRef, useState, useCallback } from 'react';
import {
  AudioLines,
  ChevronRight,
  Heart,
  Loader2,
  Play,
  Shuffle,
  Volume2,
  X,
} from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import {
  CURATED_CATALOG,
  filterHomeSongs,
  musicApiService,
  normalizeTrackIdentity,
} from '../services/musicApiService';
import { Track } from '../types/music';
import { SongActionMenu } from './SongActionMenu';

interface ShelfSection {
  id: string;
  title: string;
  subtitle: string;
  tracks: Track[];
}

// Comma-separated queries are split in parallel on the server so each artist gets full coverage!
const DYNAMIC_EXTRA_SHELVES = [
  { query: 'Sabrina Carpenter,Dua Lipa,Olivia Rodrigo', title: 'Hollywood Pop Anthems', subtitle: 'Chart-topping English pop & dance hits' },
  { query: 'The Weeknd,Post Malone,Bruno Mars', title: 'Midnight R&B & Synth', subtitle: 'Late-night English R&B and synthwave grooves' },
  { query: 'Ed Sheeran,Coldplay,Shawn Mendes', title: 'Acoustic & Stadium Pop', subtitle: 'Global English sing-alongs and warm guitars' },
  { query: 'BTS,BLACKPINK,Jungkook,NewJeans', title: 'K-Pop Global Wave', subtitle: 'Dynamite, How You Like That & Korean pop hits' },
  { query: 'Bad Bunny,Shakira,Luis Fonsi,J Balvin', title: 'Latin & Reggaeton Fiesta', subtitle: 'Despacito, Mi Gente & global Latin rhythms' },
  { query: 'Imagine Dragons,Maroon 5,OneRepublic', title: 'Global Pop-Rock & Energy', subtitle: 'High-impact English anthems and driving drums' },
  { query: 'Ariana Grande,Justin Bieber,Selena Gomez', title: 'Mainstream Pop Icons', subtitle: 'Smooth vocals and studio-mastered pop' },
  { query: 'Pritam,Shreya Ghoshal,KK,Atif Aslam', title: 'Bollywood Evergreen & Soul', subtitle: 'Timeless Hindi soundtracks in 320 kbps AAC' },
  { query: 'Eminem,Drake,Travis Scott,Kendrick Lamar', title: 'Global Hip-Hop & Rap', subtitle: 'Hard-hitting beats and lyrical flows' },
  { query: 'Marshmello,Martin Garrix,Avicii,Calvin Harris', title: 'EDM Festival & Club', subtitle: 'Mainstage drops and crisp stereo widening' },
  { query: 'Diljit Dosanjh,Karan Aujla,Badshah,AP Dhillon', title: 'Punjabi & Desi Club', subtitle: 'High-energy Punjabi hits and bass grooves' },
  { query: 'Kenshi Yonezu,YOASOBI,LiSA anime', title: 'J-Pop & Anime Soundtracks', subtitle: 'Japanese pop anthems and energetic themes' },
  { query: 'Linkin Park,Queen,Nirvana,AC DC', title: 'Classic & Alternative Rock', subtitle: 'Guitar-driven legends and iconic rock anthems' },
  { query: 'Rihanna,Beyonce,SZA,Doja Cat', title: 'Global R&B & Pop Queens', subtitle: 'Soulful powerhouse vocals and club hits' },
  { query: 'lofi chillhop,ambient study beats', title: 'Deep Focus & Lo-Fi Beats', subtitle: 'Warm beats for late-night study and flow' },
  { query: 'electronic house,techno trance', title: 'HearThis & Audius Club Floor', subtitle: 'Fresh independent DJ tracks and electronic cuts' },
  { query: '90s bollywood hits,kumar sanu,alka yagnik', title: '90s Bollywood Nostalgia', subtitle: 'Golden era Hindi classics' },
  { query: '80s english pop,michael jackson,abba', title: '80s & Retro Classics', subtitle: 'Timeless synth-pop and disco gold' },
  { query: 'A.R. Rahman,Sonu Nigam,Sunidhi Chauhan', title: 'Master Composers & Voices', subtitle: 'Iconic orchestral Bollywood scores' },
  { query: 'classical piano,jazz instrumental,archive', title: 'Acoustic Jazz & Classical', subtitle: 'Unplugged instruments and open archive sessions' },
];

export const HomeTab: React.FC = () => {
  const {
    currentTrack,
    isPlaying,
    playTrack,
    shufflePlayTracks,
    togglePlayPause,
    likedTrackIds,
    toggleFavorite,
    setIsFullScreenPlayerOpen,
    registerTracks,
    showToast,
  } = usePlayer();

  const [activeMood, setActiveMood] = useState('All');
  const [shelves, setShelves] = useState<ShelfSection[]>([]);
  const [selectedShelf, setSelectedShelf] = useState<ShelfSection | null>(null);
  const [shelfCursor, setShelfCursor] = useState(0);
  const [isLoadingMore, setIsLoadingMore] = useState(false);

  const sentinelRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    const loadInitialShelves = async () => {
      const [hollywood, taylor, billie, alan, arijit, trending] = await Promise.all([
        musicApiService.getHollywoodTrendingTracks(),
        musicApiService.getAcousticVocalTracks(),
        musicApiService.getChillLofiTracks(),
        musicApiService.getElectronicMasterTracks(),
        musicApiService.getPickedForYou(),
        musicApiService.getTrendingTracks(),
      ]);

      const deduped = filterHomeSongs([
        {
          id: 'hollywood',
          title: 'Hollywood & Global Hits',
          subtitle: 'English chart-toppers mastered in full length',
          tracks: hollywood,
        },
        {
          id: 'taylor',
          title: 'Spotlight: Taylor Swift',
          subtitle: 'Cruel Summer, Anti-Hero, Love Story & eras hits',
          tracks: taylor,
        },
        {
          id: 'billie',
          title: 'Spotlight: Billie Eilish',
          subtitle: 'BIRDS OF A FEATHER, bad guy, lovely & deep cuts',
          tracks: billie,
        },
        {
          id: 'alan',
          title: 'Spotlight: Alan Walker & EDM',
          subtitle: 'Faded, Alone, On My Way & high-energy electronic',
          tracks: alan,
        },
        {
          id: 'arijit',
          title: 'Bollywood Favorites: Arijit Singh',
          subtitle: 'Soulful Hindi hits in 320 kbps AAC',
          tracks: arijit,
        },
        {
          id: 'trending',
          title: 'Trending Across Regions',
          subtitle: 'Top English & Hindi tracks playing right now',
          tracks: trending,
        },
      ]);

      deduped.forEach((s) => registerTracks(s.tracks));
      setShelves(deduped);
    };

    loadInitialShelves();
  }, [registerTracks]);

  const loadMoreShelves = useCallback(async () => {
    if (isLoadingMore) return;
    setIsLoadingMore(true);

    try {
      const totalTemplates = DYNAMIC_EXTRA_SHELVES.length;
      const pageNum = Math.floor(shelfCursor / totalTemplates) + 1;
      const offsetA = shelfCursor % totalTemplates;
      const offsetB = (shelfCursor + 1) % totalTemplates;

      const batchMetas = [DYNAMIC_EXTRA_SHELVES[offsetA], DYNAMIC_EXTRA_SHELVES[offsetB]];

      // Collect ALL existing normalized identities across already loaded shelves so ZERO tracks repeat
      const existingIdentities = new Set<string>();
      shelves.forEach((s) =>
        s.tracks.forEach((t) => existingIdentities.add(normalizeTrackIdentity(t.title, t.artist)))
      );

      const fetchedPromises = batchMetas.map(async (meta, idx) => {
        const tracks = await musicApiService.search(meta.query, pageNum);
        const freshTracks: Track[] = [];
        for (const t of tracks) {
          const identity = normalizeTrackIdentity(t.title, t.artist);
          if (!existingIdentities.has(identity)) {
            existingIdentities.add(identity);
            freshTracks.push(t);
          }
        }

        const suffix = pageNum > 1 ? ` · Deep Cuts Vol. ${pageNum}` : '';
        return {
          id: `extra_${shelfCursor + idx}_${Date.now()}`,
          title: `${meta.title}${suffix}`,
          subtitle: meta.subtitle,
          tracks: freshTracks,
        };
      });

      const newRawShelves = await Promise.all(fetchedPromises);
      const validShelves = newRawShelves.filter((s) => s.tracks.length >= 4);

      validShelves.forEach((s) => registerTracks(s.tracks));
      if (validShelves.length > 0) {
        setShelves((prev) => [...prev, ...validShelves]);
      }
      setShelfCursor((prev) => prev + 2);
    } catch {
      showToast('Could not load additional shelves right now');
    } finally {
      setIsLoadingMore(false);
    }
  }, [isLoadingMore, shelfCursor, shelves, registerTracks, showToast]);

  // Truly endless infinite scroll IntersectionObserver (cycles deeper pages on wrap)
  useEffect(() => {
    const el = sentinelRef.current;
    if (!el) return;

    const observer = new IntersectionObserver(
      (entries) => {
        if (entries[0].isIntersecting && !isLoadingMore) {
          loadMoreShelves();
        }
      },
      { rootMargin: '300px' }
    );

    observer.observe(el);
    return () => {
      observer.unobserve(el);
    };
  }, [isLoadingMore, loadMoreShelves]);

  const moodFilters = ['All', 'Hollywood Hits', 'Taylor Swift', 'Billie Eilish', 'Alan Walker', 'Bollywood'];
  const heroTrack = CURATED_CATALOG[5] || CURATED_CATALOG[0];

  return (
    <div className="pb-36 pt-3 px-4 max-w-5xl mx-auto space-y-6">
      {/* Featured Hero Banner */}
      <div className="relative rounded-3xl overflow-hidden border border-[#B2EBF2] dark:border-white/10 shadow-xl bg-white/75 dark:bg-white/5 backdrop-blur-md">
        <div className="hidden dark:block absolute inset-0 bg-gradient-to-r from-[#0f0518]/95 via-[#0f0518]/75 to-transparent z-10" />
        <div className="dark:hidden absolute inset-0 bg-gradient-to-r from-[#E0F7F9]/95 via-[#E0F7F9]/80 to-transparent z-10" />
        <img
          src={heroTrack.artwork}
          alt={heroTrack.title}
          className="absolute right-0 top-0 bottom-0 w-2/3 h-full object-cover opacity-55 dark:opacity-50"
        />

        <div className="relative z-20 p-5 sm:p-7 max-w-md">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-[#26c6da]/20 dark:bg-[#d946ef]/20 border border-[#26c6da]/40 dark:border-[#d946ef]/40 text-[10px] font-bold text-[#00796B] dark:text-[#d946ef] tracking-wider uppercase mb-3">
            <AudioLines className="w-3 h-3" />
            <span>Global + Bollywood · 320 kbps Hi-Fi</span>
          </div>

          <h2 className="text-xl sm:text-2xl font-black leading-tight mb-1">{heroTrack.title}</h2>
          <p className="text-xs opacity-75 mb-4 line-clamp-2">
            Multi-source Hollywood, K-Pop, Latin, EDM &amp; Bollywood catalog with verified zero-malware CDN playback and endless unique shelves.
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
              className="px-5 py-2.5 bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white font-bold text-xs rounded-xl flex items-center gap-2 shadow-lg active:scale-95 transition-all"
            >
              <Play className="w-4 h-4 fill-white text-white" />
              <span>{isPlaying && currentTrack?.id === heroTrack.id ? 'Pause' : 'Play Hi-Fi'}</span>
            </button>

            <button
              onClick={() => setIsFullScreenPlayerOpen(true)}
              className="px-4 py-2.5 bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 text-xs font-bold rounded-xl border border-[#B2EBF2] dark:border-white/15 transition-colors"
            >
              6-Band EQ &amp; Audio
            </button>
          </div>
        </div>
      </div>

      {/* Mood Filter Tabs */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
        {moodFilters.map((mood) => (
          <button
            key={mood}
            onClick={() => setActiveMood(mood)}
            className={`min-h-[42px] px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap shrink-0 transition-all border ${
              activeMood === mood
                ? 'bg-[#26c6da] dark:bg-[#d946ef] text-white border-transparent shadow-md'
                : 'bg-white/70 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 hover:bg-white dark:hover:bg-white/10'
            }`}
          >
            {mood}
          </button>
        ))}
      </div>

      {/* Endless Vertical Shelves */}
      <div className="space-y-7">
        {shelves
          .filter((s) => {
            if (activeMood === 'All') return true;
            if (activeMood === 'Hollywood Hits') return s.id === 'hollywood' || s.id === 'trending' || s.id.startsWith('extra_');
            if (activeMood === 'Taylor Swift') return s.id === 'taylor';
            if (activeMood === 'Billie Eilish') return s.id === 'billie';
            if (activeMood === 'Alan Walker') return s.id === 'alan';
            if (activeMood === 'Bollywood') return s.id === 'arijit' || s.id === 'trending';
            return true;
          })
          .map((shelf) => (
            <section key={shelf.id} className="space-y-3">
              <div className="flex items-end justify-between">
                <div>
                  <h3 className="text-base sm:text-lg font-extrabold tracking-tight">
                    {shelf.title}
                  </h3>
                  <p className="text-xs opacity-70 mt-0.5">{shelf.subtitle}</p>
                </div>

                <button
                  onClick={() => setSelectedShelf(shelf)}
                  className="min-h-[40px] flex items-center gap-0.5 text-xs font-bold text-[#00897B] dark:text-[#22d3ee] tracking-wider uppercase whitespace-nowrap active:scale-95 transition-colors"
                >
                  <span>SHOW ALL</span>
                  <ChevronRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="flex gap-3.5 overflow-x-auto no-scrollbar pb-2 pt-1 -mx-4 px-4 sm:mx-0 sm:px-0">
                {shelf.tracks.map((track) => {
                  const isCurrent = currentTrack?.id === track.id;
                  const isThisPlaying = isCurrent && isPlaying;
                  const isLiked = likedTrackIds.has(track.id);

                  return (
                    <div
                      key={track.id}
                      onClick={() => playTrack(track, shelf.tracks, 0, shelf.title)}
                      className="group cursor-pointer w-36 sm:w-40 shrink-0 select-none p-2 rounded-2xl border bg-white/70 hover:bg-white dark:bg-white/5 dark:hover:bg-white/10 border-[#B2EBF2] hover:border-[#80DEEA] dark:border-white/5 dark:hover:border-[#d946ef] backdrop-blur-md transition-all"
                    >
                      <div className="relative aspect-square rounded-xl overflow-hidden mb-2 bg-black/10 dark:bg-black/30">
                        <img
                          src={track.artwork}
                          alt={track.title}
                          referrerPolicy="no-referrer"
                          className="w-full h-full object-cover transition-transform duration-300 group-hover:scale-105"
                        />

                        <div
                          className={`absolute inset-0 bg-black/35 flex items-center justify-center transition-opacity ${
                            isThisPlaying ? 'opacity-100' : 'opacity-0 group-hover:opacity-100'
                          }`}
                        >
                          <div className="w-10 h-10 rounded-full bg-[#26c6da] dark:bg-[#d946ef] text-white flex items-center justify-center shadow-lg transform transition-transform group-hover:scale-110">
                            {isThisPlaying ? (
                              <Volume2 className="w-5 h-5 animate-pulse text-white" />
                            ) : (
                              <Play className="w-5 h-5 fill-white text-white ml-0.5" />
                            )}
                          </div>
                        </div>

                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            toggleFavorite(track);
                          }}
                          className="absolute top-2 right-2 min-h-[30px] min-w-[30px] rounded-full bg-black/50 backdrop-blur-xs flex items-center justify-center text-white hover:text-rose-400 transition-colors"
                          aria-label="Like song"
                        >
                          <Heart className={`w-3.5 h-3.5 ${isLiked ? 'fill-rose-500 text-rose-500' : 'text-white'}`} />
                        </button>
                      </div>

                      <h4
                        className={`text-xs font-bold truncate ${
                          isCurrent ? 'text-[#00897B] dark:text-[#d946ef]' : ''
                        }`}
                      >
                        {track.title}
                      </h4>
                      <p className="text-[11px] opacity-65 truncate mt-0.5">{track.artist}</p>
                    </div>
                  );
                })}
              </div>
            </section>
          ))}
      </div>

      {/* Truly Endless Infinite Scroll Sentinel & Load More Trigger */}
      <div ref={sentinelRef} className="py-8 flex flex-col items-center justify-center gap-3">
        {isLoadingMore ? (
          <div className="flex items-center gap-2 text-xs font-bold opacity-75">
            <Loader2 className="w-5 h-5 animate-spin text-[#26c6da] dark:text-[#d946ef]" />
            <span>Loading more unique music shelves...</span>
          </div>
        ) : (
          <button
            onClick={loadMoreShelves}
            className="px-6 py-3 rounded-2xl text-xs font-bold border border-[#B2EBF2] dark:border-white/15 bg-white/80 dark:bg-white/10 hover:bg-white dark:hover:bg-white/15 shadow transition-all active:scale-95"
          >
            Load More Shelves
          </button>
        )}
      </div>

      {/* Expanded Shelf Modal */}
      {selectedShelf && (
        <div className="fixed inset-0 z-[70] flex items-center justify-center p-4">
          <div className="fixed inset-0 bg-black/75 backdrop-blur-md" onClick={() => setSelectedShelf(null)} />
          <div className="relative w-full max-w-2xl rounded-3xl p-6 shadow-2xl z-10 max-h-[85vh] flex flex-col border bg-white dark:bg-[#140722] border-[#B2EBF2] dark:border-white/15 text-[#004D40] dark:text-white">
            <div className="flex items-center justify-between pb-3 border-b border-[#B2EBF2] dark:border-white/10">
              <div>
                <h3 className="text-lg font-extrabold">{selectedShelf.title}</h3>
                <p className="text-xs opacity-70">{selectedShelf.subtitle}</p>
              </div>
              <button
                onClick={() => setSelectedShelf(null)}
                className="min-h-[40px] min-w-[40px] flex items-center justify-center rounded-xl hover:bg-black/5 dark:hover:bg-white/10"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <div className="py-3 flex items-center gap-2.5">
              <button
                onClick={() => {
                  if (selectedShelf.tracks.length > 0) {
                    playTrack(selectedShelf.tracks[0], selectedShelf.tracks, 0, selectedShelf.title);
                    setSelectedShelf(null);
                  }
                }}
                className="px-4 py-2 bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white font-bold text-xs rounded-xl flex items-center gap-2 shadow"
              >
                <Play className="w-3.5 h-3.5 fill-white" />
                <span>Play All ({selectedShelf.tracks.length})</span>
              </button>

              <button
                onClick={() => {
                  if (selectedShelf.tracks.length > 0) {
                    shufflePlayTracks(selectedShelf.tracks, selectedShelf.title);
                    setSelectedShelf(null);
                  }
                }}
                className="px-4 py-2 rounded-xl text-xs font-bold border border-[#26c6da]/40 dark:border-[#d946ef]/40 bg-[#26c6da]/10 dark:bg-[#d946ef]/15 flex items-center gap-2"
              >
                <Shuffle className="w-3.5 h-3.5" />
                <span>Shuffle</span>
              </button>
            </div>

            <div className="overflow-y-auto no-scrollbar flex-1 divide-y divide-[#B2EBF2]/50 dark:divide-white/10">
              {selectedShelf.tracks.map((track, idx) => (
                <div
                  key={track.id}
                  onClick={() => {
                    playTrack(track, selectedShelf.tracks, 0, selectedShelf.title);
                    setSelectedShelf(null);
                  }}
                  className="py-2.5 px-2 flex items-center gap-3 hover:bg-black/5 dark:hover:bg-white/5 rounded-xl cursor-pointer transition-colors"
                >
                  <span className="text-xs font-mono opacity-55 w-5 text-center">{idx + 1}</span>
                  <img src={track.artwork} alt={track.title} className="w-10 h-10 rounded-lg object-cover" />
                  <div className="min-w-0 flex-1">
                    <h4 className="text-xs font-bold truncate">{track.title}</h4>
                    <p className="text-[11px] opacity-65 truncate">{track.artist}</p>
                  </div>
                  <span className="text-[11px] font-mono opacity-75">
                    {Math.floor(track.duration / 60)}:{(track.duration % 60).toString().padStart(2, '0')}
                  </span>
                  <SongActionMenu track={track} />
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
