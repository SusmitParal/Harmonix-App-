export type NormalizationLevel = 'quiet' | 'normal' | 'loud';
export type AudioQualityTier = 'auto' | '160k' | '320k' | 'lossless';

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
  isLiked?: boolean;
  isCached?: boolean;
  cachedAt?: number;
  lyrics?: string[];
}

export interface Playlist {
  id: string;
  name: string;
  description: string;
  coverImage: string;
  trackIds: string[];
  createdAt: number;
}

export interface EqSettings {
  band60: number; // 60 Hz Sub-bass / Low Shelf (dB, -12 to +12)
  band230: number; // 230 Hz Warmth / Low-Mid (dB, -12 to +12)
  band910: number; // 910 Hz Vocal Core / Mid (dB, -12 to +12)
  band3600: number; // 3.6 kHz Presence / Clarity (dB, -12 to +12)
  band12000: number; // 12 kHz Air / Sparkle High Shelf (dB, -12 to +12)
  presetName: string;
}

export interface AudioMasterSettings {
  normalizeVolume: boolean;
  normalizationLevel: NormalizationLevel;
  limiterEnabled: boolean;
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

export interface CachedTrackRecord {
  id: string;
  blob: Blob;
  track: Track;
  sizeBytes: number;
  savedAt: number;
}
