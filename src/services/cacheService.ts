import { CachedTrackRecord, Track } from '../types/music';
import { isFullLengthStreamUrl, musicApiService } from './musicApiService';
import { studioAudioSynthesizer } from './studioAudioSynthesizer';

const DB_NAME = 'harmonix_offline_db';
const DB_VERSION = 1;
const STORE_NAME = 'cached_tracks';

class CacheService {
  private dbPromise: Promise<IDBDatabase> | null = null;
  private objectUrls: Map<string, string> = new Map();

  private getDb(): Promise<IDBDatabase> {
    if (this.dbPromise) return this.dbPromise;

    this.dbPromise = new Promise((resolve, reject) => {
      const request = indexedDB.open(DB_NAME, DB_VERSION);

      request.onupgradeneeded = (event) => {
        const db = (event.target as IDBOpenDBRequest).result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          const store = db.createObjectStore(STORE_NAME, { keyPath: 'id' });
          store.createIndex('savedAt', 'savedAt', { unique: false });
        }
      };

      request.onsuccess = () => {
        resolve(request.result);
      };

      request.onerror = () => {
        reject(request.error);
      };
    });

    return this.dbPromise;
  }

  /**
   * Checks whether a track is stored in local cache
   */
  public async isCached(trackId: string): Promise<boolean> {
    try {
      const db = await this.getDb();
      return new Promise((resolve) => {
        const transaction = db.transaction([STORE_NAME], 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const req = store.getKey(trackId);
        req.onsuccess = () => resolve(!!req.result);
        req.onerror = () => resolve(false);
      });
    } catch {
      return false;
    }
  }

  /**
   * Caches track audio blob and metadata with progress callback
   */
  public async cacheTrack(
    track: Track,
    onProgress?: (percent: number) => void
  ): Promise<boolean> {
    try {
      onProgress?.(10);
      let targetUrl = isFullLengthStreamUrl(track.streamUrl) ? track.streamUrl : '';
      if (!targetUrl) {
        targetUrl = (await musicApiService.resolveStreamById(track.id)) || '';
      }
      if (!targetUrl) {
        targetUrl = await studioAudioSynthesizer.getStudioUrlForTrack(track);
      }

      const response = await fetch(targetUrl, {
        headers: { 'Accept': 'audio/*,*/*' },
      });

      if (!response.ok) {
        throw new Error(`Failed to fetch audio stream: ${response.statusText}`);
      }

      onProgress?.(35);
      const contentLength = response.headers.get('content-length');
      const contentType = response.headers.get('content-type') || 'audio/mp4';
      const totalBytes = contentLength ? parseInt(contentLength, 10) : 0;

      let blob: Blob;

      if (response.body && totalBytes > 0 && typeof ReadableStream !== 'undefined') {
        const reader = response.body.getReader();
        let receivedBytes = 0;
        const chunks: Uint8Array[] = [];

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            receivedBytes += value.length;
            const pct = Math.min(95, Math.floor(35 + (receivedBytes / totalBytes) * 60));
            onProgress?.(pct);
          }
        }
        blob = new Blob(chunks as BlobPart[], { type: contentType });
      } else {
        blob = await response.blob();
      }

      onProgress?.(95);

      const db = await this.getDb();
      const record: CachedTrackRecord = {
        id: track.id,
        blob,
        track: {
          ...track,
          isCached: true,
          cachedAt: Date.now(),
        },
        sizeBytes: blob.size,
        savedAt: Date.now(),
      };

      await new Promise<void>((resolve, reject) => {
        const transaction = db.transaction([STORE_NAME], 'readwrite');
        const store = transaction.objectStore(STORE_NAME);
        const req = store.put(record);
        req.onsuccess = () => resolve();
        req.onerror = () => reject(req.error);
      });

      onProgress?.(100);
      return true;
    } catch (err) {
      console.error('Error caching track:', err);
      throw err;
    }
  }

  /**
   * Returns a playback URL for a cached track (creating an object URL if needed)
   */
  public async getPlaybackUrl(track: Track): Promise<string> {
    try {
      if (this.objectUrls.has(track.id)) {
        return this.objectUrls.get(track.id)!;
      }

      const db = await this.getDb();
      const record = await new Promise<CachedTrackRecord | null>((resolve) => {
        const transaction = db.transaction([STORE_NAME], 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const req = store.get(track.id);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => resolve(null);
      });

      if (record?.blob) {
        const url = URL.createObjectURL(record.blob);
        this.objectUrls.set(track.id, url);
        return url;
      }
    } catch (err) {
      console.warn('Could not read cached track, using remote stream', err);
    }

    if (isFullLengthStreamUrl(track.streamUrl)) {
      return track.streamUrl;
    }

    const resolvedUrl = await musicApiService.resolveStreamById(track.id);
    if (resolvedUrl && isFullLengthStreamUrl(resolvedUrl)) {
      return resolvedUrl;
    }

    return await studioAudioSynthesizer.getStudioUrlForTrack(track);
  }

  /**
   * Gets all tracks currently cached offline
   */
  public async getAllCachedTracks(): Promise<Track[]> {
    try {
      const db = await this.getDb();
      return new Promise((resolve) => {
        const transaction = db.transaction([STORE_NAME], 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const records: CachedTrackRecord[] = req.result || [];
          const tracks = records.map((r) => ({
            ...r.track,
            isCached: true,
            cachedAt: r.savedAt,
          }));
          resolve(tracks);
        };
        req.onerror = () => resolve([]);
      });
    } catch {
      return [];
    }
  }

  /**
   * Removes a single track from offline cache
   */
  public async removeCachedTrack(trackId: string): Promise<void> {
    const existingUrl = this.objectUrls.get(trackId);
    if (existingUrl) {
      URL.revokeObjectURL(existingUrl);
      this.objectUrls.delete(trackId);
    }

    const db = await this.getDb();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const req = store.delete(trackId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  /**
   * Clears the entire offline storage
   */
  public async clearAllCache(): Promise<void> {
    for (const url of this.objectUrls.values()) {
      URL.revokeObjectURL(url);
    }
    this.objectUrls.clear();

    const db = await this.getDb();
    return new Promise((resolve, reject) => {
      const transaction = db.transaction([STORE_NAME], 'readwrite');
      const store = transaction.objectStore(STORE_NAME);
      const req = store.clear();
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  }

  /**
   * Calculates total offline cache storage used
   */
  public async getCacheUsage(): Promise<{ trackCount: number; totalBytes: number; totalMB: string }> {
    try {
      const db = await this.getDb();
      return new Promise((resolve) => {
        const transaction = db.transaction([STORE_NAME], 'readonly');
        const store = transaction.objectStore(STORE_NAME);
        const req = store.getAll();
        req.onsuccess = () => {
          const records: CachedTrackRecord[] = req.result || [];
          const totalBytes = records.reduce((acc, curr) => acc + (curr.sizeBytes || 0), 0);
          const totalMB = (totalBytes / (1024 * 1024)).toFixed(1);
          resolve({
            trackCount: records.length,
            totalBytes,
            totalMB,
          });
        };
        req.onerror = () => resolve({ trackCount: 0, totalBytes: 0, totalMB: '0.0' });
      });
    } catch {
      return { trackCount: 0, totalBytes: 0, totalMB: '0.0' };
    }
  }
}

export const cacheService = new CacheService();
