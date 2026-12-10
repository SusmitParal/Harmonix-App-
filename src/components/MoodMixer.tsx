import React, { useEffect, useState } from 'react';
import { Activity, CloudSun, Loader2, Play, Search, Sparkles } from 'lucide-react';
import { usePlayer } from '../context/PlayerContext';
import { resolveHiddenCuratedCode, CURATED_PARTY100_TRACKS, CURATED_TRIP100_TRACKS } from '../services/curatedPlaylists';
import { CURATED_CATALOG, searchTracks } from '../services/musicApiService';
import { Track } from '../types/music';
import { SongActionMenu } from './SongActionMenu';

interface MoodProfile {
  id: string;
  label: string;
  queries: string[];
  fallbackTracks: Track[];
}

const MOOD_PROFILES: MoodProfile[] = [
  {
    id: 'focus',
    label: 'Deep Focus & Ambient',
    queries: ['lo-fi chill beats', 'acoustic guitar', 'ambient sleep relax'],
    fallbackTracks: CURATED_CATALOG.filter((t) => t.genre?.includes('Lo-Fi') || t.genre?.includes('Acoustic') || t.duration > 240),
  },
  {
    id: 'drive',
    label: 'Midnight Drive & Synth',
    queries: ['blinding lights', 'synthwave electronic', 'the weeknd starboy'],
    fallbackTracks: CURATED_TRIP100_TRACKS.slice(75, 95),
  },
  {
    id: 'heart',
    label: 'Soulful Romance',
    queries: ['kesariya arijit singh', 'tum hi ho', 'channa mereya'],
    fallbackTracks: CURATED_CATALOG.slice(0, 5),
  },
  {
    id: 'energy',
    label: 'High Energy Party',
    queries: ['uptown funk', 'daft punk get lucky', 'dance party club'],
    fallbackTracks: CURATED_PARTY100_TRACKS.slice(0, 15),
  },
  {
    id: 'rain',
    label: 'Monsoon Acoustic Unplugged',
    queries: ['acoustic guitar instrumental', 'soft vocals unplugged'],
    fallbackTracks: CURATED_CATALOG.filter((t) => t.genre?.includes('Acoustic') || t.genre?.includes('Ballad')),
  },
];

export const MoodMixer: React.FC = () => {
  const { playTrack, currentTrack, heartRateBpm, weatherVibe, showToast } = usePlayer();

  const [selectedMood, setSelectedMood] = useState<MoodProfile>(MOOD_PROFILES[0]);
  const [searchQuery, setSearchQuery] = useState('');
  const [mixTracks, setMixTracks] = useState<Track[]>(CURATED_CATALOG.slice(0, 8));
  const [isLoading, setIsLoading] = useState(false);
  const [curatedUnlocked, setCuratedUnlocked] = useState(false);
  const [langFilter, setLangFilter] = useState<'all' | 'hindi' | 'english'>('all');

  const buildVibeMix = async (profile: MoodProfile, customQuery?: string) => {
    if (customQuery) {
      const trimmed = customQuery.trim();
      const hidden = resolveHiddenCuratedCode(trimmed);
      if (hidden) {
        setCuratedUnlocked(true);
        setMixTracks(hidden.tracks);
        return;
      }
      setCuratedUnlocked(false);
      setLangFilter('all');
      setIsLoading(true);
      try {
        const hits = await searchTracks(trimmed);
        setMixTracks(hits.length > 0 ? hits : profile.fallbackTracks);
      } finally {
        setIsLoading(false);
      }
      return;
    }

    // Semantic Vibe Mixing: fetch across profile queries and combine unique tracks
    setIsLoading(true);
    try {
      const promises = profile.queries.map((q) => searchTracks(q));
      const results = await Promise.all(promises);
      const combined: Track[] = [];
      const seen = new Set<string>();

      results.flat().forEach((t) => {
        if (!seen.has(t.id)) {
          seen.add(t.id);
          combined.push(t);
        }
      });

      if (combined.length < 5) {
        profile.fallbackTracks.forEach((t) => {
          if (!seen.has(t.id)) {
            seen.add(t.id);
            combined.push(t);
          }
        });
      }

      setMixTracks(combined.length > 0 ? combined : CURATED_CATALOG);
    } catch {
      setMixTracks(profile.fallbackTracks);
    } finally {
      setIsLoading(false);
    }
  };

  useEffect(() => {
    if (!searchQuery.trim()) {
      buildVibeMix(selectedMood);
    } else {
      const timer = setTimeout(() => {
        buildVibeMix(selectedMood, searchQuery);
      }, 300);
      return () => clearTimeout(timer);
    }
  }, [selectedMood, searchQuery]);

  const filteredTracks = curatedUnlocked
    ? mixTracks.filter((t) => langFilter === 'all' || t.language === langFilter)
    : mixTracks;

  return (
    <div className="pb-36 pt-3 px-4 max-w-4xl mx-auto space-y-5">
      <div>
        <h1 className="text-xl font-black tracking-tight flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-[#26c6da] dark:text-[#d946ef]" />
          <span>Mood &amp; Vibe Mixer</span>
        </h1>
        <p className="text-xs opacity-70 mt-0.5">
          Curated full-length mixes matched to your atmosphere and emotional groove
        </p>
      </div>

      {/* Contextual Telemetry Banner */}
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <div className="rounded-2xl p-4 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <CloudSun className="w-5 h-5 text-[#26c6da] dark:text-[#22d3ee]" />
            <div>
              <p className="text-xs font-bold">{weatherVibe?.condition || 'Clear Evening'}</p>
              <p className="text-[11px] opacity-65">
                {weatherVibe?.vibeQuery || 'Late Night Synthwave Chill'}
              </p>
            </div>
          </div>
          <button
            onClick={() => {
              setSearchQuery('midnight drive synthwave');
              showToast('Matched weather vibe');
            }}
            className="px-3 py-1.5 rounded-xl text-[11px] font-bold bg-[#26c6da]/15 dark:bg-[#22d3ee]/15 text-[#00796B] dark:text-[#22d3ee]"
          >
            Match Vibe
          </button>
        </div>

        <div className="rounded-2xl p-4 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <Activity className="w-5 h-5 text-[#E5C16C] dark:text-[#d946ef]" />
            <div>
              <p className="text-xs font-bold">Biometric Pulse: {heartRateBpm} BPM</p>
              <p className="text-[11px] opacity-65">1.0x pitch-locked stereo stability</p>
            </div>
          </div>
          <span className="text-[10px] font-mono px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-700 dark:text-emerald-300">
            LIVE
          </span>
        </div>
      </div>

      {/* Vibe Profile Chips */}
      <div className="flex items-center gap-2 overflow-x-auto no-scrollbar py-1">
        {MOOD_PROFILES.map((profile) => (
          <button
            key={profile.id}
            onClick={() => {
              setSearchQuery('');
              setSelectedMood(profile);
            }}
            className={`px-4 py-2 rounded-xl text-xs font-bold whitespace-nowrap border transition-all ${
              !searchQuery && selectedMood.id === profile.id
                ? 'bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] text-white border-transparent shadow'
                : 'bg-white/70 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10'
            }`}
          >
            {profile.label}
          </button>
        ))}
      </div>

      {/* Custom Vibe Search */}
      <div className="relative">
        <Search className="absolute left-3.5 top-1/2 -translate-y-1/2 w-4 h-4 opacity-50" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => setSearchQuery(e.target.value)}
          placeholder="Refine vibe description (e.g. moody rain acoustic, energetic club)..."
          className="w-full pl-10 pr-4 py-3 rounded-2xl text-sm border bg-white/80 dark:bg-white/5 border-[#B2EBF2] dark:border-white/15 focus:outline-none focus:border-[#26c6da] dark:focus:border-[#d946ef]"
        />
      </div>

      {curatedUnlocked && (
        <div className="flex items-center gap-1.5">
          {(['all', 'hindi', 'english'] as const).map((lang) => (
            <button
              key={lang}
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
      )}

      {/* Mix Tracks List */}
      <div className="rounded-3xl p-4 border bg-white/75 dark:bg-white/5 border-[#B2EBF2] dark:border-white/10 space-y-3">
        <div className="flex items-center justify-between">
          <h3 className="text-xs font-bold uppercase tracking-wider opacity-75">
            {selectedMood.label} Mix ({filteredTracks.length} Full Tracks)
          </h3>
          {filteredTracks.length > 0 && (
            <button
              onClick={() => playTrack(filteredTracks[0], filteredTracks)}
              className="px-4 py-2 rounded-xl text-xs font-bold text-white bg-gradient-to-r from-[#26c6da] to-[#00897B] dark:from-[#d946ef] dark:to-[#22d3ee] flex items-center gap-1.5 shadow"
            >
              <Play className="w-3.5 h-3.5 fill-white" />
              <span>Play Mix</span>
            </button>
          )}
        </div>

        {isLoading ? (
          <div className="py-10 flex justify-center">
            <Loader2 className="w-6 h-6 animate-spin text-[#26c6da] dark:text-[#d946ef]" />
          </div>
        ) : (
          <div className="divide-y divide-[#B2EBF2]/50 dark:divide-white/10">
            {filteredTracks.map((track, idx) => {
              const isCurrent = currentTrack?.id === track.id;
              return (
                <div
                  key={track.id}
                  onClick={() => playTrack(track, filteredTracks)}
                  className="py-2.5 px-1 flex items-center justify-between gap-3 cursor-pointer hover:bg-black/5 dark:hover:bg-white/5 rounded-xl"
                >
                  <div className="flex items-center gap-3 min-w-0 flex-1">
                    <span className="text-xs font-mono opacity-55 w-5 text-center">{idx + 1}</span>
                    <img
                      src={track.artwork}
                      alt={track.title}
                      referrerPolicy="no-referrer"
                      className="w-10 h-10 rounded-xl object-cover shrink-0"
                    />
                    <div className="min-w-0 flex-1">
                      <h4
                        className={`text-xs font-bold truncate ${
                          isCurrent ? 'text-[#26c6da] dark:text-[#d946ef]' : ''
                        }`}
                      >
                        {track.title}
                      </h4>
                      <p className="text-[11px] opacity-65 truncate">{track.artist}</p>
                    </div>
                  </div>
                  <SongActionMenu track={track} />
                </div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};
