import { Track } from '../types/music';
import { offlineCache } from './offlineCache';
import { audioEngine } from './audioEngine';

/**
 * Compatibility facade forwarding to Dexie-backed HarmonixDB (offlineCache.ts)
 */
class CacheService {
  public async isCached(trackId: string): Promise<boolean> {
    return offlineCache.isDownloaded(trackId);
  }

  public async cacheTrack(track: Track, onProgress?: (percent: number) => void): Promise<boolean> {
    return offlineCache.silentlyDownloadAndCache(track, true, onProgress);
  }

  public async getPlaybackUrl(track: Track): Promise<string> {
    return audioEngine.resolvePlayableUrl(track);
  }

  public async getAllCachedTracks(): Promise<Track[]> {
    return offlineCache.getAllDownloadedSongs();
  }

  public async removeCachedTrack(trackId: string): Promise<void> {
    return offlineCache.deleteCachedSong(trackId);
  }

  public async clearAllCache(): Promise<void> {
    return offlineCache.clearCache();
  }

  public async getCacheUsage(): Promise<{ trackCount: number; totalBytes: number; totalMB: string }> {
    return offlineCache.getCacheUsage();
  }
}

export const cacheService = new CacheService();
