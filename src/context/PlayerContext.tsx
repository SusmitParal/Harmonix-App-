import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { adaptiveAudioEngine } from '../services/adaptiveAudioEngine';
import { audioEngine } from '../services/audioEngine';
import { cacheService } from '../services/cacheService';
import { CURATED_PARTY100_TRACKS, CURATED_TRIP100_TRACKS } from '../services/curatedPlaylists';
import { CURATED_CATALOG, isFullLengthStreamUrl, musicApiService } from '../services/musicApiService';
import { offlineCache, silentlyDownloadAndCache } from '../services/offlineCache';
import { partySyncService } from '../services/partySyncService';
import { playbackShield, PlaybackShieldSnapshot, WifiLatencyBypassMode } from '../services/playbackShield';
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
  endlessQueueEnabled: boolean;
  setEndlessQueueEnabled: (enabled: boolean) => void;
  toggleEndlessQueue: () => void;
  isLoadingAutoplay: boolean;
  loadMoreAutoplay: () => Promise<void>;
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
  resetAudioToBypass: () => void;
  masterSettings: AudioMasterSettings;
  updateMasterSettings: (settings: Partial<AudioMasterSettings>) => void;
  audioQuality: AudioQualityTier;
  setAudioQuality: (quality: AudioQualityTier) => void;
  autopilotEnabled: boolean;
  setAutopilotEnabled: (enabled: boolean) => void;
  autopilotYieldedForTrack: boolean;

  // Playback Shield & Wi-Fi Latency Bypass
  playbackShieldState: PlaybackShieldSnapshot;
  setShieldEnabled: (enabled: boolean) => void;
  setWifiLatencyBypass: (mode: WifiLatencyBypassMode) => void;
  requestShieldPermissions: () => Promise<void>;
  measureWifiLatency: () => Promise<void>;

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
const STORAGE_KEY_ENDLESS_QUEUE = 'harmonix_endless_autoplay';
const STORAGE_KEY_PLAYBACK_SESSION = 'harmonix_playback_session_v1';

interface SavedPlaybackSession {
  currentTrack: Track;
  currentTime: number;
  duration: number;
  queue: Track[];
  originalQueue?: Track[];
  queueIndex: number;
  priorityQueue: Track[];
  queueSourceLabel: string;
  recentPrevious?: Track[];
  volume: number;
  isMuted: boolean;
  savedAt: number;
}

function hasExplicitTrackDeepLink(): boolean {
  try {
    const hash = window.location.hash || '';
    const params = new URLSearchParams(window.location.search || '');
    return Boolean(params.get('track') || hash.startsWith('#track='));
  } catch {
    return false;
  }
}

function readInitialPlaybackSession(): SavedPlaybackSession | null {
  if (hasExplicitTrackDeepLink()) return null;
  try {
    const raw = localStorage.getItem(STORAGE_KEY_PLAYBACK_SESSION);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as Partial<SavedPlaybackSession>;
    if (!parsed?.currentTrack?.id || !parsed.currentTrack.title) return null;

    const rawDuration =
      typeof parsed.duration === 'number' && Number.isFinite(parsed.duration) && parsed.duration > 0
        ? parsed.duration
        : parsed.currentTrack.duration || 210;
    const rawTime =
      typeof parsed.currentTime === 'number' && Number.isFinite(parsed.currentTime) && parsed.currentTime >= 0
        ? parsed.currentTime
        : 0;
    // If track essentially reached the very end, restart cleanly at 0:00
    const safeTime = rawDuration > 5 && rawTime >= rawDuration - 0.75 ? 0 : Math.min(rawTime, rawDuration);

    const rawQueue = Array.isArray(parsed.queue) && parsed.queue.length > 0 ? parsed.queue : [parsed.currentTrack];
    let qIdx = typeof parsed.queueIndex === 'number' && Number.isFinite(parsed.queueIndex) ? parsed.queueIndex : 0;
    if (qIdx < 0 || qIdx >= rawQueue.length || rawQueue[qIdx]?.id !== parsed.currentTrack.id) {
      const matched = rawQueue.findIndex((t) => t?.id === parsed.currentTrack!.id);
      qIdx = matched >= 0 ? matched : 0;
    }

    return {
      currentTrack: parsed.currentTrack,
      currentTime: safeTime,
      duration: rawDuration,
      queue: rawQueue,
      originalQueue:
        Array.isArray(parsed.originalQueue) && parsed.originalQueue.length > 0 ? parsed.originalQueue : rawQueue,
      queueIndex: qIdx,
      priorityQueue: Array.isArray(parsed.priorityQueue) ? parsed.priorityQueue : [],
      queueSourceLabel: parsed.queueSourceLabel || 'Harmonix Mix',
      recentPrevious: Array.isArray(parsed.recentPrevious) ? parsed.recentPrevious : [],
      volume:
        typeof parsed.volume === 'number' && Number.isFinite(parsed.volume)
          ? Math.max(0, Math.min(1, parsed.volume))
          : 0.85,
      isMuted: Boolean(parsed.isMuted),
      savedAt: typeof parsed.savedAt === 'number' ? parsed.savedAt : Date.now(),
    };
  } catch {
    return null;
  }
}

function compactQueueWindow(tracks: Track[], activeIndex: number, maxItems = 60): { items: Track[]; index: number } {
  if (tracks.length <= maxItems) {
    return { items: tracks, index: Math.max(0, Math.min(activeIndex, Math.max(0, tracks.length - 1))) };
  }
  const safeIdx = Math.max(0, Math.min(activeIndex, tracks.length - 1));
  const start = Math.max(0, Math.min(safeIdx - 15, tracks.length - maxItems));
  const end = Math.min(tracks.length, start + maxItems);
  return {
    items: tracks.slice(start, end),
    index: safeIdx - start,
  };
}

function formatResumeClock(secs: number): string {
  if (!Number.isFinite(secs) || secs < 0) return '0:00';
  const m = Math.floor(secs / 60);
  const s = Math.floor(secs % 60);
  return `${m}:${s < 10 ? '0' : ''}${s}`;
}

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
  const initialSessionRef = useRef<SavedPlaybackSession | null | undefined>(undefined);
  if (initialSessionRef.current === undefined) {
    initialSessionRef.current = readInitialPlaybackSession();
  }
  const initialSession = initialSessionRef.current;

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const recoveryTierRef = useRef<number>(0);
  const stallTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const autoResumeTimerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const shouldBePlayingRef = useRef<boolean>(false);
  const isRecoveringStreamRef = useRef<boolean>(false);
  const pendingResumeTimeRef = useRef<number | null>(
    initialSession && initialSession.currentTime > 0.25 ? initialSession.currentTime : null
  );
  const lastSessionSaveAtRef = useRef<number>(0);
  const hasShownResumeToastRef = useRef<boolean>(false);
  const trackMapRef = useRef<Map<string, Track>>(new Map());

  // Seed initial known tracks map (including restored session tracks)
  if (trackMapRef.current.size === 0) {
    [
      ...CURATED_CATALOG,
      ...CURATED_TRIP100_TRACKS,
      ...CURATED_PARTY100_TRACKS,
      ...(initialSession ? [initialSession.currentTrack, ...initialSession.queue, ...initialSession.priorityQueue] : []),
    ].forEach((t) => {
      if (t?.id) trackMapRef.current.set(t.id, t);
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

  // Playback state (hydrated from last saved session so user resumes exactly where they left off)
  const [currentTrack, setCurrentTrack] = useState<Track | null>(
    () => initialSession?.currentTrack ?? CURATED_CATALOG[0]
  );
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState<number>(() => initialSession?.currentTime ?? 0);
  const [duration, setDuration] = useState<number>(
    () => initialSession?.duration ?? CURATED_CATALOG[0].duration
  );
  const [volume, setVolumeState] = useState<number>(() => initialSession?.volume ?? 0.85);
  const [isMuted, setIsMuted] = useState<boolean>(() => initialSession?.isMuted ?? false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_REPEAT);
      if (saved === 'off' || saved === 'all' || saved === 'one') return saved;
    } catch {
      // ignore
    }
    return 'off'; // Spotify behavior: Repeat Off by default so Never-Ending Queue flows seamlessly
  });
  const [isShuffled, setIsShuffled] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_KEY_SHUFFLE) === 'true';
    } catch {
      return false;
    }
  });
  const [endlessQueueEnabled, setEndlessQueueEnabledState] = useState<boolean>(() => {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_ENDLESS_QUEUE);
      if (saved === 'false') return false;
    } catch {
      // ignore
    }
    return true; // Spotify-style Endless Autoplay ON by default
  });
  const [isLoadingAutoplay, setIsLoadingAutoplay] = useState(false);
  const [queue, setQueue] = useState<Track[]>(() => initialSession?.queue ?? CURATED_CATALOG);
  const [queueIndex, setQueueIndex] = useState<number>(() => initialSession?.queueIndex ?? 0);
  const [priorityQueue, setPriorityQueue] = useState<Track[]>(() => initialSession?.priorityQueue ?? []);
  const [queueSourceLabel, setQueueSourceLabel] = useState<string>(
    () => initialSession?.queueSourceLabel ?? 'Harmonix Mix'
  );

  // Synchronous refs to prevent stale closures across rapid Next/Prev/Auto-Advance events
  const originalQueueRef = useRef<Track[]>(initialSession?.originalQueue ?? CURATED_CATALOG);
  const queueRef = useRef<Track[]>(initialSession?.queue ?? CURATED_CATALOG);
  const queueIndexRef = useRef<number>(initialSession?.queueIndex ?? 0);
  const priorityQueueRef = useRef<Track[]>(initialSession?.priorityQueue ?? []);
  const queueSourceLabelRef = useRef<string>(initialSession?.queueSourceLabel ?? 'Harmonix Mix');
  const volumeRef = useRef<number>(initialSession?.volume ?? 0.85);
  const isMutedRef = useRef<boolean>(initialSession?.isMuted ?? false);
  const currentTimeRef = useRef<number>(initialSession?.currentTime ?? 0);
  const durationRef = useRef<number>(initialSession?.duration ?? CURATED_CATALOG[0].duration);
  const isShuffledRef = useRef<boolean>(isShuffled);
  const repeatModeRef = useRef<'off' | 'all' | 'one'>(repeatMode);
  const endlessQueueEnabledRef = useRef<boolean>(endlessQueueEnabled);
  const currentTrackRef = useRef<Track | null>(initialSession?.currentTrack ?? CURATED_CATALOG[0]);
  const playedHistoryStackRef = useRef<Track[]>(initialSession?.recentPrevious ?? []);
  const autoplayBatchRef = useRef<number>(0);
  const autoplayFetchingPromiseRef = useRef<Promise<Track[]> | null>(null);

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
    queueSourceLabelRef.current = queueSourceLabel;
  }, [queueSourceLabel]);
  useEffect(() => {
    volumeRef.current = volume;
  }, [volume]);
  useEffect(() => {
    isMutedRef.current = isMuted;
  }, [isMuted]);
  useEffect(() => {
    durationRef.current = duration;
  }, [duration]);
  useEffect(() => {
    isShuffledRef.current = isShuffled;
  }, [isShuffled]);
  useEffect(() => {
    repeatModeRef.current = repeatMode;
  }, [repeatMode]);
  useEffect(() => {
    endlessQueueEnabledRef.current = endlessQueueEnabled;
  }, [endlessQueueEnabled]);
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

  // Studio EQ, Mastering, Adaptive Autopilot & Audio Quality
  const [eqSettings, setEqSettingsState] = useState<EqSettings>(audioEngine.eqSettings);
  const [masterSettings, setMasterSettingsState] = useState<AudioMasterSettings>(audioEngine.masterSettings);
  const [autopilotEnabled, setAutopilotEnabledState] = useState<boolean>(() => adaptiveAudioEngine.isEnabled());
  const [autopilotYieldedForTrack, setAutopilotYieldedForTrack] = useState<boolean>(false);
  const [playbackShieldState, setPlaybackShieldState] = useState<PlaybackShieldSnapshot>(() =>
    playbackShield.getSnapshot()
  );
  const lastMediaPositionSyncRef = useRef<number>(0);
  const isHotSwappingRamRef = useRef<boolean>(false);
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

  // Snapshot full playback state immediately to localStorage so user always catches up where they left off
  const persistPlaybackSession = useCallback((explicitTimeSec?: number) => {
    const track = currentTrackRef.current;
    if (!track?.id) return;
    // Do not overwrite user's personal session while listening as a guest in someone else's Party Sync room
    if (partySyncService.getSnapshot().inRoom && partySyncService.getSnapshot().role !== 'host') return;

    const el = audioRef.current;
    let resolvedTime = currentTimeRef.current;
    if (typeof explicitTimeSec === 'number' && Number.isFinite(explicitTimeSec)) {
      resolvedTime = Math.max(0, explicitTimeSec);
    } else if (pendingResumeTimeRef.current !== null) {
      resolvedTime = pendingResumeTimeRef.current;
    } else if (el && el.readyState >= 1 && Number.isFinite(el.currentTime)) {
      resolvedTime = Math.max(0, el.currentTime);
    }

    const resolvedDuration =
      el && Number.isFinite(el.duration) && el.duration > 0
        ? el.duration
        : durationRef.current || track.duration || 210;

    const compactedQueue = compactQueueWindow(queueRef.current, queueIndexRef.current, 60);
    const compactedOriginal = compactQueueWindow(
      originalQueueRef.current.length > 0 ? originalQueueRef.current : queueRef.current,
      queueIndexRef.current,
      60
    );

    const payload: SavedPlaybackSession = {
      currentTrack: track,
      currentTime: resolvedTime,
      duration: resolvedDuration,
      queue: compactedQueue.items,
      originalQueue: compactedOriginal.items,
      queueIndex: compactedQueue.index,
      priorityQueue: priorityQueueRef.current.slice(0, 40),
      queueSourceLabel: queueSourceLabelRef.current || 'Harmonix Mix',
      recentPrevious: playedHistoryStackRef.current.slice(-20),
      volume: volumeRef.current,
      isMuted: isMutedRef.current,
      savedAt: Date.now(),
    };

    try {
      localStorage.setItem(STORAGE_KEY_PLAYBACK_SESSION, JSON.stringify(payload));
      lastSessionSaveAtRef.current = Date.now();
    } catch {
      // ignore storage quota edge
    }
  }, []);

  // Initialize Audio Engine, restore volume, attach Adaptive Sound Autopilot & Wi-Fi Latency Shield
  useEffect(() => {
    const unsubShield = playbackShield.subscribe(setPlaybackShieldState);
    const stopLatencyProbe = playbackShield.startLatencyMonitor();

    adaptiveAudioEngine.registerSyncCallbacks({
      onDspSync: ({ eq, master }) => {
        setEqSettingsState(eq);
        setMasterSettingsState(master);
      },
      onYieldChange: (yielded) => {
        setAutopilotYieldedForTrack(yielded);
      },
    });

    let cleanupMonitor: (() => void) | undefined;
    if (audioRef.current) {
      const initialVol = isMutedRef.current ? 0 : volumeRef.current;
      audioRef.current.volume = initialVol;
      audioEngine.setVolume(initialVol);
      audioEngine.initialize(audioRef.current);
      cleanupMonitor = adaptiveAudioEngine.attachStreamHealthMonitor(audioRef.current, () => {
        if (priorityQueueRef.current.length > 0) return priorityQueueRef.current[0];
        const q = queueRef.current;
        if (q.length === 0) return null;
        if (queueIndexRef.current + 1 < q.length) return q[queueIndexRef.current + 1];
        return repeatModeRef.current === 'all' ? q[0] : null;
      });
    }

    return () => {
      unsubShield();
      stopLatencyProbe();
      cleanupMonitor?.();
      playbackShield.releaseWakeLock().catch(() => {});
    };
  }, []);

  // Keep Wake Lock active whenever music should play so mobile OS multitasking never sleeps the audio thread
  useEffect(() => {
    playbackShield.setActiveTrackId(currentTrack?.id ?? null);
    if (isPlaying && playbackShield.isEnabled()) {
      playbackShield.acquireWakeLock().catch(() => {});
    } else {
      playbackShield.releaseWakeLock().catch(() => {});
    }
  }, [currentTrack?.id, isPlaying]);

  // Persist session whenever queue, track, volume, or mute updates, and immediately on pagehide/beforeunload/tab hide
  useEffect(() => {
    persistPlaybackSession();
  }, [currentTrack, queue, queueIndex, priorityQueue, queueSourceLabel, volume, isMuted, persistPlaybackSession]);

  useEffect(() => {
    const flushSession = () => {
      persistPlaybackSession();
    };
    const onVisibilityLeave = () => {
      if (document.visibilityState === 'hidden') {
        persistPlaybackSession();
      }
    };
    window.addEventListener('pagehide', flushSession);
    window.addEventListener('beforeunload', flushSession);
    document.addEventListener('visibilitychange', onVisibilityLeave);
    return () => {
      window.removeEventListener('pagehide', flushSession);
      window.removeEventListener('beforeunload', flushSession);
      document.removeEventListener('visibilitychange', onVisibilityLeave);
    };
  }, [persistPlaybackSession]);

  // Show a gentle resume toast after splash screen finishes if restored mid-song or from previous session
  useEffect(() => {
    if (hasShownResumeToastRef.current || !initialSession) return;
    hasShownResumeToastRef.current = true;
    const shouldNotify =
      initialSession.currentTime >= 3 || initialSession.currentTrack.id !== CURATED_CATALOG[0].id;
    if (!shouldNotify) return;

    const timer = setTimeout(() => {
      if (!shouldBePlayingRef.current && currentTrackRef.current?.id === initialSession.currentTrack.id) {
        const timeText =
          initialSession.currentTime >= 3 ? ` · ${formatResumeClock(initialSession.currentTime)}` : '';
        showToast(`Ready to resume "${initialSession.currentTrack.title}"${timeText}`);
      }
    }, 2350);

    return () => clearTimeout(timer);
  }, [initialSession, showToast]);

  // Pre-load initial/restored track at exact saved timestamp + warm preload for upcoming track
  useEffect(() => {
    const el = audioRef.current;
    if (!el || !currentTrack) return;

    let cancelled = false;
    const applyPendingSeek = () => {
      const target = pendingResumeTimeRef.current;
      if (target === null || !el.paused) return;
      const maxSeek = Number.isFinite(el.duration) && el.duration > 1 ? el.duration - 0.5 : target;
      const safeTarget = Math.max(0, Math.min(target, maxSeek));
      try {
        el.currentTime = safeTarget;
        currentTimeRef.current = safeTarget;
        setCurrentTime(safeTarget);
      } catch {
        // will be retried when play() is invoked
      }
    };

    audioEngine
      .resolvePlayableUrl(currentTrack)
      .then((url) => {
        if (cancelled || !audioRef.current) return;
        const targetEl = audioRef.current;
        if (!targetEl.src || targetEl.src === '' || targetEl.src === window.location.href) {
          targetEl.src = url;
          if (pendingResumeTimeRef.current !== null) {
            if (targetEl.readyState >= 1) {
              applyPendingSeek();
            } else {
              targetEl.addEventListener('loadedmetadata', applyPendingSeek, { once: true });
            }
          }
        }
        if (playbackShield.isEnabled() && !url.startsWith('blob:')) {
          playbackShield.warmTrackToRam(currentTrack).catch(() => {});
        }
      })
      .catch(() => {});

    const upcoming =
      priorityQueueRef.current[0] ||
      queueRef.current[queueIndexRef.current + 1] ||
      null;
    if (upcoming && upcoming.id !== currentTrack.id) {
      audioEngine.preloadNextTrack(upcoming);
    }

    return () => {
      cancelled = true;
      el.removeEventListener('loadedmetadata', applyPendingSeek);
    };
  }, [currentTrack]);

  // Deep link #track=<id> support on startup
  useEffect(() => {
    try {
      const hash = window.location.hash;
      const params = new URLSearchParams(window.location.search);
      const trackParam = params.get('track') || (hash.startsWith('#track=') ? decodeURIComponent(hash.slice(7)) : '');
      if (trackParam) {
        pendingResumeTimeRef.current = null;
        currentTimeRef.current = 0;
        setCurrentTime(0);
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

  const clearStallTimer = useCallback(() => {
    if (stallTimerRef.current) {
      clearTimeout(stallTimerRef.current);
      stallTimerRef.current = null;
    }
  }, []);

  const clearAutoResumeTimer = useCallback(() => {
    if (autoResumeTimerRef.current) {
      clearTimeout(autoResumeTimerRef.current);
      autoResumeTimerRef.current = null;
    }
  }, []);

  /**
   * Recovers a stalled or dropped stream cleanly while preserving the exact mid-song playback position.
   */
  const recoverStreamAtPosition = useCallback(
    async (track: Track, resumePosSec: number): Promise<boolean> => {
      const el = audioRef.current;
      if (!el || isRecoveringStreamRef.current) return false;
      if (recoveryTierRef.current >= 4) return false;

      isRecoveringStreamRef.current = true;
      recoveryTierRef.current += 1;
      const safePos = Number.isFinite(resumePosSec) && resumePosSec > 0 ? resumePosSec : 0;

      try {
        await audioEngine.ensureAudioContext();
        const recoveredUrl = await audioEngine.recoverNextStreamTier(track, recoveryTierRef.current);
        el.src = recoveredUrl;
        el.playbackRate = audioEngine.getPlaybackRate();

        await new Promise<void>((resolve) => {
          if (el.readyState >= 1) {
            resolve();
            return;
          }
          const done = () => {
            clearTimeout(metaTimer);
            el.removeEventListener('loadedmetadata', done);
            resolve();
          };
          const metaTimer = setTimeout(done, 3500);
          el.addEventListener('loadedmetadata', done, { once: true });
        });

        if (safePos > 0 && (!Number.isFinite(el.duration) || safePos < el.duration - 1)) {
          try {
            el.currentTime = safePos;
          } catch {
            // ignore unseekable edge
          }
        }

        if (shouldBePlayingRef.current) {
          await el.play();
          setIsPlaying(true);
        }
        return true;
      } catch {
        return false;
      } finally {
        isRecoveringStreamRef.current = false;
      }
    },
    []
  );

  // Arm mid-song / start stall detection whenever loading or buffering a remote track
  const armStallRecovery = useCallback(
    (track: Track) => {
      clearStallTimer();
      stallTimerRef.current = setTimeout(async () => {
        const el = audioRef.current;
        if (!el || !track || el.ended) return;
        if (shouldBePlayingRef.current && (el.readyState < 3 || el.paused) && recoveryTierRef.current < 4) {
          await recoverStreamAtPosition(track, el.currentTime);
        }
      }, 4500);
    },
    [clearStallTimer, recoverStreamAtPosition]
  );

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

  const getBufferedAheadSec = useCallback((el: HTMLAudioElement): number => {
    try {
      const pos = el.currentTime || 0;
      for (let i = 0; i < el.buffered.length; i++) {
        if (pos >= el.buffered.start(i) - 0.25 && pos <= el.buffered.end(i)) {
          return Math.max(0, el.buffered.end(i) - pos);
        }
      }
    } catch {
      // ignore
    }
    return 0;
  }, []);

  /**
   * Seamlessly hot-swaps a live HTTP stream onto a 100%-downloaded local RAM Blob URL at exact currentTime
   * when Wi-Fi jitter or buffer drain threatens playback continuity.
   */
  const hotSwapToRamBlobIfNeeded = useCallback(
    async (track: Track, forceSwap = false): Promise<boolean> => {
      const el = audioRef.current;
      if (!el || isHotSwappingRamRef.current || el.ended) return false;
      if (!playbackShield.isEnabled()) return false;
      if (el.src && el.src.startsWith('blob:')) return false;
      if (currentTrackRef.current?.id !== track.id) return false;

      const ramUrl = playbackShield.getRamBlobUrl(track.id);
      if (!ramUrl) return false;

      const ahead = getBufferedAheadSec(el);
      const bypassThresholdSec = playbackShield.getBypassLeadSeconds() + 1.25;
      if (!forceSwap && el.readyState >= 3 && ahead > bypassThresholdSec) {
        return false;
      }

      isHotSwappingRamRef.current = true;
      const wasPlaying = shouldBePlayingRef.current || !el.paused;
      const exactPos = Number.isFinite(el.currentTime) ? el.currentTime : currentTimeRef.current;

      try {
        el.src = ramUrl;
        el.playbackRate = audioEngine.getPlaybackRate();

        await new Promise<void>((resolve) => {
          if (el.readyState >= 1) {
            resolve();
            return;
          }
          const done = () => {
            clearTimeout(metaTimer);
            el.removeEventListener('loadedmetadata', done);
            resolve();
          };
          const metaTimer = setTimeout(done, 1500);
          el.addEventListener('loadedmetadata', done, { once: true });
        });

        if (exactPos > 0 && (!Number.isFinite(el.duration) || exactPos < el.duration - 0.5)) {
          try {
            el.currentTime = exactPos;
          } catch {
            // ignore
          }
        }

        if (wasPlaying) {
          await audioEngine.ensureAudioContext();
          await el.play();
          setIsPlaying(true);
        }
        return true;
      } catch {
        return false;
      } finally {
        isHotSwappingRamRef.current = false;
      }
    },
    [getBufferedAheadSec]
  );

  const startAudioPlayback = useCallback(
    async (track: Track, startOffsetSec = 0, upcomingTrack?: Track | null) => {
      const el = audioRef.current;
      if (!el) return;

      trackMapRef.current.set(track.id, track);
      recoveryTierRef.current = 0;
      shouldBePlayingRef.current = true;
      const safeOffset = Number.isFinite(startOffsetSec) && startOffsetSec > 0 ? startOffsetSec : 0;
      pendingResumeTimeRef.current = safeOffset > 0 ? safeOffset : null;
      currentTimeRef.current = safeOffset;
      setCurrentTime(safeOffset);
      clearStallTimer();
      clearAutoResumeTimer();

      playbackShield.setActiveTrackId(track.id);
      currentTrackRef.current = track;
      setCurrentTrack(track);
      durationRef.current = track.duration || 210;
      setDuration(track.duration || 210);
      recordHistory(track);
      persistPlaybackSession(safeOffset);

      if (upcomingTrack && upcomingTrack.id !== track.id) {
        audioEngine.preloadNextTrack(upcomingTrack);
      }

      try {
        await audioEngine.ensureAudioContext();
        const playbackUrl = await audioEngine.resolvePlayableUrl(track);
        el.src = playbackUrl;
        clearAutoResumeTimer();
        audioEngine.setPlaybackRate(1.0);

        if (playbackShield.isEnabled() && !playbackUrl.startsWith('blob:')) {
          playbackShield
            .warmTrackToRam(track)
            .then((blobUrl) => {
              if (blobUrl && currentTrackRef.current?.id === track.id) {
                hotSwapToRamBlobIfNeeded(track, false).catch(() => {});
              }
            })
            .catch(() => {});
        }

        if (safeOffset > 0) {
          await new Promise<void>((resolve) => {
            if (el.readyState >= 1) {
              resolve();
              return;
            }
            const done = () => {
              clearTimeout(metaTimer);
              el.removeEventListener('loadedmetadata', done);
              resolve();
            };
            const metaTimer = setTimeout(done, 3500);
            el.addEventListener('loadedmetadata', done, { once: true });
          });
          if (!Number.isFinite(el.duration) || safeOffset < el.duration - 0.5) {
            try {
              el.currentTime = safeOffset;
            } catch {
              // ignore unseekable edge
            }
          }
          pendingResumeTimeRef.current = null;
        }

        armStallRecovery(track);

        try {
          await el.play();
          setIsPlaying(true);
          playbackShield.acquireWakeLock().catch(() => {});
          adaptiveAudioEngine.onTrackStarted(track);
        } catch {
          const ok = await recoverStreamAtPosition(track, safeOffset);
          if (ok) {
            playbackShield.acquireWakeLock().catch(() => {});
            adaptiveAudioEngine.onTrackStarted(track);
          } else {
            throw new Error('Primary and recovery tiers failed');
          }
        }
      } catch {
        try {
          const synthUrl = await studioAudioSynthesizer.getStudioUrlForTrack(track);
          if (audioRef.current) {
            audioRef.current.src = synthUrl;
            await audioRef.current.play();
            setIsPlaying(true);
            adaptiveAudioEngine.onTrackStarted(track);
          }
        } catch {
          shouldBePlayingRef.current = false;
          showToast('Tap play to start audio stream');
          setIsPlaying(false);
        }
      }
    },
    [
      armStallRecovery,
      clearAutoResumeTimer,
      clearStallTimer,
      hotSwapToRamBlobIfNeeded,
      persistPlaybackSession,
      recordHistory,
      recoverStreamAtPosition,
      showToast,
    ]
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
        autoplayBatchRef.current = 0;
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
          autoplayBatchRef.current = 0;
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
      maybeTopUpEndlessQueueRef.current?.(track);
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

      autoplayBatchRef.current = 0;
      const firstTrack = shuffled[0];
      const upcoming = priorityQueueRef.current[0] || shuffled[1] || null;
      showToast(`Shuffle Play · ${tracks.length} tracks`);
      await startAudioPlayback(firstTrack, 0, upcoming);
      maybeTopUpEndlessQueueRef.current?.(firstTrack);
    },
    [registerTracks, showToast, startAudioPlayback]
  );

  const togglePlayPause = useCallback(async () => {
    const el = audioRef.current;
    if (!el || !currentTrack) return;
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
      shouldBePlayingRef.current = false;
      clearAutoResumeTimer();
      clearStallTimer();
      const exactPos =
        el.readyState >= 1 && Number.isFinite(el.currentTime) ? el.currentTime : currentTimeRef.current;
      el.pause();
      currentTimeRef.current = exactPos;
      setCurrentTime(exactPos);
      setIsPlaying(false);
      persistPlaybackSession(exactPos);
    } else {
      shouldBePlayingRef.current = true;
      try {
        if (!el.src || el.src === '' || el.src === window.location.href) {
          const url = await audioEngine.resolvePlayableUrl(currentTrack);
          el.src = url;
        }

        if (pendingResumeTimeRef.current !== null) {
          const resumeTarget = pendingResumeTimeRef.current;
          if (el.readyState < 1) {
            await new Promise<void>((resolve) => {
              const done = () => {
                clearTimeout(metaTimer);
                el.removeEventListener('loadedmetadata', done);
                resolve();
              };
              const metaTimer = setTimeout(done, 3500);
              el.addEventListener('loadedmetadata', done, { once: true });
            });
          }
          const maxSeek = Number.isFinite(el.duration) && el.duration > 1 ? el.duration - 0.5 : resumeTarget;
          const clampedTarget = Math.max(0, Math.min(resumeTarget, maxSeek));
          try {
            el.currentTime = clampedTarget;
          } catch {
            // ignore unseekable edge
          }
          currentTimeRef.current = clampedTarget;
          setCurrentTime(clampedTarget);
          pendingResumeTimeRef.current = null;
        }

        armStallRecovery(currentTrack);
        await el.play();
        setIsPlaying(true);
        adaptiveAudioEngine.onTrackStarted(currentTrack);
      } catch {
        const resumeAt = pendingResumeTimeRef.current ?? currentTimeRef.current;
        const ok = await recoverStreamAtPosition(currentTrack, resumeAt);
        if (ok) {
          pendingResumeTimeRef.current = null;
          adaptiveAudioEngine.onTrackStarted(currentTrack);
          return;
        }
        try {
          const synthUrl = await studioAudioSynthesizer.getStudioUrlForTrack(currentTrack);
          el.src = synthUrl;
          await el.play();
          setIsPlaying(true);
          adaptiveAudioEngine.onTrackStarted(currentTrack);
        } catch {
          shouldBePlayingRef.current = false;
          showToast('Tap play to start audio stream');
          setIsPlaying(false);
        }
      }
    }
  }, [
    armStallRecovery,
    clearAutoResumeTimer,
    clearStallTimer,
    currentTrack,
    isPlaying,
    persistPlaybackSession,
    recoverStreamAtPosition,
    showToast,
  ]);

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
        const safeSeconds = Math.max(0, seconds);
        currentTimeRef.current = safeSeconds;
        setCurrentTime(safeSeconds);
        if (audioRef.current.readyState >= 1) {
          audioRef.current.currentTime = safeSeconds;
          pendingResumeTimeRef.current = null;
        } else {
          pendingResumeTimeRef.current = safeSeconds;
        }
        persistPlaybackSession(safeSeconds);
      }
    },
    [persistPlaybackSession, showToast]
  );

  /**
   * Spotify-style Never-Ending Radio Queue engine:
   * Fetches fresh similar tracks based on the current/last track, deduplicates against queue + history,
   * appends seamlessly to the queue, and trims old played entries so the queue runs indefinitely.
   */
  const appendEndlessTracks = useCallback(
    async (seedTrackOverride?: Track | null): Promise<Track[]> => {
      if (autoplayFetchingPromiseRef.current) {
        return autoplayFetchingPromiseRef.current;
      }

      const promise = (async () => {
        setIsLoadingAutoplay(true);
        try {
          const seed =
            seedTrackOverride ||
            currentTrackRef.current ||
            queueRef.current[queueRef.current.length - 1] ||
            CURATED_CATALOG[0];

          const exclude = [
            ...queueRef.current,
            ...priorityQueueRef.current,
            ...playedHistoryStackRef.current.slice(-50),
            ...(currentTrackRef.current ? [currentTrackRef.current] : []),
          ];

          const batchIdx = autoplayBatchRef.current++;
          const recs = await musicApiService.getAutoplayRecommendations(seed, exclude, batchIdx);

          if (recs.length > 0) {
            registerTracks(recs);
            const additions = isShuffledRef.current ? fisherYatesShuffle(recs) : recs;

            // Trim very old played items far behind queueIndex so 1000+ song sessions stay fast
            let active = [...queueRef.current];
            let curIdx = queueIndexRef.current;
            if (active.length > 140 && curIdx > 40) {
              const trimCount = curIdx - 30;
              active = active.slice(trimCount);
              curIdx -= trimCount;
            }

            const existingIds = new Set(active.map((t) => t.id));
            const uniqueAdditions = additions.filter((t) => !existingIds.has(t.id));
            const nextQueue = [...active, ...uniqueAdditions];

            queueRef.current = nextQueue;
            queueIndexRef.current = curIdx;
            originalQueueRef.current = [...originalQueueRef.current, ...uniqueAdditions];
            setQueue(nextQueue);
            setQueueIndex(curIdx);

            // Warm-preload the immediate next song if priority queue is empty
            const immediateNext = priorityQueueRef.current[0] || nextQueue[curIdx + 1];
            if (immediateNext) {
              audioEngine.preloadNextTrack(immediateNext);
            }
            return uniqueAdditions;
          }
          return [];
        } catch {
          return [];
        } finally {
          setIsLoadingAutoplay(false);
          autoplayFetchingPromiseRef.current = null;
        }
      })();

      autoplayFetchingPromiseRef.current = promise;
      return promise;
    },
    [registerTracks]
  );

  const maybeTopUpEndlessQueue = useCallback(
    (seedTrackOverride?: Track | null) => {
      if (!endlessQueueEnabledRef.current || repeatModeRef.current !== 'off') return;
      const remaining = queueRef.current.length - 1 - queueIndexRef.current;
      if (remaining <= 5) {
        appendEndlessTracks(seedTrackOverride).catch(() => {});
      }
    },
    [appendEndlessTracks]
  );

  const maybeTopUpEndlessQueueRef = useRef(maybeTopUpEndlessQueue);
  maybeTopUpEndlessQueueRef.current = maybeTopUpEndlessQueue;

  const loadMoreAutoplay = useCallback(async () => {
    const added = await appendEndlessTracks(currentTrackRef.current);
    if (added.length > 0) {
      showToast(`Added ${added.length} similar tracks to Autoplay`);
    }
  }, [appendEndlessTracks, showToast]);

  const setEndlessQueueEnabled = useCallback(
    (enabled: boolean) => {
      endlessQueueEnabledRef.current = enabled;
      setEndlessQueueEnabledState(enabled);
      try {
        localStorage.setItem(STORAGE_KEY_ENDLESS_QUEUE, String(enabled));
      } catch {
        // ignore
      }
      if (enabled) {
        maybeTopUpEndlessQueue(currentTrackRef.current);
        showToast('Never-Ending Autoplay ON · Plays similar songs automatically');
      } else {
        showToast('Never-Ending Autoplay OFF · Stops at end of queue');
      }
    },
    [maybeTopUpEndlessQueue, showToast]
  );

  const toggleEndlessQueue = useCallback(() => {
    setEndlessQueueEnabled(!endlessQueueEnabledRef.current);
  }, [setEndlessQueueEnabled]);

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
      maybeTopUpEndlessQueue(nextUp);
      return;
    }

    // 2. Otherwise step sequentially through the Context + Endless Autoplay Queue
    let activeQueue = queueRef.current;
    if (activeQueue.length === 0 && (endlessQueueEnabledRef.current || repeatModeRef.current === 'all')) {
      await appendEndlessTracks(cur);
      activeQueue = queueRef.current;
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
      } else if (endlessQueueEnabledRef.current) {
        const prevLen = activeQueue.length;
        await appendEndlessTracks(cur);
        activeQueue = queueRef.current;
        if (activeQueue.length > prevLen) {
          nextIdx = Math.max(0, prevLen);
        } else if (activeQueue.length > 0) {
          nextIdx = 0;
        }
      } else {
        // Autoplay OFF & Repeat OFF: stop cleanly at end of queue like Spotify
        shouldBePlayingRef.current = false;
        if (audioRef.current) {
          audioRef.current.pause();
        }
        setIsPlaying(false);
        showToast('Reached end of queue');
        return;
      }
    }

    if (activeQueue.length === 0) return;

    const boundedIdx = nextIdx % activeQueue.length;
    queueIndexRef.current = boundedIdx;
    setQueueIndex(boundedIdx);

    const nextItem = activeQueue[boundedIdx];
    if (nextItem) {
      const upcoming =
        priorityQueueRef.current[0] ||
        activeQueue[(boundedIdx + 1) % Math.max(1, activeQueue.length)];
      await startAudioPlayback(nextItem, 0, upcoming);
      maybeTopUpEndlessQueue(nextItem);
    }
  }, [appendEndlessTracks, maybeTopUpEndlessQueue, showToast, startAudioPlayback]);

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
      if (next === 'off') {
        maybeTopUpEndlessQueue(currentTrackRef.current);
      }
      showToast(
        next === 'all'
          ? 'Repeat all active'
          : next === 'one'
            ? 'Repeating current song'
            : endlessQueueEnabledRef.current
              ? 'Repeat off · Endless Autoplay active'
              : 'Repeat off'
      );
      return next;
    });
  }, [maybeTopUpEndlessQueue, showToast]);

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
      maybeTopUpEndlessQueueRef.current?.(currentTrackRef.current);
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
      maybeTopUpEndlessQueueRef.current?.(chosen);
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
    shouldBePlayingRef.current = playing;
    setIsPlaying(playing);
    if (typeof timeSec === 'number') setCurrentTime(timeSec);
    if (playing && track) {
      adaptiveAudioEngine.onTrackStarted(track);
    }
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

  // Studio EQ, Mastering & Adaptive Autopilot Controls
  const updateEq = useCallback((nextEq: EqSettings) => {
    adaptiveAudioEngine.notifyManualOverride(currentTrackRef.current?.id);
    audioEngine.updateEq(nextEq);
    setEqSettingsState({ ...audioEngine.eqSettings });
  }, []);

  const applyEqPreset = useCallback(
    (presetName: string) => {
      adaptiveAudioEngine.notifyManualOverride(currentTrackRef.current?.id);
      audioEngine.applyEqPreset(presetName);
      setEqSettingsState({ ...audioEngine.eqSettings });
      showToast(`EQ Preset: ${presetName}`);
    },
    [showToast]
  );

  const resetAudioToBypass = useCallback(() => {
    adaptiveAudioEngine.notifyManualOverride(currentTrackRef.current?.id);
    audioEngine.setSyncLatency(0);
    audioEngine.applyEqPreset('Flat');
    audioEngine.updateMasterSettings({
      normalizeVolume: false,
      tubeSaturation: false,
      subBassExciter: 0,
      trebleExciter: 0,
    });
    audioEngine.setSpatialWidth(1.0, 250);
    setEqSettingsState({ ...audioEngine.eqSettings });
    setMasterSettingsState({ ...audioEngine.masterSettings });
    showToast('Hardware Bypass active for this track');
  }, [showToast]);

  const updateMasterSettings = useCallback((settings: Partial<AudioMasterSettings>) => {
    adaptiveAudioEngine.notifyManualOverride(currentTrackRef.current?.id);
    audioEngine.updateMasterSettings(settings);
    setMasterSettingsState({ ...audioEngine.masterSettings });
  }, []);

  const setAutopilotEnabled = useCallback(
    (enabled: boolean) => {
      const synced = adaptiveAudioEngine.setEnabled(enabled);
      setAutopilotEnabledState(enabled);
      setEqSettingsState(synced.eq);
      setMasterSettingsState(synced.master);
      showToast(
        enabled
          ? 'Adaptive Sound Autopilot enabled'
          : 'Adaptive Sound Autopilot off · Manual DSP restored'
      );
    },
    [showToast]
  );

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

  const setShieldEnabled = useCallback(
    (enabled: boolean) => {
      playbackShield.setEnabled(enabled);
      if (enabled && currentTrackRef.current) {
        playbackShield.warmTrackToRam(currentTrackRef.current).catch(() => {});
      }
      showToast(enabled ? 'Zero-Buffer RAM Shield enabled' : 'Zero-Buffer RAM Shield disabled');
    },
    [showToast]
  );

  const setWifiLatencyBypass = useCallback(
    (mode: WifiLatencyBypassMode) => {
      playbackShield.setWifiLatencyBypass(mode);
      showToast(
        mode === 'auto'
          ? 'Wi-Fi Latency Bypass set to Auto'
          : `Wi-Fi Latency Bypass set to ${mode}ms`
      );
    },
    [showToast]
  );

  const requestShieldPermissions = useCallback(async () => {
    const res = await playbackShield.requestPlaybackPermissions();
    if (res.storagePersisted && (res.notifications === 'granted' || res.notifications === 'unsupported')) {
      showToast('Background & Persistent Storage protections active');
    } else if (res.storagePersisted) {
      showToast('Persistent Storage locked · enable Notifications for max background priority');
    } else {
      showToast('Permissions updated · keep battery optimization unrestricted for background play');
    }
  }, [showToast]);

  const measureWifiLatency = useCallback(async () => {
    const res = await playbackShield.measureWifiLatency();
    showToast(`Wi-Fi Latency: ${res.latencyMs}ms (Jitter ±${res.jitterMs}ms)`);
  }, [showToast]);

  const openQrShareForTrack = useCallback((track: Track) => {
    trackMapRef.current.set(track.id, track);
    setShareTargetTrack(track);
    setIsQrModalOpen(true);
  }, []);

  // MediaSession integration so mobile/desktop browsers never suspend background playback
  useEffect(() => {
    if (!('mediaSession' in navigator) || !currentTrack) return;
    try {
      navigator.mediaSession.metadata = new MediaMetadata({
        title: currentTrack.title,
        artist: currentTrack.artist,
        album: currentTrack.album || 'Harmonix',
        artwork: currentTrack.artwork
          ? [{ src: currentTrack.artwork, sizes: '500x500', type: 'image/jpeg' }]
          : [],
      });
      navigator.mediaSession.playbackState = isPlaying ? 'playing' : 'paused';
      navigator.mediaSession.setActionHandler('play', () => {
        if (!isPlaying) {
          togglePlayPause();
        } else if (audioRef.current && audioRef.current.paused) {
          shouldBePlayingRef.current = true;
          audioEngine.ensureAudioContext().catch(() => {});
          audioRef.current.play().catch(() => {});
        }
      });
      navigator.mediaSession.setActionHandler('pause', () => {
        shouldBePlayingRef.current = false;
        clearAutoResumeTimer();
        clearStallTimer();
        const exactPos =
          audioRef.current && audioRef.current.readyState >= 1 && Number.isFinite(audioRef.current.currentTime)
            ? audioRef.current.currentTime
            : currentTimeRef.current;
        if (audioRef.current) audioRef.current.pause();
        currentTimeRef.current = exactPos;
        setCurrentTime(exactPos);
        setIsPlaying(false);
        persistPlaybackSession(exactPos);
      });
      navigator.mediaSession.setActionHandler('previoustrack', () => prevTrack());
      navigator.mediaSession.setActionHandler('nexttrack', () => nextTrack());
      navigator.mediaSession.setActionHandler('seekto', (details) => {
        if (typeof details.seekTime === 'number') seekTo(details.seekTime);
      });
    } catch {
      // ignore unsupported MediaSession actions
    }
  }, [
    clearAutoResumeTimer,
    clearStallTimer,
    currentTrack,
    isPlaying,
    nextTrack,
    persistPlaybackSession,
    prevTrack,
    seekTo,
    togglePlayPause,
  ]);

  // Audio element listeners + Mid-song stall/pause auto-resume + 3-tier recovery
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const onTimeUpdate = () => {
      // Never let a browser reset/preload tick clobber the restored timestamp while paused
      if (pendingResumeTimeRef.current !== null && el.paused) {
        return;
      }
      const pos = Number.isFinite(el.currentTime) ? el.currentTime : 0;
      currentTimeRef.current = pos;
      setCurrentTime(pos);
      if (Number.isFinite(el.duration) && el.duration > 0) {
        durationRef.current = el.duration;
        setDuration(el.duration);
        if (
          'mediaSession' in navigator &&
          typeof navigator.mediaSession.setPositionState === 'function' &&
          !el.paused &&
          Date.now() - lastMediaPositionSyncRef.current >= 5000
        ) {
          lastMediaPositionSyncRef.current = Date.now();
          try {
            navigator.mediaSession.setPositionState({
              duration: el.duration,
              playbackRate: el.playbackRate || 1,
              position: Math.min(pos, el.duration),
            });
          } catch {
            // ignore
          }
        }
      }
      if (el.readyState >= 3 && !el.paused) {
        clearStallTimer();
        if (pendingResumeTimeRef.current !== null && pos >= 0.5) {
          pendingResumeTimeRef.current = null;
        }
      }
      if (!el.paused && playbackShield.isEnabled() && currentTrackRef.current && !el.src.startsWith('blob:')) {
        const ahead = getBufferedAheadSec(el);
        const bypassSec = playbackShield.getBypassLeadSeconds() + 1.0;
        if (ahead < bypassSec && playbackShield.getRamBlobUrl(currentTrackRef.current.id)) {
          hotSwapToRamBlobIfNeeded(currentTrackRef.current, true).catch(() => {});
        }
      }
      if (!el.paused && Date.now() - lastSessionSaveAtRef.current >= 2000) {
        persistPlaybackSession(pos);
      }
    };

    const onCanPlay = () => {
      clearStallTimer();
    };

    const onPlaying = () => {
      clearStallTimer();
      clearAutoResumeTimer();
      setIsPlaying(true);
    };

    const onWaitingOrStalled = () => {
      const track = currentTrackRef.current;
      if (!track || el.ended) return;
      if (shouldBePlayingRef.current && !partySyncService.getSnapshot().inRoom) {
        if (playbackShield.isEnabled() && playbackShield.getRamBlobUrl(track.id) && !el.src.startsWith('blob:')) {
          hotSwapToRamBlobIfNeeded(track, true).catch(() => {});
        }
        armStallRecovery(track);
      }
    };

    const onPause = () => {
      if (
        shouldBePlayingRef.current &&
        !el.ended &&
        !partySyncService.getSnapshot().inRoom &&
        !isHotSwappingRamRef.current
      ) {
        // Unexpected mid-song pause caused by browser focus/buffer/AudioContext hiccup -> auto-resume
        clearAutoResumeTimer();
        autoResumeTimerRef.current = setTimeout(async () => {
          if (
            shouldBePlayingRef.current &&
            el.paused &&
            !el.ended &&
            !partySyncService.getSnapshot().inRoom &&
            !isRecoveringStreamRef.current &&
            !isHotSwappingRamRef.current
          ) {
            try {
              await audioEngine.ensureAudioContext();
              const activeTrack = currentTrackRef.current;
              if (activeTrack && playbackShield.isEnabled() && !el.src.startsWith('blob:')) {
                const swapped = await hotSwapToRamBlobIfNeeded(activeTrack, true);
                if (swapped) return;
              }
              await el.play();
              setIsPlaying(true);
            } catch {
              const activeTrack = currentTrackRef.current;
              if (activeTrack) {
                await recoverStreamAtPosition(activeTrack, el.currentTime);
              }
            }
          }
        }, 160);
        return;
      }
      if (!isHotSwappingRamRef.current) {
        setIsPlaying(false);
        if (!el.ended) {
          const pos =
            pendingResumeTimeRef.current !== null
              ? pendingResumeTimeRef.current
              : el.readyState >= 1 && Number.isFinite(el.currentTime)
                ? el.currentTime
                : currentTimeRef.current;
          persistPlaybackSession(pos);
        }
      }
    };

    const onVisibilityOrFocus = () => {
      playbackShield.handleVisibilityForWakeLock();
      if (
        shouldBePlayingRef.current &&
        !el.ended &&
        !partySyncService.getSnapshot().inRoom
      ) {
        audioEngine.ensureAudioContext().catch(() => {});
        if (el.paused && !isRecoveringStreamRef.current && !isHotSwappingRamRef.current) {
          el.play().catch(() => {});
        }
      }
    };

    const onEnded = () => {
      clearStallTimer();
      clearAutoResumeTimer();
      if (partySyncService.getSnapshot().inRoom) {
        shouldBePlayingRef.current = false;
        setIsPlaying(false);
        return;
      }
      if (repeatMode === 'one') {
        shouldBePlayingRef.current = true;
        el.currentTime = 0;
        currentTimeRef.current = 0;
        persistPlaybackSession(0);
        el.play().catch(console.error);
      } else {
        nextTrack();
      }
    };

    const onError = async () => {
      const track = currentTrackRef.current;
      if (!track) {
        shouldBePlayingRef.current = false;
        setIsPlaying(false);
        return;
      }
      if (el.src && el.src.startsWith('blob:') && recoveryTierRef.current >= 4) {
        shouldBePlayingRef.current = false;
        setIsPlaying(false);
        return;
      }

      if (recoveryTierRef.current < 4) {
        const resumeAt = pendingResumeTimeRef.current ?? el.currentTime;
        const ok = await recoverStreamAtPosition(track, resumeAt);
        if (ok) return;
      }
      shouldBePlayingRef.current = false;
      setIsPlaying(false);
    };

    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('canplay', onCanPlay);
    el.addEventListener('playing', onPlaying);
    el.addEventListener('waiting', onWaitingOrStalled);
    el.addEventListener('stalled', onWaitingOrStalled);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    el.addEventListener('error', onError);
    document.addEventListener('visibilitychange', onVisibilityOrFocus);
    window.addEventListener('focus', onVisibilityOrFocus);

    return () => {
      clearStallTimer();
      clearAutoResumeTimer();
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('canplay', onCanPlay);
      el.removeEventListener('playing', onPlaying);
      el.removeEventListener('waiting', onWaitingOrStalled);
      el.removeEventListener('stalled', onWaitingOrStalled);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('error', onError);
      document.removeEventListener('visibilitychange', onVisibilityOrFocus);
      window.removeEventListener('focus', onVisibilityOrFocus);
    };
  }, [
    armStallRecovery,
    clearAutoResumeTimer,
    clearStallTimer,
    getBufferedAheadSec,
    hotSwapToRamBlobIfNeeded,
    nextTrack,
    persistPlaybackSession,
    recoverStreamAtPosition,
    repeatMode,
  ]);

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
        endlessQueueEnabled,
        setEndlessQueueEnabled,
        toggleEndlessQueue,
        isLoadingAutoplay,
        loadMoreAutoplay,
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
        resetAudioToBypass,
        masterSettings,
        updateMasterSettings,
        audioQuality,
        setAudioQuality,
        autopilotEnabled,
        setAutopilotEnabled,
        autopilotYieldedForTrack,

        playbackShieldState,
        setShieldEnabled,
        setWifiLatencyBypass,
        requestShieldPermissions,
        measureWifiLatency,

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
      <audio ref={audioRef} preload="auto" />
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
