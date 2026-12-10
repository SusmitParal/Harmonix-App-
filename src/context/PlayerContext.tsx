import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { audioEngine } from '../services/audioEngine';
import { cacheService } from '../services/cacheService';
import { CURATED_PARTY100_TRACKS, CURATED_TRIP100_TRACKS } from '../services/curatedPlaylists';
import { CURATED_CATALOG, isFullLengthStreamUrl, musicApiService } from '../services/musicApiService';
import { offlineCache, silentlyDownloadAndCache } from '../services/offlineCache';
import { partySyncService } from '../services/partySyncService';
import { silentAudioEngines } from '../services/SilentAudioEngines';
import { studioAudioSynthesizer } from '../services/studioAudioSynthesizer';
import { getWeatherVibe, WeatherVibeContext } from '../services/weatherService';
import {
  AppView,
  AudioMasterSettings,
  AudioQualityTier,
  EqSettings,
  Playlist,
  ThemeMode,
  Track,
} from '../types/music';

interface HistoryEntry {
  track: Track;
  playedAt: number;
}

interface PlayerContextType {
  // Theme & Navigation
  theme: ThemeMode;
  toggleTheme: () => void;
  setTheme: (theme: ThemeMode) => void;
  view: AppView;
  setView: (view: AppView) => void;
  activeRoomId: string | null;
  setActiveRoomId: (roomId: string | null) => void;
  openPlayTogetherRoom: (roomId: string) => void;

  // Current playback state
  currentTrack: Track | null;
  isPlaying: boolean;
  currentTime: number;
  duration: number;
  volume: number;
  isMuted: boolean;
  repeatMode: 'off' | 'all' | 'one';
  isShuffled: boolean;
  queue: Track[];
  queueIndex: number;
  priorityQueue: Track[];
  queueSourceLabel: string;

  // Actions
  playTrack: (track: Track, newQueue?: Track[], startOffsetSec?: number, sourceLabel?: string) => Promise<void>;
  shufflePlayTracks: (tracks: Track[], sourceLabel?: string) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  seekTo: (seconds: number) => void;
  nextTrack: () => void;
  prevTrack: () => void;
  setVolume: (val: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  addToQueue: (track: Track) => void;
  playNext: (track: Track) => void;
  removeFromPriorityQueue: (index: number) => void;
  movePriorityQueueItem: (fromIndex: number, toIndex: number) => void;
  clearPriorityQueue: () => void;
  playFromPriorityQueue: (index: number) => Promise<void>;
  removeFromUpNext: (upNextOffset: number) => void;
  moveUpNextItem: (fromOffset: number, toOffset: number) => void;
  jumpToUpNext: (upNextOffset: number) => Promise<void>;
  reshuffleUpNext: () => void;
  getUpcomingNextTrack: () => Track | null;
  setCurrentTrackMetadata: (track: Track) => void;
  syncExternalPlayState: (playing: boolean, track?: Track, timeSec?: number) => void;

  // Favorites, Caching & History
  likedTrackIds: Set<string>;
  toggleFavorite: (track: Track) => void;
  cachedTrackIds: Set<string>;
  cachingTrackId: string | null;
  cachingProgress: number;
  cacheTrackOffline: (track: Track) => Promise<void>;
  refreshCachedTracks: () => Promise<void>;
  history: HistoryEntry[];
  clearHistory: () => void;
  knownTracks: Map<string, Track>;
  registerTracks: (tracks: Track[]) => void;

  // Playlists
  playlists: Playlist[];
  createPlaylist: (name: string, description?: string) => Playlist;
  saveCustomPlaylist: (playlist: Playlist) => void;
  deletePlaylist: (playlistId: string) => void;
  addTrackToPlaylist: (playlistId: string, track: Track) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;

  // Studio Audio Engine (6-Band EQ, Exciters, Saturation, Normalization & Limiter)
  eqSettings: EqSettings;
  updateEq: (nextEq: EqSettings) => void;
  applyEqPreset: (presetName: string) => void;
  masterSettings: AudioMasterSettings;
  updateMasterSettings: (settings: Partial<AudioMasterSettings>) => void;
  audioQuality: AudioQualityTier;
  setAudioQuality: (quality: AudioQualityTier) => void;

  // Silent context engines (read cleanly when needed without UI clutter)
  heartRateBpm: number;
  weatherVibe: WeatherVibeContext | null;

  // Modals
  isFullScreenPlayerOpen: boolean;
  setIsFullScreenPlayerOpen: (open: boolean) => void;
  isMenuDrawerOpen: boolean;
  setIsMenuDrawerOpen: (open: boolean) => void;
  isQrModalOpen: boolean;
  setIsQrModalOpen: (open: boolean) => void;
  shareTargetTrack: Track | null;
  openQrShareForTrack: (track: Track) => void;
  isQrScannerOpen: boolean;
  setIsQrScannerOpen: (open: boolean) => void;
  isSettingsModalOpen: boolean;
  setIsSettingsModalOpen: (open: boolean) => void;
  isEchoSyncOpen: boolean;
  setIsEchoSyncOpen: (open: boolean) => void;
  isPartySyncOpen: boolean;
  setIsPartySyncOpen: (open: boolean) => void;
  initialPartyCode: string | null;
  isQueueOpen: boolean;
  setIsQueueOpen: (open: boolean) => void;

  // Toast feedback
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const PlayerContext = createContext<PlayerContextType | null>(null);

const STORAGE_KEY_THEME = 'harmonix_theme';
const STORAGE_KEY_LIKED = 'harmonix_liked_songs';
const STORAGE_KEY_LIKED_TRACKS_META = 'harmonix_liked_tracks_meta';
const STORAGE_KEY_PLAYLISTS = 'omni_local_playlists';
const STORAGE_KEY_LEGACY_PLAYLISTS = 'harmonix_playlists_v2';
const STORAGE_KEY_QUALITY = 'harmonix_audio_quality';
const STORAGE_KEY_HISTORY = 'harmonix_history';
const STORAGE_KEY_SHUFFLE = 'harmonix_shuffle';
const STORAGE_KEY_REPEAT = 'harmonix_repeat_mode';

function fisherYatesShuffle<T>(items: T[]): T[] {
  const arr = [...items];
  for (let i = arr.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [arr[i], arr[j]] = [arr[j], arr[i]];
  }
  return arr;
}

function readInitialTheme(): ThemeMode {
  try {
    const saved = localStorage.getItem(STORAGE_KEY_THEME);
    if (saved === 'light' || saved === 'dark') return saved;
  } catch {
    // ignore
  }
  return 'dark';
}

function readInitialRoomId(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const r = params.get('room');
    return r ? r.trim() : null;
  } catch {
    return null;
  }
}

function readInitialPartyCode(): string | null {
  try {
    const params = new URLSearchParams(window.location.search);
    const p = params.get('party');
    const digits = p ? p.replace(/\D/g, '').slice(0, 4) : '';
    return digits.length === 4 ? digits : null;
  } catch {
    return null;
  }
}

export const PlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recoveryTierRef = useRef<number>(0);
  const stallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const trackMapRef = useRef<Map<string, Track>>(new Map());

  // Seed initial known tracks map
  if (trackMapRef.current.size === 0) {
    [...CURATED_CATALOG, ...CURATED_TRIP100_TRACKS, ...CURATED_PARTY100_TRACKS].forEach((t) => {
      trackMapRef.current.set(t.id, t);
    });
    try {
      const savedMeta = localStorage.getItem(STORAGE_KEY_LIKED_TRACKS_META);
      if (savedMeta) {
        const parsed = JSON.parse(savedMeta) as Track[];
        parsed.forEach((t) => {
          if (t?.id) trackMapRef.current.set(t.id, t);
        });
      }
    } catch {
      // ignore
    }
  }

  // Theme
  const [theme, setThemeState] = useState<ThemeMode>(readInitialTheme);

  useEffect(() => {
    const root = document.documentElement;
    if (theme === 'dark') {
      root.classList.add('dark');
    } else {
      root.classList.remove('dark');
    }
    try {
      localStorage.setItem(STORAGE_KEY_THEME, theme);
    } catch {
      // ignore
    }
  }, [theme]);

  const setTheme = useCallback((next: ThemeMode) => {
    setThemeState(next);
  }, []);

  const toggleTheme = useCallback(() => {
    setThemeState((prev) => (prev === 'dark' ? 'light' : 'dark'));
  }, []);

  // Navigation & Play Together Room
  const [activeRoomId, setActiveRoomId] = useState<string | null>(readInitialRoomId);
  const [view, setView] = useState<AppView>(() => (readInitialRoomId() ? 'play-together' : 'home'));

  const openPlayTogetherRoom = useCallback((roomId: string) => {
    setActiveRoomId(roomId.trim());
    setView('play-together');
  }, []);

  // Playback state
  const [currentTrack, setCurrentTrack] = useState<Track | null>(CURATED_CATALOG[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(CURATED_CATALOG[0].duration);
  const [volume, setVolumeState] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_REPEAT);
      if (saved === 'off' || saved === 'all' || saved === 'one') return saved;
    } catch {
      // ignore
    }
    return 'all';
  });
  const [isShuffled, setIsShuffled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_SHUFFLE) === 'true';
    } catch {
      return false;
    }
  });
  const [queue, setQueue] = useState<Track[]>(CURATED_CATALOG);
  const [queueIndex, setQueueIndex] = useState(0);
  const [priorityQueue, setPriorityQueue] = useState<Track[]>([]);
  const [queueSourceLabel, setQueueSourceLabel] = useState<string>('Harmonix Mix');

  // Synchronous refs to prevent stale closures across rapid Next/Prev/Auto-Advance events
  const originalQueueRef = useRef<Track[]>(CURATED_CATALOG);
  const queueRef = useRef<Track[]>(CURATED_CATALOG);
  const queueIndexRef = useRef<number>(0);
  const priorityQueueRef = useRef<Track[]>([]);
  const isShuffledRef = useRef<boolean>(isShuffled);
  const repeatModeRef = useRef<'off' | 'all' | 'one'>(repeatMode);
  const currentTrackRef = useRef<Track | null>(CURATED_CATALOG[0]);
  const playedHistoryStackRef = useRef<Track[]>([]);

  useEffect(() => {
    queueRef.current = queue;
  }, [queue]);
  useEffect(() => {
    queueIndexRef.current = queueIndex;
  }, [queueIndex]);
  useEffect(() => {
    priorityQueueRef.current = priorityQueue;
  }, [priorityQueue]);
  useEffect(() => {
    isShuffledRef.current = isShuffled;
  }, [isShuffled]);
  useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);
  useEffect(() => {
    currentTrackRef.current = currentTrack;
  }, [currentTrack]);

  // Caching, Favorites & History
  const [likedTrackIds, setLikedTrackIds] = useState<Set<string>>(() => {
    try {
      const stored = localStorage.getItem(STORAGE_KEY_LIKED);
      return stored ? new Set(JSON.parse(stored)) : new Set(['rjkrTnma', 'pizXlfUB']);
    } catch {
      return new Set();
    }
  });

  const [cachedTrackIds, setCachedTrackIds] = useState<Set<string>>(new Set());
  const [cachingTrackId, setCachingTrackId] = useState<string | null>(null);
  const [cachingProgress, setCachingProgress] = useState(0);

  const [history, setHistory] = useState<HistoryEntry[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY_HISTORY);
      if (raw) {
        const parsed = JSON.parse(raw) as HistoryEntry[];
        parsed.forEach((h) => h?.track?.id && trackMapRef.current.set(h.track.id, h.track));
        return parsed;
      }
    } catch {
      // ignore
    }
    return [];
  });

  // Playlists (persisted under omni_local_playlists)
  const [playlists, setPlaylists] = useState<Playlist[]>(() => {
    try {
      localStorage.removeItem('harmonix_playlists');
      const stored = localStorage.getItem(STORAGE_KEY_PLAYLISTS);
      if (stored) {
        const parsed = JSON.parse(stored) as Playlist[];
        parsed.forEach((pl) => pl.tracks?.forEach((t) => t?.id && trackMapRef.current.set(t.id, t)));
        return parsed;
      }
      const legacy = localStorage.getItem(STORAGE_KEY_LEGACY_PLAYLISTS);
      if (legacy) {
        const parsed = JSON.parse(legacy) as Playlist[];
        localStorage.setItem(STORAGE_KEY_PLAYLISTS, JSON.stringify(parsed));
        return parsed;
      }
    } catch {
      // Fallback
    }
    return [
      {
        id: 'pl_hifi_favorites',
        name: 'Hi-Fi Studio Master',
        description: '320 kbps AAC favorites with studio EQ mastering',
        coverImage: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=600&auto=format&fit=crop',
        trackIds: ['rjkrTnma', 'pizXlfUB', 'eCaKjCac'],
        isPublic: true,
        createdAt: Date.now() - 86400000 * 3,
      },
      {
        id: 'pl_chill_night',
        name: 'Midnight Study & Lo-Fi',
        description: 'Warm acoustic grooves and late-night chill beats',
        coverImage: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?q=80&w=600&auto=format&fit=crop',
        trackIds: ['xOJcPRbX', 'ieq2pz5G', '_rJmbKSP'],
        isPublic: true,
        createdAt: Date.now() - 86400000 * 7,
      },
    ];
  });

  // Studio EQ, Mastering & Audio Quality
  const [eqSettings, setEqSettingsState] = useState<EqSettings>(audioEngine.eqSettings);
  const [masterSettings, setMasterSettingsState] = useState<AudioMasterSettings>(audioEngine.masterSettings);
  const [audioQuality, setAudioQualityState] = useState<AudioQualityTier>(() => {
    try {
      return (localStorage.getItem(STORAGE_KEY_QUALITY) as AudioQualityTier) || '320k';
    } catch {
      return '320k';
    }
  });

  // Silent Biometric & Weather Context Engines
  const [heartRateBpm, setHeartRateBpm] = useState(76);
  const [weatherVibe, setWeatherVibe] = useState<WeatherVibeContext | null>(null);

  // Modals
  const [isFullScreenPlayerOpen, setIsFullScreenPlayerOpen] = useState(false);
  const [isMenuDrawerOpen, setIsMenuDrawerOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [shareTargetTrack, setShareTargetTrack] = useState<Track | null>(null);
  const [isQrScannerOpen, setIsQrScannerOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isEchoSyncOpen, setIsEchoSyncOpen] = useState(false);
  const [initialPartyCode] = useState<string | null>(readInitialPartyCode);
  const [isPartySyncOpen, setIsPartySyncOpen] = useState<boolean>(() => Boolean(readInitialPartyCode()));
  const [isQueueOpen, setIsQueueOpen] = useState(false);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<ReturnType<typeof setTimeout> | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  const registerTracks = useCallback((tracks: Track[]) => {
    tracks.forEach((t) => {
      if (t?.id) trackMapRef.current.set(t.id, t);
    });
  }, []);

  const recordHistory = useCallback((track: Track) => {
    trackMapRef.current.set(track.id, track);
    setHistory((prev) => {
      const next = [{ track, playedAt: Date.now() }, ...prev.filter((e) => e.track.id !== track.id)].slice(0, 60);
      try {
        localStorage.setItem(STORAGE_KEY_HISTORY, JSON.stringify(next));
      } catch {
        // ignore
      }
      return next;
    });
  }, []);

  const clearHistory = useCallback(() => {
    setHistory([]);
    try {
      localStorage.removeItem(STORAGE_KEY_HISTORY);
    } catch {
      // ignore
    }
    showToast('Listening history cleared');
  }, [showToast]);

  // Background silent biometric simulator (every 12s) + ambient weather check
  useEffect(() => {
    getWeatherVibe().then(setWeatherVibe).catch(() => {});

    const bioInterval = setInterval(() => {
      setHeartRateBpm((prev) => {
        const delta = Math.round((Math.random() - 0.48) * 14);
        const nextBpm = Math.max(60, Math.min(145, prev + delta));
        silentAudioEngines.computeBiometricVelocity(nextBpm);
        return nextBpm;
      });
    }, 12000);

    return () => clearInterval(bioInterval);
  }, []);

  // Sync favorites to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_LIKED, JSON.stringify(Array.from(likedTrackIds)));
      const metaList = Array.from(likedTrackIds)
        .map((id) => trackMapRef.current.get(id))
        .filter((t): t is Track => Boolean(t));
      localStorage.setItem(STORAGE_KEY_LIKED_TRACKS_META, JSON.stringify(metaList));
    } catch {
      // ignore
    }
  }, [likedTrackIds]);

  // Sync playlists to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PLAYLISTS, JSON.stringify(playlists));
    } catch {
      // ignore
    }
  }, [playlists]);

  // Load permanently cached tracks status from IndexedDB
  const refreshCachedTracks = useCallback(async () => {
    try {
      const cached = await offlineCache.getAllDownloadedSongs();
      const ids = new Set(cached.map((c) => c.id));
      cached.forEach((c) => trackMapRef.current.set(c.id, c));
      setCachedTrackIds(ids);
    } catch (e) {
      console.warn('Failed to load cached tracks', e);
    }
  }, []);

  useEffect(() => {
    refreshCachedTracks();
  }, [refreshCachedTracks]);

  // Initialize Audio Engine with single master <audio> element (Hardware Stereo Bypass by default)
  useEffect(() => {
    if (audioRef.current) {
      audioEngine.initialize(audioRef.current);
    }
  }, []);

  // Pre-load initial track + 2-track transient buffer for second track
  useEffect(() => {
    if (audioRef.current && currentTrack) {
      audioEngine
        .resolvePlayableUrl(currentTrack)
        .then((url) => {
          if (
            audioRef.current &&
            (!audioRef.current.src || audioRef.current.src === '' || audioRef.current.src === window.location.href)
          ) {
            audioRef.current.src = url;
          }
        })
        .catch(() => {});
    }
  }, [currentTrack]);

  // Deep link #track=<id> support on startup
  useEffect(() => {
    try {
      const hash = window.location.hash;
      const params = new URLSearchParams(window.location.search);
      const trackParam = params.get('track') || (hash.startsWith('#track=') ? decodeURIComponent(hash.slice(7)) : '');
      if (trackParam) {
        const match = CURATED_CATALOG.find((t) => t.id === trackParam);
        if (match) {
          setCurrentTrack(match);
        } else {
          musicApiService.search(trackParam).then((res) => {
            if (res.length > 0) setCurrentTrack(res[0]);
          });
        }
      }
    } catch {
      // ignore
    }
  }, []);

  const clearStallTimer = () => {
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  };

  // Arm 8-second silent stall detection whenever loading a remote track
  const armStallRecovery = useCallback((track: Track) => {
    clearStallTimer();
    stallTimerRef.current = setTimeout(async () => {
      const el = audioRef.current;
      if (!el || !track) return;
      if (el.readyState < 3 && !el.paused && recoveryTierRef.current < 4) {
        recoveryTierRef.current += 1;
        try {
          const recoveredUrl = await audioEngine.recoverNextStreamTier(track, recoveryTierRef.current);
          el.src = recoveredUrl;
          await el.play();
        } catch {
          // Next error event will escalate tier
        }
      }
    }, 8000);
  }, []);

  const setVolume = useCallback(
    (val: number) => {
      const clamped = Math.max(0, Math.min(1, val));
      setVolumeState(clamped);
      if (audioRef.current) {
        audioRef.current.volume = isMuted ? 0 : clamped;
      }
      audioEngine.setVolume(isMuted ? 0 : clamped);
    },
    [isMuted]
  );

  const toggleMute = useCallback(() => {
    setIsMuted((prev) => {
      const next = !prev;
      if (audioRef.current) {
        audioRef.current.volume = next ? 0 : volume;
      }
      audioEngine.setVolume(next ? 0 : volume);
      return next;
    });
  }, [volume]);

  const startAudioPlayback = useCallback(
    async (track: Track, startOffsetSec = 0, upcomingTrack?: Track | null) => {
      if (!audioRef.current) return;

      trackMapRef.current.set(track.id, track);
      recoveryTierRef.current = 0;
      clearStallTimer();

      currentTrackRef.current = track;
      setCurrentTrack(track);
      setDuration(track.duration || 210);
      recordHistory(track);

      if (upcomingTrack && upcomingTrack.id !== track.id) {
        audioEngine.preloadNextTrack(upcomingTrack);
      }

      try {
        await audioEngine.ensureAudioContext();
        const playbackUrl = await audioEngine.resolvePlayableUrl(track);
        audioRef.current.src = playbackUrl;
        audioRef.current.playbackRate = audioEngine.getPlaybackRate();
        audioRef.current.currentTime = startOffsetSec > 0 ? startOffsetSec : 0;

        armStallRecovery(track);

        try {
          await audioRef.current.play();
          setIsPlaying(true);
        } catch {
          recoveryTierRef.current = 1;
          const fallbackUrl = await audioEngine.recoverNextStreamTier(track, 1);
          audioRef.current.src = fallbackUrl;
          await audioRef.current.play();
          setIsPlaying(true);
        }
      } catch {
        try {
          const synthUrl = await studioAudioSynthesizer.getStudioUrlForTrack(track);
          if (audioRef.current) {
            audioRef.current.src = synthUrl;
            await audioRef.current.play();
            setIsPlaying(true);
          }
        } catch {
          showToast('Tap play to start audio stream');
          setIsPlaying(false);
        }
      }
    },
    [armStallRecovery, recordHistory, showToast]
  );

  const playTrack = useCallback(
    async (track: Track, newQueue?: Track[], startOffsetSec = 0, sourceLabel?: string) => {
      if (!audioRef.current) return;

      const partySnap = partySyncService.getSnapshot();
      if (partySnap.inRoom) {
        if (partySnap.role === 'host') {
          partySyncService.selectTrack(track);
          showToast(`Broadcasting "${track.title}" to Party Sync speakers...`);
        } else {
          showToast('Host controls track selection during Party Sync');
        }
        return;
      }

      if (currentTrackRef.current && currentTrackRef.current.id !== track.id) {
        playedHistoryStackRef.current.push(currentTrackRef.current);
        if (playedHistoryStackRef.current.length > 60) playedHistoryStackRef.current.shift();
      }

      trackMapRef.current.set(track.id, track);
      if (newQueue) registerTracks(newQueue);
      if (sourceLabel) setQueueSourceLabel(sourceLabel);

      let nextIdx = 0;
      let resolvedQueue = queueRef.current;

      if (newQueue && newQueue.length > 0) {
        originalQueueRef.current = [...newQueue];
        if (isShuffledRef.current) {
          // Keep selected track at index 0 and Fisher-Yates shuffle the remaining tracks
          const rest = newQueue.filter((t) => t.id !== track.id);
          resolvedQueue = [track, ...fisherYatesShuffle(rest)];
          nextIdx = 0;
        } else {
          resolvedQueue = [...newQueue];
          const foundIdx = resolvedQueue.findIndex((t) => t.id === track.id);
          nextIdx = foundIdx >= 0 ? foundIdx : 0;
        }
      } else {
        const foundIdx = resolvedQueue.findIndex((t) => t.id === track.id);
        if (foundIdx >= 0) {
          nextIdx = foundIdx;
        } else {
          resolvedQueue = [track, ...resolvedQueue];
          originalQueueRef.current = [track, ...originalQueueRef.current.filter((t) => t.id !== track.id)];
          nextIdx = 0;
        }
      }

      queueRef.current = resolvedQueue;
      queueIndexRef.current = nextIdx;
      setQueue(resolvedQueue);
      setQueueIndex(nextIdx);

      const upcoming =
        priorityQueueRef.current[0] ||
        resolvedQueue[(nextIdx + 1) % Math.max(1, resolvedQueue.length)];
      await startAudioPlayback(track, startOffsetSec, upcoming);
    },
    [registerTracks, showToast, startAudioPlayback]
  );

  /**
   * Spotify-style Shuffle Play: starts immediately on a random track with Fisher-Yates order
   * without touching any manually added Priority Queue ("Next in Queue") songs.
   */
  const shufflePlayTracks = useCallback(
    async (tracks: Track[], sourceLabel?: string) => {
      if (!tracks || tracks.length === 0) return;

      const partySnap = partySyncService.getSnapshot();
      if (partySnap.inRoom) {
        const pick = tracks[Math.floor(Math.random() * tracks.length)];
        if (partySnap.role === 'host') {
          partySyncService.selectTrack(pick);
          showToast(`Broadcasting "${pick.title}" to Party Sync speakers...`);
        } else {
          showToast('Host controls track selection during Party Sync');
        }
        return;
      }

      registerTracks(tracks);
      if (sourceLabel) setQueueSourceLabel(sourceLabel);

      originalQueueRef.current = [...tracks];
      const shuffled = fisherYatesShuffle(tracks);
      isShuffledRef.current = true;
      setIsShuffled(true);
      try {
        localStorage.setItem(STORAGE_KEY_SHUFFLE, 'true');
      } catch {
        // ignore
      }

      queueRef.current = shuffled;
      queueIndexRef.current = 0;
      setQueue(shuffled);
      setQueueIndex(0);

      const firstTrack = shuffled[0];
      const upcoming = priorityQueueRef.current[0] || shuffled[1] || null;
      showToast(`Shuffle Play · ${tracks.length} tracks`);
      await startAudioPlayback(firstTrack, 0, upcoming);
    },
    [registerTracks, showToast, startAudioPlayback]
  );

  const togglePlayPause = useCallback(async () => {
    if (!audioRef.current || !currentTrack) return;
    await audioEngine.ensureAudioContext();

    const partySnap = partySyncService.getSnapshot();
    if (partySnap.inRoom) {
      if (partySnap.role === 'host') {
        if (isPlaying) {
          partySyncService.pauseSyncedPlayback();
        } else {
          partySyncService.startSyncedPlayback();
        }
      } else {
        showToast('Host controls play/pause during Party Sync');
      }
      return;
    }

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
      clearStallTimer();
    } else {
      try {
        if (!audioRef.current.src || audioRef.current.src === '' || audioRef.current.src === window.location.href) {
          const url = await audioEngine.resolvePlayableUrl(currentTrack);
          audioRef.current.src = url;
        }
        armStallRecovery(currentTrack);
        await audioRef.current.play();
        setIsPlaying(true);
      } catch {
        try {
          const synthUrl = await studioAudioSynthesizer.getStudioUrlForTrack(currentTrack);
          audioRef.current.src = synthUrl;
          await audioRef.current.play();
          setIsPlaying(true);
        } catch {
          showToast('Tap play to start audio stream');
          setIsPlaying(false);
        }
      }
    }
  }, [armStallRecovery, currentTrack, isPlaying, showToast]);

  const seekTo = useCallback(
    (seconds: number) => {
      const partySnap = partySyncService.getSnapshot();
      if (partySnap.inRoom) {
        if (partySnap.role === 'host' && Number.isFinite(seconds)) {
          partySyncService.seekSyncedPlayback(seconds);
        } else {
          showToast('Host controls seeking during Party Sync');
        }
        return;
      }
      if (audioRef.current && Number.isFinite(seconds)) {
        audioRef.current.currentTime = seconds;
        setCurrentTime(seconds);
      }
    },
    [showToast]
  );

  // Silent Auto-Queue top-up when queue finishes or is empty
  const fillAutoQueue = useCallback(async (): Promise<Track[]> => {
    try {
      const vibe = weatherVibe?.vibeQuery || 'Arijit Singh';
      const recs = await musicApiService.search(vibe);
      if (recs.length > 0) {
        registerTracks(recs);
        return recs;
      }
    } catch {
      // ignore
    }
    return CURATED_CATALOG;
  }, [registerTracks, weatherVibe]);

  const nextTrack = useCallback(async () => {
    const cur = currentTrackRef.current;
    if (cur) {
      playedHistoryStackRef.current.push(cur);
      if (playedHistoryStackRef.current.length > 60) playedHistoryStackRef.current.shift();
    }

    // 1. Spotify Two-Tier Queue: Always drain manual "Next in Queue" (priorityQueue) first in strict FIFO order
    if (priorityQueueRef.current.length > 0) {
      const [nextUp, ...restPriority] = priorityQueueRef.current;
      priorityQueueRef.current = restPriority;
      setPriorityQueue(restPriority);

      const fallbackUpNext = restPriority[0] || queueRef.current[queueIndexRef.current + 1] || null;
      await startAudioPlayback(nextUp, 0, fallbackUpNext);
      return;
    }

    // 2. Otherwise step sequentially through the Context Queue (which is already Fisher-Yates ordered if shuffled!)
    let activeQueue = queueRef.current;
    if (activeQueue.length === 0) {
      activeQueue = await fillAutoQueue();
      originalQueueRef.current = [...activeQueue];
      queueRef.current = activeQueue;
      setQueue(activeQueue);
    }

    let nextIdx = queueIndexRef.current + 1;

    if (nextIdx >= activeQueue.length) {
      if (repeatModeRef.current === 'all') {
        if (isShuffledRef.current && originalQueueRef.current.length > 1) {
          // Fresh no-repeat Fisher-Yates cycle that never plays the same song twice back-to-back
          let reshuffled = fisherYatesShuffle(originalQueueRef.current);
          if (cur && reshuffled[0]?.id === cur.id) {
            const swapIdx = Math.floor(Math.random() * (reshuffled.length - 1)) + 1;
            [reshuffled[0], reshuffled[swapIdx]] = [reshuffled[swapIdx], reshuffled[0]];
          }
          activeQueue = reshuffled;
          queueRef.current = activeQueue;
          setQueue(activeQueue);
        }
        nextIdx = 0;
      } else {
        const extra = await fillAutoQueue();
        const uniqueExtra = extra.filter((e) => !activeQueue.some((q) => q.id === e.id));
        if (uniqueExtra.length > 0) {
          const additions = isShuffledRef.current ? fisherYatesShuffle(uniqueExtra) : uniqueExtra;
          activeQueue = [...activeQueue, ...additions];
          originalQueueRef.current = [...originalQueueRef.current, ...uniqueExtra];
          queueRef.current = activeQueue;
          setQueue(activeQueue);
        } else {
          nextIdx = 0;
        }
      }
    }

    const boundedIdx = nextIdx % Math.max(1, activeQueue.length);
    queueIndexRef.current = boundedIdx;
    setQueueIndex(boundedIdx);

    const nextItem = activeQueue[boundedIdx];
    if (nextItem) {
      const upcoming =
        priorityQueueRef.current[0] ||
        activeQueue[(boundedIdx + 1) % Math.max(1, activeQueue.length)];
      await startAudioPlayback(nextItem, 0, upcoming);
    }
  }, [fillAutoQueue, startAudioPlayback]);

  const prevTrack = useCallback(async () => {
    if (currentTime > 3) {
      seekTo(0);
      return;
    }

    if (playedHistoryStackRef.current.length > 0) {
      const prev = playedHistoryStackRef.current.pop()!;
      const idxInQueue = queueRef.current.findIndex((t) => t.id === prev.id);
      if (idxInQueue >= 0) {
        queueIndexRef.current = idxInQueue;
        setQueueIndex(idxInQueue);
      }
      const upcoming = priorityQueueRef.current[0] || currentTrackRef.current || null;
      await startAudioPlayback(prev, 0, upcoming);
      return;
    }

    const activeQueue = queueRef.current;
    if (activeQueue.length === 0) return;
    let prevIdx = queueIndexRef.current - 1;
    if (prevIdx < 0) prevIdx = activeQueue.length - 1;
    queueIndexRef.current = prevIdx;
    setQueueIndex(prevIdx);
    await startAudioPlayback(activeQueue[prevIdx], 0, activeQueue[(prevIdx + 1) % activeQueue.length]);
  }, [currentTime, seekTo, startAudioPlayback]);

  /**
   * Spotify-faithful Shuffle Toggle:
   * - ON: Preserves currentTrack at index 0 & Fisher-Yates shuffles remaining context tracks (never repeats until exhausted).
   * - OFF: Restores exact unshuffled originalQueue order right from currentTrack.
   * - Never alters the user's manually queued Priority Queue ("Next in Queue").
   */
  const toggleShuffle = useCallback(() => {
    const nextShuffled = !isShuffledRef.current;
    isShuffledRef.current = nextShuffled;
    setIsShuffled(nextShuffled);
    try {
      localStorage.setItem(STORAGE_KEY_SHUFFLE, String(nextShuffled));
    } catch {
      // ignore
    }

    const cur = currentTrackRef.current;
    const orig = originalQueueRef.current.length > 0 ? originalQueueRef.current : queueRef.current;

    if (nextShuffled) {
      if (orig.length > 0) {
        const remaining = cur ? orig.filter((t) => t.id !== cur.id) : orig;
        const shuffled = cur ? [cur, ...fisherYatesShuffle(remaining)] : fisherYatesShuffle(orig);
        queueRef.current = shuffled;
        queueIndexRef.current = 0;
        setQueue(shuffled);
        setQueueIndex(0);
        const upcoming = priorityQueueRef.current[0] || shuffled[1] || null;
        if (upcoming) audioEngine.preloadNextTrack(upcoming);
      }
      showToast('Shuffle ON · Playing context without repeats');
    } else {
      const restored = [...orig];
      const idx = cur ? restored.findIndex((t) => t.id === cur.id) : 0;
      const safeIdx = idx >= 0 ? idx : -1;
      queueRef.current = restored;
      queueIndexRef.current = safeIdx;
      setQueue(restored);
      setQueueIndex(safeIdx);
      const upcoming = priorityQueueRef.current[0] || restored[safeIdx + 1] || null;
      if (upcoming) audioEngine.preloadNextTrack(upcoming);
      showToast('Shuffle OFF · Original order restored');
    }
  }, [showToast]);

  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => {
      const next = prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off';
      repeatModeRef.current = next;
      try {
        localStorage.setItem(STORAGE_KEY_REPEAT, next);
      } catch {
        // ignore
      }
      showToast(next === 'all' ? 'Repeat all active' : next === 'one' ? 'Repeating current song' : 'Repeat off');
      return next;
    });
  }, [showToast]);

  /**
   * Spotify "Add to Queue": Appends to the end of Priority Queue ("Next in Queue") in FIFO order.
   */
  const addToQueue = useCallback(
    (track: Track) => {
      trackMapRef.current.set(track.id, track);
      const nextPriority = [...priorityQueueRef.current, track];
      priorityQueueRef.current = nextPriority;
      setPriorityQueue(nextPriority);
      if (nextPriority.length === 1) {
        audioEngine.preloadNextTrack(track);
      }
      showToast(`Added "${track.title}" to queue`);
    },
    [showToast]
  );

  /**
   * Spotify/Player "Play Next": Inserts at the front of Priority Queue so it plays immediately next.
   */
  const playNext = useCallback(
    (track: Track) => {
      trackMapRef.current.set(track.id, track);
      const nextPriority = [track, ...priorityQueueRef.current];
      priorityQueueRef.current = nextPriority;
      setPriorityQueue(nextPriority);
      audioEngine.preloadNextTrack(track);
      showToast(`"${track.title}" will play next`);
    },
    [showToast]
  );

  const removeFromPriorityQueue = useCallback(
    (index: number) => {
      const copy = [...priorityQueueRef.current];
      if (index < 0 || index >= copy.length) return;
      const [removed] = copy.splice(index, 1);
      priorityQueueRef.current = copy;
      setPriorityQueue(copy);
      showToast(`Removed "${removed.title}" from queue`);
    },
    [showToast]
  );

  const movePriorityQueueItem = useCallback((fromIndex: number, toIndex: number) => {
    const copy = [...priorityQueueRef.current];
    if (fromIndex < 0 || fromIndex >= copy.length || toIndex < 0 || toIndex >= copy.length || fromIndex === toIndex) {
      return;
    }
    const [item] = copy.splice(fromIndex, 1);
    copy.splice(toIndex, 0, item);
    priorityQueueRef.current = copy;
    setPriorityQueue(copy);
    if (copy[0]) audioEngine.preloadNextTrack(copy[0]);
  }, []);

  const clearPriorityQueue = useCallback(() => {
    priorityQueueRef.current = [];
    setPriorityQueue([]);
    showToast('Cleared Next in Queue');
  }, [showToast]);

  const playFromPriorityQueue = useCallback(
    async (index: number) => {
      const list = priorityQueueRef.current;
      if (index < 0 || index >= list.length) return;
      if (currentTrackRef.current) {
        playedHistoryStackRef.current.push(currentTrackRef.current);
      }
      const chosen = list[index];
      const remaining = [...list.slice(0, index), ...list.slice(index + 1)];
      priorityQueueRef.current = remaining;
      setPriorityQueue(remaining);
      const upcoming = remaining[0] || queueRef.current[queueIndexRef.current + 1] || null;
      await startAudioPlayback(chosen, 0, upcoming);
    },
    [startAudioPlayback]
  );

  const removeFromUpNext = useCallback(
    (upNextOffset: number) => {
      const targetIdx = queueIndexRef.current + 1 + upNextOffset;
      const copy = [...queueRef.current];
      if (targetIdx <= queueIndexRef.current || targetIdx >= copy.length) return;
      const [removed] = copy.splice(targetIdx, 1);
      queueRef.current = copy;
      setQueue(copy);
      showToast(`Removed "${removed.title}" from Up Next`);
    },
    [showToast]
  );

  const moveUpNextItem = useCallback((fromOffset: number, toOffset: number) => {
    const base = queueIndexRef.current + 1;
    const fromIdx = base + fromOffset;
    const toIdx = base + toOffset;
    const copy = [...queueRef.current];
    if (
      fromOffset < 0 ||
      toOffset < 0 ||
      fromIdx >= copy.length ||
      toIdx >= copy.length ||
      fromIdx === toIdx
    ) {
      return;
    }
    const [item] = copy.splice(fromIdx, 1);
    copy.splice(toIdx, 0, item);
    queueRef.current = copy;
    setQueue(copy);
  }, []);

  const jumpToUpNext = useCallback(
    async (upNextOffset: number) => {
      const targetIdx = queueIndexRef.current + 1 + upNextOffset;
      const active = queueRef.current;
      if (targetIdx < 0 || targetIdx >= active.length) return;
      if (currentTrackRef.current) {
        playedHistoryStackRef.current.push(currentTrackRef.current);
      }
      const chosen = active[targetIdx];
      queueIndexRef.current = targetIdx;
      setQueueIndex(targetIdx);
      const upcoming = priorityQueueRef.current[0] || active[targetIdx + 1] || null;
      await startAudioPlayback(chosen, 0, upcoming);
    },
    [startAudioPlayback]
  );

  const reshuffleUpNext = useCallback(() => {
    const curIdx = queueIndexRef.current;
    const active = queueRef.current;
    const playedOrCurrent = active.slice(0, Math.max(0, curIdx + 1));
    const upcoming = active.slice(Math.max(0, curIdx + 1));
    if (upcoming.length < 2) {
      showToast('Add more songs to shuffle upcoming tracks');
      return;
    }
    const nextQueue = [...playedOrCurrent, ...fisherYatesShuffle(upcoming)];
    isShuffledRef.current = true;
    setIsShuffled(true);
    try {
      localStorage.setItem(STORAGE_KEY_SHUFFLE, 'true');
    } catch {
      // ignore
    }
    queueRef.current = nextQueue;
    setQueue(nextQueue);
    const nextUp = priorityQueueRef.current[0] || nextQueue[curIdx + 1];
    if (nextUp) audioEngine.preloadNextTrack(nextUp);
    showToast('Reshuffled upcoming queue');
  }, [showToast]);

  const getUpcomingNextTrack = useCallback((): Track | null => {
    if (priorityQueue.length > 0) return priorityQueue[0];
    if (queue.length === 0) return null;
    if (queueIndex + 1 < queue.length) return queue[queueIndex + 1];
    if (repeatMode === 'all') return queue[0];
    return null;
  }, [priorityQueue, queue, queueIndex, repeatMode]);

  const setCurrentTrackMetadata = useCallback((track: Track) => {
    trackMapRef.current.set(track.id, track);
    setCurrentTrack(track);
    setDuration(track.duration || 210);
  }, []);

  const syncExternalPlayState = useCallback((playing: boolean, track?: Track, timeSec?: number) => {
    if (track) {
      trackMapRef.current.set(track.id, track);
      setCurrentTrack(track);
    }
    setIsPlaying(playing);
    if (typeof timeSec === 'number') setCurrentTime(timeSec);
  }, []);

  // Register Party Sync external playback hooks
  useEffect(() => {
    partySyncService.registerHooks({
      onSyncedTrackChange: (track) => setCurrentTrackMetadata(track),
      onSyncedPlayState: (playing, track, timeSec) => syncExternalPlayState(playing, track, timeSec),
      onToast: (msg) => showToast(msg),
    });
  }, [setCurrentTrackMetadata, showToast, syncExternalPlayState]);

  // Auto-join Party Sync if launched via ?party=XXXX QR URL
  useEffect(() => {
    if (initialPartyCode) {
      partySyncService.joinParty(initialPartyCode).catch(() => {});
    }
  }, [initialPartyCode]);

  // Auto-Download on Like / Delete on Unlike
  const toggleFavorite = useCallback(
    (track: Track) => {
      trackMapRef.current.set(track.id, track);
      setLikedTrackIds((prev) => {
        const next = new Set(prev);
        if (next.has(track.id)) {
          next.delete(track.id);
          offlineCache
            .deleteCachedSong(track.id)
            .then(() => refreshCachedTracks())
            .catch(() => {});
          showToast('Removed from Liked Songs');
        } else {
          next.add(track.id);
          // Silently download and cache permanently in IndexedDB for offline playback
          silentlyDownloadAndCache(track, true)
            .then((ok) => {
              if (ok) refreshCachedTracks();
            })
            .catch(() => {});
          showToast('Added to Liked Songs & Offline Cache');
        }
        return next;
      });
    },
    [refreshCachedTracks, showToast]
  );

  const cacheTrackOffline = useCallback(
    async (track: Track) => {
      trackMapRef.current.set(track.id, track);
      if (cachedTrackIds.has(track.id)) {
        try {
          await offlineCache.deleteCachedSong(track.id);
          await refreshCachedTracks();
          showToast(`Removed "${track.title}" from offline downloads`);
        } catch {
          showToast('Failed to remove downloaded track');
        }
        return;
      }

      try {
        setCachingTrackId(track.id);
        setCachingProgress(5);
        showToast(`Downloading "${track.title}" for offline playback...`);
        await silentlyDownloadAndCache(track, true, (pct) => setCachingProgress(pct));
        await refreshCachedTracks();
        showToast('Saved to Downloads for offline playback');
      } catch {
        showToast('Download failed. Check connection.');
      } finally {
        setCachingTrackId(null);
        setCachingProgress(0);
      }
    },
    [cachedTrackIds, refreshCachedTracks, showToast]
  );

  // Playlists
  const createPlaylist = useCallback(
    (name: string, description = ''): Playlist => {
      const newPl: Playlist = {
        id: `pl_${Date.now()}`,
        name: name.trim() || 'My Playlist',
        description,
        coverImage: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=600&auto=format&fit=crop',
        trackIds: [],
        tracks: [],
        isPublic: true,
        createdAt: Date.now(),
      };
      setPlaylists((prev) => [newPl, ...prev]);
      showToast(`Created playlist "${newPl.name}"`);
      return newPl;
    },
    [showToast]
  );

  const saveCustomPlaylist = useCallback(
    (playlist: Playlist) => {
      playlist.tracks?.forEach((t) => trackMapRef.current.set(t.id, t));
      setPlaylists((prev) => [playlist, ...prev.filter((p) => p.id !== playlist.id)]);
      showToast(`Saved "${playlist.name}" to Library`);
    },
    [showToast]
  );

  const deletePlaylist = useCallback(
    (playlistId: string) => {
      setPlaylists((prev) => prev.filter((p) => p.id !== playlistId));
      showToast('Playlist deleted');
    },
    [showToast]
  );

  const addTrackToPlaylist = useCallback(
    (playlistId: string, track: Track) => {
      trackMapRef.current.set(track.id, track);
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id === playlistId && !pl.trackIds.includes(track.id)) {
            const nextTracks = pl.tracks ? [...pl.tracks, track] : [track];
            return {
              ...pl,
              trackIds: [...pl.trackIds, track.id],
              tracks: nextTracks,
              coverImage: pl.coverImage || track.artwork,
              containsExternalSources: pl.containsExternalSources || track.isExternal,
              isPublic: track.isExternal ? false : pl.isPublic,
            };
          }
          return pl;
        })
      );
      showToast(`Added "${track.title}" to playlist`);
    },
    [showToast]
  );

  const removeTrackFromPlaylist = useCallback(
    (playlistId: string, trackId: string) => {
      setPlaylists((prev) =>
        prev.map((pl) => {
          if (pl.id === playlistId) {
            return {
              ...pl,
              trackIds: pl.trackIds.filter((id) => id !== trackId),
              tracks: pl.tracks?.filter((t) => t.id !== trackId),
            };
          }
          return pl;
        })
      );
      showToast('Removed from playlist');
    },
    [showToast]
  );

  // Studio EQ & Mastering
  const updateEq = useCallback((nextEq: EqSettings) => {
    audioEngine.updateEq(nextEq);
    setEqSettingsState({ ...audioEngine.eqSettings });
  }, []);

  const applyEqPreset = useCallback(
    (presetName: string) => {
      audioEngine.applyEqPreset(presetName);
      setEqSettingsState({ ...audioEngine.eqSettings });
      showToast(`EQ Preset: ${presetName}`);
    },
    [showToast]
  );

  const updateMasterSettings = useCallback((settings: Partial<AudioMasterSettings>) => {
    audioEngine.updateMasterSettings(settings);
    setMasterSettingsState({ ...audioEngine.masterSettings });
  }, []);

  const setAudioQuality = useCallback(
    (quality: AudioQualityTier) => {
      setAudioQualityState(quality);
      try {
        localStorage.setItem(STORAGE_KEY_QUALITY, quality);
      } catch {
        // ignore
      }
      const labelMap: Record<AudioQualityTier, string> = {
        auto: 'Auto Adaptive',
        '160k': 'High (160 kbps AAC)',
        '320k': 'Very High (320 kbps AAC)',
        lossless: 'Max Master (320+ kbps)',
      };
      showToast(`Audio quality set to ${labelMap[quality]}`);
    },
    [showToast]
  );

  const openQrShareForTrack = useCallback((track: Track) => {
    trackMapRef.current.set(track.id, track);
    setShareTargetTrack(track);
    setIsQrModalOpen(true);
  }, []);

  // Audio element listeners + 3-tier recovery
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const onTimeUpdate = () => {
      setCurrentTime(el.currentTime);
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
      if (el.readyState >= 3) {
        clearStallTimer();
      }
    };

    const onCanPlay = () => {
      clearStallTimer();
    };

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    const onEnded = () => {
      clearStallTimer();
      if (partySyncService.getSnapshot().inRoom) {
        setIsPlaying(false);
        return;
      }
      if (repeatMode === 'one') {
        el.currentTime = 0;
        el.play().catch(console.error);
      } else {
        nextTrack();
      }
    };

    const onError = async () => {
      if (!currentTrack) {
        setIsPlaying(false);
        return;
      }
      if (el.src && el.src.startsWith('blob:') && recoveryTierRef.current >= 4) {
        setIsPlaying(false);
        return;
      }

      if (recoveryTierRef.current < 4) {
        recoveryTierRef.current += 1;
        try {
          const recovered = await audioEngine.recoverNextStreamTier(currentTrack, recoveryTierRef.current);
          el.src = recovered;
          await el.play();
          setIsPlaying(true);
          return;
        } catch {
          // escalate on next error
        }
      }
      setIsPlaying(false);
    };

    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('canplay', onCanPlay);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    el.addEventListener('error', onError);

    return () => {
      clearStallTimer();
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('canplay', onCanPlay);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('error', onError);
    };
  }, [nextTrack, repeatMode, currentTrack]);

  // Verify full length check utility stays wired cleanly
  void isFullLengthStreamUrl;

  return (
    <PlayerContext.Provider
      value={{
        theme,
        toggleTheme,
        setTheme,
        view,
        setView,
        activeRoomId,
        setActiveRoomId,
        openPlayTogetherRoom,

        currentTrack,
        isPlaying,
        currentTime,
        duration,
        volume,
        isMuted,
        repeatMode,
        isShuffled,
        queue,
        queueIndex,
        priorityQueue,
        queueSourceLabel,

        playTrack,
        shufflePlayTracks,
        togglePlayPause,
        seekTo,
        nextTrack,
        prevTrack,
        setVolume,
        toggleMute,
        toggleShuffle,
        cycleRepeatMode,
        addToQueue,
        playNext,
        removeFromPriorityQueue,
        movePriorityQueueItem,
        clearPriorityQueue,
        playFromPriorityQueue,
        removeFromUpNext,
        moveUpNextItem,
        jumpToUpNext,
        reshuffleUpNext,
        getUpcomingNextTrack,
        setCurrentTrackMetadata,
        syncExternalPlayState,

        likedTrackIds,
        toggleFavorite,
        cachedTrackIds,
        cachingTrackId,
        cachingProgress,
        cacheTrackOffline,
        refreshCachedTracks,
        history,
        clearHistory,
        knownTracks: trackMapRef.current,
        registerTracks,

        playlists,
        createPlaylist,
        saveCustomPlaylist,
        deletePlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,

        eqSettings,
        updateEq,
        applyEqPreset,
        masterSettings,
        updateMasterSettings,
        audioQuality,
        setAudioQuality,

        heartRateBpm,
        weatherVibe,

        isFullScreenPlayerOpen,
        setIsFullScreenPlayerOpen,
        isMenuDrawerOpen,
        setIsMenuDrawerOpen,
        isQrModalOpen,
        setIsQrModalOpen,
        shareTargetTrack,
        openQrShareForTrack,
        isQrScannerOpen,
        setIsQrScannerOpen,
        isSettingsModalOpen,
        setIsSettingsModalOpen,
        isEchoSyncOpen,
        setIsEchoSyncOpen,
        isPartySyncOpen,
        setIsPartySyncOpen,
        initialPartyCode,
        isQueueOpen,
        setIsQueueOpen,

        toastMessage,
        showToast,
      }}
    >
      <audio ref={audioRef} preload="metadata" />
      {children}
    </PlayerContext.Provider>
  );
};

export const usePlayer = (): PlayerContextType => {
  const context = useContext(PlayerContext);
  if (!context) {
    throw new Error('usePlayer must be used within a PlayerProvider');
  }
  return context;
};
