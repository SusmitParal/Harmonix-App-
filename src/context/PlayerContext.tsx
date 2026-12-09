import React, { createContext, useContext, useEffect, useRef, useState, useCallback } from 'react';
import { audioEngine } from '../services/audioEngine';
import { cacheService } from '../services/cacheService';
import { CURATED_CATALOG } from '../services/musicApiService';
import { studioAudioSynthesizer } from '../services/studioAudioSynthesizer';
import { AudioMasterSettings, AudioQualityTier, EqSettings, Playlist, Track } from '../types/music';

interface PlayerContextType {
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

  // Actions
  playTrack: (track: Track, newQueue?: Track[]) => Promise<void>;
  togglePlayPause: () => Promise<void>;
  seekTo: (seconds: number) => void;
  nextTrack: () => void;
  prevTrack: () => void;
  setVolume: (val: number) => void;
  toggleMute: () => void;
  toggleShuffle: () => void;
  cycleRepeatMode: () => void;
  addToQueue: (track: Track) => void;

  // Favorites & Caching
  likedTrackIds: Set<string>;
  toggleFavorite: (track: Track) => void;
  cachedTrackIds: Set<string>;
  cachingTrackId: string | null;
  cachingProgress: number;
  cacheTrackOffline: (track: Track) => Promise<void>;
  refreshCachedTracks: () => Promise<void>;

  // Playlists
  playlists: Playlist[];
  createPlaylist: (name: string, description?: string) => Playlist;
  addTrackToPlaylist: (playlistId: string, trackId: string) => void;
  removeTrackFromPlaylist: (playlistId: string, trackId: string) => void;

  // Studio Audio Engine (5-Band EQ, Normalization, Peak Limiter & Bitrate)
  eqSettings: EqSettings;
  updateEq: (nextEq: EqSettings) => void;
  applyEqPreset: (presetName: string) => void;
  masterSettings: AudioMasterSettings;
  updateMasterSettings: (settings: Partial<AudioMasterSettings>) => void;
  audioQuality: AudioQualityTier;
  setAudioQuality: (quality: AudioQualityTier) => void;

  // UI sheets & navigation
  activeTab: 'home' | 'search' | 'library' | 'profile';
  setActiveTab: (tab: 'home' | 'search' | 'library' | 'profile') => void;
  isFullScreenPlayerOpen: boolean;
  setIsFullScreenPlayerOpen: (open: boolean) => void;
  isMenuDrawerOpen: boolean;
  setIsMenuDrawerOpen: (open: boolean) => void;
  isQrModalOpen: boolean;
  setIsQrModalOpen: (open: boolean) => void;
  isSettingsModalOpen: boolean;
  setIsSettingsModalOpen: (open: boolean) => void;

  // Toast feedback
  toastMessage: string | null;
  showToast: (msg: string) => void;
}

const PlayerContext = createContext<PlayerContextType | null>(null);

const STORAGE_KEY_LIKED = 'harmonix_liked_songs';
const STORAGE_KEY_PLAYLISTS = 'harmonix_playlists_v2';
const STORAGE_KEY_QUALITY = 'harmonix_audio_quality';

export const PlayerProvider: React.FC<{ children: React.ReactNode }> = ({ children }) => {
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Playback state
  const [currentTrack, setCurrentTrack] = useState<Track | null>(CURATED_CATALOG[0]);
  const [isPlaying, setIsPlaying] = useState(false);
  const [currentTime, setCurrentTime] = useState(0);
  const [duration, setDuration] = useState(CURATED_CATALOG[0].duration);
  const [volume, setVolumeState] = useState(0.85);
  const [isMuted, setIsMuted] = useState(false);
  const [repeatMode, setRepeatMode] = useState<'off' | 'all' | 'one'>('all');
  const [isShuffled, setIsShuffled] = useState(false);
  const [queue, setQueue] = useState<Track[]>(CURATED_CATALOG);
  const [queueIndex, setQueueIndex] = useState(0);

  // Caching & Favorites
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

  // Playlists
  const [playlists, setPlaylists] = useState<Playlist[]>(() => {
    try {
      localStorage.removeItem('harmonix_playlists');
      const stored = localStorage.getItem(STORAGE_KEY_PLAYLISTS);
      if (stored) return JSON.parse(stored);
    } catch {
      // Fallback default playlist
    }
    return [
      {
        id: 'pl_hifi_favorites',
        name: 'Hi-Fi Studio Master',
        description: '320 kbps AAC favorites with studio EQ mastering',
        coverImage: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=600&auto=format&fit=crop',
        trackIds: ['rjkrTnma', 'pizXlfUB', 'eCaKjCac'],
        createdAt: Date.now() - 86400000 * 3,
      },
      {
        id: 'pl_chill_night',
        name: 'Midnight Study & Lo-Fi',
        description: 'Warm acoustic grooves and late-night chill beats',
        coverImage: 'https://images.unsplash.com/photo-1501386761578-eac5c94b800a?q=80&w=600&auto=format&fit=crop',
        trackIds: ['xOJcPRbX', 'ieq2pz5G', '_rJmbKSP'],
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

  // Navigation & Modals
  const [activeTab, setActiveTab] = useState<'home' | 'search' | 'library' | 'profile'>('home');
  const [isFullScreenPlayerOpen, setIsFullScreenPlayerOpen] = useState(false);
  const [isMenuDrawerOpen, setIsMenuDrawerOpen] = useState(false);
  const [isQrModalOpen, setIsQrModalOpen] = useState(false);
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);

  // Toast
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const toastTimeoutRef = useRef<NodeJS.Timeout | null>(null);

  const showToast = useCallback((msg: string) => {
    if (toastTimeoutRef.current) clearTimeout(toastTimeoutRef.current);
    setToastMessage(msg);
    toastTimeoutRef.current = setTimeout(() => {
      setToastMessage(null);
    }, 3200);
  }, []);

  // Sync favorites to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_LIKED, JSON.stringify(Array.from(likedTrackIds)));
    } catch {
      // LocalStorage quota or privacy mode
    }
  }, [likedTrackIds]);

  // Sync playlists to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY_PLAYLISTS, JSON.stringify(playlists));
    } catch {
      // Ignore
    }
  }, [playlists]);

  // Load cached tracks status from IndexedDB
  const refreshCachedTracks = useCallback(async () => {
    try {
      const cached = await cacheService.getAllCachedTracks();
      const ids = new Set(cached.map((c) => c.id));
      setCachedTrackIds(ids);
    } catch (e) {
      console.warn('Failed to load cached tracks', e);
    }
  }, []);

  useEffect(() => {
    refreshCachedTracks();
  }, [refreshCachedTracks]);

  // Initialize Web Audio Engine once audio element is mounted
  useEffect(() => {
    if (audioRef.current) {
      audioEngine.initialize(audioRef.current);
    }
  }, []);

  // Pre-load audio source for initial track so element always has a valid source
  useEffect(() => {
    if (audioRef.current && currentTrack) {
      cacheService
        .getPlaybackUrl(currentTrack)
        .then((url) => {
          if (audioRef.current && (!audioRef.current.src || audioRef.current.src === '' || audioRef.current.src === window.location.href)) {
            audioRef.current.src = url;
          }
        })
        .catch(console.warn);
    }
  }, [currentTrack]);

  // Update volume
  const setVolume = useCallback((val: number) => {
    const clamped = Math.max(0, Math.min(1, val));
    setVolumeState(clamped);
    if (audioRef.current) {
      audioRef.current.volume = isMuted ? 0 : clamped;
    }
    audioEngine.setVolume(isMuted ? 0 : clamped);
  }, [isMuted]);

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

  // Play track implementation with resilient error fallback
  const playTrack = useCallback(async (track: Track, newQueue?: Track[]) => {
    if (!audioRef.current) return;

    try {
      await audioEngine.ensureAudioContext();

      if (newQueue) {
        setQueue(newQueue);
        const idx = newQueue.findIndex((t) => t.id === track.id);
        setQueueIndex(idx >= 0 ? idx : 0);
      } else {
        const idx = queue.findIndex((t) => t.id === track.id);
        if (idx >= 0) {
          setQueueIndex(idx);
        } else {
          setQueue((prev) => [track, ...prev]);
          setQueueIndex(0);
        }
      }

      setCurrentTrack(track);

      // Check if track is cached offline or resolve full-length 320 kbps stream
      const playbackUrl = await cacheService.getPlaybackUrl(track);
      audioRef.current.src = playbackUrl;
      audioRef.current.currentTime = 0;

      try {
        await audioRef.current.play();
        setIsPlaying(true);
      } catch (playErr) {
        console.warn('Initial play stream error, activating studio audio fallback:', playErr);
        const fallbackStudioUrl = await studioAudioSynthesizer.getStudioUrlForTrack(track);
        audioRef.current.src = fallbackStudioUrl;
        audioRef.current.currentTime = 0;
        await audioRef.current.play();
        setIsPlaying(true);
      }
    } catch (err) {
      console.error('Audio playback error:', err);
      try {
        const fallbackStudioUrl = await studioAudioSynthesizer.getStudioUrlForTrack(track);
        if (audioRef.current) {
          audioRef.current.src = fallbackStudioUrl;
          await audioRef.current.play();
          setIsPlaying(true);
        }
      } catch (lastErr) {
        console.error('Final fallback error:', lastErr);
        showToast('Playback error. Tap play to start.');
        setIsPlaying(false);
      }
    }
  }, [queue, showToast]);

  // Toggle play/pause with resilient fallback
  const togglePlayPause = useCallback(async () => {
    if (!audioRef.current || !currentTrack) return;

    await audioEngine.ensureAudioContext();

    if (isPlaying) {
      audioRef.current.pause();
      setIsPlaying(false);
    } else {
      try {
        if (!audioRef.current.src || audioRef.current.src === '' || audioRef.current.src === window.location.href) {
          const playbackUrl = await cacheService.getPlaybackUrl(currentTrack);
          audioRef.current.src = playbackUrl;
        }
        await audioRef.current.play();
        setIsPlaying(true);
      } catch (e) {
        console.warn('Playback error, trying studio fallback:', e);
        try {
          const fallbackStudioUrl = await studioAudioSynthesizer.getStudioUrlForTrack(currentTrack);
          audioRef.current.src = fallbackStudioUrl;
          await audioRef.current.play();
          setIsPlaying(true);
        } catch (retryErr) {
          console.error('Retry error:', retryErr);
          showToast('Tap play to start audio stream');
          setIsPlaying(false);
        }
      }
    }
  }, [currentTrack, isPlaying, showToast]);

  // Seek
  const seekTo = useCallback((seconds: number) => {
    if (audioRef.current && Number.isFinite(seconds)) {
      audioRef.current.currentTime = seconds;
      setCurrentTime(seconds);
    }
  }, []);

  // Next Track
  const nextTrack = useCallback(() => {
    if (queue.length === 0) return;
    let nextIdx = queueIndex + 1;
    if (isShuffled) {
      nextIdx = Math.floor(Math.random() * queue.length);
    } else if (nextIdx >= queue.length) {
      nextIdx = 0;
    }
    setQueueIndex(nextIdx);
    playTrack(queue[nextIdx]);
  }, [queue, queueIndex, isShuffled, playTrack]);

  // Previous Track
  const prevTrack = useCallback(() => {
    if (currentTime > 3) {
      seekTo(0);
      return;
    }
    if (queue.length === 0) return;
    let prevIdx = queueIndex - 1;
    if (prevIdx < 0) {
      prevIdx = queue.length - 1;
    }
    setQueueIndex(prevIdx);
    playTrack(queue[prevIdx]);
  }, [currentTime, queue, queueIndex, playTrack, seekTo]);

  // Shuffle toggle
  const toggleShuffle = useCallback(() => {
    setIsShuffled((prev) => !prev);
    showToast(!isShuffled ? 'Shuffle turned on' : 'Shuffle turned off');
  }, [isShuffled, showToast]);

  // Repeat cycle: off -> all -> one
  const cycleRepeatMode = useCallback(() => {
    setRepeatMode((prev) => {
      const next = prev === 'off' ? 'all' : prev === 'all' ? 'one' : 'off';
      showToast(next === 'all' ? 'Repeating queue' : next === 'one' ? 'Repeating current track' : 'Repeat off');
      return next;
    });
  }, [showToast]);

  // Add to queue
  const addToQueue = useCallback((track: Track) => {
    setQueue((prev) => [...prev, track]);
    showToast(`Added "${track.title}" to queue`);
  }, [showToast]);

  // Toggle favorite
  const toggleFavorite = useCallback((track: Track) => {
    setLikedTrackIds((prev) => {
      const next = new Set(prev);
      if (next.has(track.id)) {
        next.delete(track.id);
        showToast('Removed from Liked Songs');
      } else {
        next.add(track.id);
        showToast('Added to Liked Songs');
      }
      return next;
    });
  }, [showToast]);

  // Cache track for offline
  const cacheTrackOffline = useCallback(async (track: Track) => {
    if (cachedTrackIds.has(track.id)) {
      try {
        await cacheService.removeCachedTrack(track.id);
        setCachedTrackIds((prev) => {
          const next = new Set(prev);
          next.delete(track.id);
          return next;
        });
        showToast(`Removed "${track.title}" from offline storage`);
      } catch {
        showToast('Failed to remove cached track');
      }
      return;
    }

    try {
      setCachingTrackId(track.id);
      setCachingProgress(5);
      showToast(`Downloading "${track.title}" for offline playback...`);

      await cacheService.cacheTrack(track, (pct) => {
        setCachingProgress(pct);
      });

      setCachedTrackIds((prev) => new Set(prev).add(track.id));
      showToast('Downloaded for offline playback');
    } catch (e) {
      console.error(e);
      showToast('Failed to cache track offline. Check network.');
    } finally {
      setCachingTrackId(null);
      setCachingProgress(0);
    }
  }, [cachedTrackIds, showToast]);

  // Playlists
  const createPlaylist = useCallback((name: string, description = ''): Playlist => {
    const newPl: Playlist = {
      id: `pl_${Date.now()}`,
      name: name.trim() || 'My Playlist',
      description,
      coverImage: 'https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?q=80&w=600&auto=format&fit=crop',
      trackIds: [],
      createdAt: Date.now(),
    };
    setPlaylists((prev) => [newPl, ...prev]);
    showToast(`Created playlist "${newPl.name}"`);
    return newPl;
  }, [showToast]);

  const addTrackToPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id === playlistId && !pl.trackIds.includes(trackId)) {
          return { ...pl, trackIds: [...pl.trackIds, trackId] };
        }
        return pl;
      })
    );
    showToast('Track added to playlist');
  }, [showToast]);

  const removeTrackFromPlaylist = useCallback((playlistId: string, trackId: string) => {
    setPlaylists((prev) =>
      prev.map((pl) => {
        if (pl.id === playlistId) {
          return { ...pl, trackIds: pl.trackIds.filter((id) => id !== trackId) };
        }
        return pl;
      })
    );
    showToast('Removed from playlist');
  }, [showToast]);

  // Studio EQ & Mastering setters
  const updateEq = useCallback((nextEq: EqSettings) => {
    audioEngine.updateEq(nextEq);
    setEqSettingsState({ ...audioEngine.eqSettings });
  }, []);

  const applyEqPreset = useCallback((presetName: string) => {
    audioEngine.applyEqPreset(presetName);
    setEqSettingsState({ ...audioEngine.eqSettings });
    showToast(`EQ Preset: ${presetName}`);
  }, [showToast]);

  const updateMasterSettings = useCallback((settings: Partial<AudioMasterSettings>) => {
    audioEngine.updateMasterSettings(settings);
    setMasterSettingsState({ ...audioEngine.masterSettings });
  }, []);

  const setAudioQuality = useCallback((quality: AudioQualityTier) => {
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
  }, [showToast]);

  // Audio element listeners
  useEffect(() => {
    const el = audioRef.current;
    if (!el) return;

    const onTimeUpdate = () => {
      setCurrentTime(el.currentTime);
      if (Number.isFinite(el.duration) && el.duration > 0) {
        setDuration(el.duration);
      }
    };

    const onPlay = () => setIsPlaying(true);
    const onPause = () => setIsPlaying(false);

    const onEnded = () => {
      if (repeatMode === 'one') {
        el.currentTime = 0;
        el.play().catch(console.error);
      } else {
        nextTrack();
      }
    };

    const onError = async (e: Event) => {
      console.warn('Audio element error event, recovering with studio audio:', e);
      if (currentTrack && (!el.src || !el.src.startsWith('blob:'))) {
        try {
          const fallback = await studioAudioSynthesizer.getStudioUrlForTrack(currentTrack);
          el.src = fallback;
          await el.play();
          setIsPlaying(true);
          return;
        } catch (recoverErr) {
          console.warn('Failed to recover in onError:', recoverErr);
        }
      }
      setIsPlaying(false);
    };

    el.addEventListener('timeupdate', onTimeUpdate);
    el.addEventListener('play', onPlay);
    el.addEventListener('pause', onPause);
    el.addEventListener('ended', onEnded);
    el.addEventListener('error', onError);

    return () => {
      el.removeEventListener('timeupdate', onTimeUpdate);
      el.removeEventListener('play', onPlay);
      el.removeEventListener('pause', onPause);
      el.removeEventListener('ended', onEnded);
      el.removeEventListener('error', onError);
    };
  }, [nextTrack, repeatMode, currentTrack]);

  return (
    <PlayerContext.Provider
      value={{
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

        playTrack,
        togglePlayPause,
        seekTo,
        nextTrack,
        prevTrack,
        setVolume,
        toggleMute,
        toggleShuffle,
        cycleRepeatMode,
        addToQueue,

        likedTrackIds,
        toggleFavorite,
        cachedTrackIds,
        cachingTrackId,
        cachingProgress,
        cacheTrackOffline,
        refreshCachedTracks,

        playlists,
        createPlaylist,
        addTrackToPlaylist,
        removeTrackFromPlaylist,

        eqSettings,
        updateEq,
        applyEqPreset,
        masterSettings,
        updateMasterSettings,
        audioQuality,
        setAudioQuality,

        activeTab,
        setActiveTab,
        isFullScreenPlayerOpen,
        setIsFullScreenPlayerOpen,
        isMenuDrawerOpen,
        setIsMenuDrawerOpen,
        isQrModalOpen,
        setIsQrModalOpen,
        isSettingsModalOpen,
        setIsSettingsModalOpen,

        toastMessage,
        showToast,
      }}
    >
      {/* Hidden audio element bound to Web Audio mastering chain */}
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
