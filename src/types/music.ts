export type NormalizationLevel = 'quiet' | 'normal' | 'loud';
export type AudioQualityTier = 'auto' | '160k' | '320k' | 'lossless';
export type ThemeMode = 'dark' | 'light';

export type AppView =
  | 'home'
  | 'search'
  | 'library'
  | 'settings'
  | 'downloads'
  | 'play-together'
  | 'history'
  | 'generator'
  | 'mood-mixer';

export interface Track {
  id: string;
  title: string;
  artist: string;
  album: string;
  artwork: string;
  duration: number; // in seconds
  streamUrl: string;
  genre?: string;
  year?: number;
  bitrate?: string;
  language?: 'hindi' | 'english' | string;
  isLiked?: boolean;
  isCached?: boolean;
  cachedAt?: number;
  isExternal?: boolean;
  isAutoplay?: boolean;
  lyrics?: string[];
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  coverImage: string;
  trackIds: string[];
  tracks?: Track[];
  isPublic?: boolean;
  containsExternalSources?: boolean;
  createdAt: number;
}

export interface EqSettings {
  band60: number; // 60 Hz Sub-bass / Low Shelf (dB, -12 to +12)
  band230: number; // 230 Hz Warmth / Low-Mid (dB, -12 to +12)
  band910: number; // 910 Hz Vocal Core / Mid (dB, -12 to +12)
  band3600: number; // 3.6 kHz Presence / Clarity (dB, -12 to +12)
  band8000: number; // 8 kHz Brilliance (dB, -12 to +12)
  band14000: number; // 14 kHz Air / Sparkle High Shelf (dB, -12 to +12)
  presetName: string;
}

export interface AudioMasterSettings {
  normalizeVolume: boolean;
  normalizationLevel: NormalizationLevel;
  limiterEnabled: boolean;
  tubeSaturation: boolean;
  subBassExciter: number; // 0 to 100
  trebleExciter: number; // 0 to 100
}

export interface AudioPreferences {
  audioQuality: AudioQualityTier;
  defaultEqPreset: string;
  crossfade: number; // 0 to 10 seconds
  volumeNormalizer: boolean;
  autoCacheFavorites: boolean;
  primaryApiEndpoint: string;
  customApiEndpoint?: string;
}

export interface CachedSongRecord {
  id: string;
  audioData: ArrayBuffer;
  song: Track;
  savedAt: number;
  isPermanent: 0 | 1; // 1 = permanent Download / Liked, 0 = 2-track transient pre-cache buffer
  sizeBytes: number;
}

export type SpeakerRole = 'left' | 'right' | 'center' | 'sub';
