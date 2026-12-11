import Dexie, { type Table } from 'dexie';
import { CachedSongRecord, Track } from '../types/music';
import { isFullLengthStreamUrl, musicApiService } from './musicApiService';

class HarmonixDB extends Dexie {
  cachedSongs!: Table<CachedSongRecord, string>;

  constructor() {
    super('HarmonixDB');
    this.version(1).stores({
      cachedSongs: 'id, savedAt, isPermanent',
    });
  }
}

export const harmonixDb = new HarmonixDB();

const objectUrlCache = new Map<string, string>();
const TRANSIENT_MAX_COUNT = 2;

/**
 * Inspects binary header magic bytes to determine accurate audio MIME type.
 */
export function detectAudioMimeType(buffer: ArrayBuffer): string {
  if (!buffer || buffer.byteLength < 12) return 'audio/mpeg';
  const bytes = new Uint8Array(buffer, 0, 12);
  const ascii4to8 = String.fromCharCode(bytes[4], bytes[5], bytes[6], bytes[7]);
  const ascii0to4 = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);

  if (ascii4to8 === 'ftyp') return 'audio/mp4';
  if (ascii0to4 === 'OggS') return 'audio/ogg';
  if (ascii0to4 === 'fLaC') return 'audio/flac';
  if (ascii0to4 === 'RIFF') return 'audio/wav';
  return 'audio/mpeg';
}

function getProxiedOrDirectUrls(url: string): string[] {
  const candidates: string[] = [];
  if (!url) return candidates;
  if (url.startsWith('blob:') || url.startsWith('/api/')) {
    candidates.push(url);
    return candidates;
  }
  candidates.push(url);
  if (url.startsWith('http://') || url.startsWith('https://')) {
    candidates.push(`/api/proxy-stream?url=${encodeURIComponent(url)}`);
  }
  return candidates;
}

class OfflineCacheService {
  /**
   * Checks whether a track is stored permanently in IndexedDB.
   */
  public async isDownloaded(songId: string): Promise<boolean> {
    try {
      const rec = await harmonixDb.cachedSongs.get(songId);
      return Boolean(rec && rec.isPermanent === 1);
    } catch {
      return false;
    }
  }

  /**
   * Fetches full audio ArrayBuffer via direct stream or /api/proxy-stream and saves in IndexedDB.
   */
  public async silentlyDownloadAndCache(
    song: Track,
    isPermanent = true,
    onProgress?: (percent: number) => void
  ): Promise<boolean> {
    try {
      onProgress?.(10);

      let targetUrl = isFullLengthStreamUrl(song.streamUrl) ? song.streamUrl : '';
      if (!targetUrl) {
        targetUrl = (await musicApiService.resolveStreamById(song.id)) || '';
      }
      if (!targetUrl) {
        try {
          const ytRes = await fetch(
            `/api/yt-stream?title=${encodeURIComponent(song.title)}&artist=${encodeURIComponent(song.artist)}`
          );
          if (ytRes.ok) {
            const data = await ytRes.json();
            if (data?.streamUrl) targetUrl = data.streamUrl;
          }
        } catch {
          // ignore
        }
      }
      if (!targetUrl) {
        return false;
      }

      const urlsToTry = getProxiedOrDirectUrls(targetUrl);
      let buffer: ArrayBuffer | null = null;

      for (const candidate of urlsToTry) {
        try {
          const res = await fetch(candidate, { headers: { Accept: 'audio/*,*/*' } });
          if (!res.ok) continue;

          const total = parseInt(res.headers.get('content-length') || '0', 10);
          if (res.body && total > 0 && typeof ReadableStream !== 'undefined') {
            const reader = res.body.getReader();
            const chunks: Uint8Array[] = [];
            let received = 0;
            while (true) {
              const { done, value } = await reader.read();
              if (done) break;
              if (value) {
                chunks.push(value);
                received += value.length;
                onProgress?.(Math.min(95, Math.floor(25 + (received / total) * 70)));
              }
            }
            const combined = new Uint8Array(received);
            let offset = 0;
            for (const c of chunks) {
              combined.set(c, offset);
              offset += c.length;
            }
            buffer = combined.buffer;
          } else {
            buffer = await res.arrayBuffer();
          }
          if (buffer && buffer.byteLength > 16384) break;
          buffer = null;
        } catch {
          // try next candidate (e.g. /api/proxy-stream)
        }
      }

      if (!buffer || buffer.byteLength <= 16384) {
        return false;
      }

      onProgress?.(96);

      const permFlag: 0 | 1 = isPermanent ? 1 : 0;
      const existing = await harmonixDb.cachedSongs.get(song.id);
      // Never downgrade a permanent download to transient
      const finalPerm: 0 | 1 = existing?.isPermanent === 1 ? 1 : permFlag;

      const record: CachedSongRecord = {
        id: song.id,
        audioData: buffer,
        song: {
          ...song,
          isCached: finalPerm === 1,
          cachedAt: Date.now(),
        },
        savedAt: Date.now(),
        isPermanent: finalPerm,
        sizeBytes: buffer.byteLength,
      };

      await harmonixDb.cachedSongs.put(record);

      if (finalPerm === 0) {
        await this.trimTransientBuffer();
      }

      onProgress?.(100);
      return true;
    } catch (err) {
      console.warn('silentlyDownloadAndCache failed:', err);
      return false;
    }
  }

  /**
   * 2-Track Transient Resilience Buffer: keeps only the 2 most recent transient (isPermanent === 0) tracks.
   */
  public async trimTransientBuffer(): Promise<void> {
    try {
      const transients = await harmonixDb.cachedSongs
        .where('isPermanent')
        .equals(0)
        .sortBy('savedAt');

      if (transients.length > TRANSIENT_MAX_COUNT) {
        const toDelete = transients.slice(0, transients.length - TRANSIENT_MAX_COUNT);
        for (const item of toDelete) {
          const url = objectUrlCache.get(item.id);
          if (url) {
            URL.revokeObjectURL(url);
            objectUrlCache.delete(item.id);
          }
          await harmonixDb.cachedSongs.delete(item.id);
        }
      }
    } catch {
      // ignore
    }
  }

  public async getCachedSong(songId: string): Promise<CachedSongRecord | undefined> {
    try {
      return await harmonixDb.cachedSongs.get(songId);
    } catch {
      return undefined;
    }
  }

  public async getCachedBlobUrl(songId: string): Promise<string | null> {
    const existing = objectUrlCache.get(songId);
    if (existing) return existing;

    const record = await this.getCachedSong(songId);
    if (!record?.audioData) return null;

    const mime = detectAudioMimeType(record.audioData);
    // Evict any legacy synthesized WAV fallback from transient preload cache so real 320 kbps AAC plays
    if (record.isPermanent === 0 && mime === 'audio/wav') {
      harmonixDb.cachedSongs.delete(songId).catch(() => {});
      return null;
    }

    const blob = new Blob([record.audioData], { type: mime });
    const url = URL.createObjectURL(blob);
    objectUrlCache.set(songId, url);
    return url;
  }

  /**
   * Strictly returns permanent downloaded / liked songs (isPermanent === 1).
   */
  public async getAllDownloadedSongs(): Promise<Track[]> {
    try {
      const records = await harmonixDb.cachedSongs
        .where('isPermanent')
        .equals(1)
        .reverse()
        .sortBy('savedAt');

      return records.map((r) => ({
        ...r.song,
        isCached: true,
        cachedAt: r.savedAt,
      }));
    } catch {
      return [];
    }
  }

  public async deleteCachedSong(songId: string): Promise<void> {
    const url = objectUrlCache.get(songId);
    if (url) {
      URL.revokeObjectURL(url);
      objectUrlCache.delete(songId);
    }
    await harmonixDb.cachedSongs.delete(songId);
  }

  public async clearCache(): Promise<void> {
    for (const url of objectUrlCache.values()) {
      URL.revokeObjectURL(url);
    }
    objectUrlCache.clear();
    await harmonixDb.cachedSongs.clear();
  }

  public async getCacheUsage(): Promise<{ trackCount: number; totalBytes: number; totalMB: string }> {
    try {
      const records = await harmonixDb.cachedSongs.where('isPermanent').equals(1).toArray();
      const totalBytes = records.reduce((acc, r) => acc + (r.sizeBytes || r.audioData?.byteLength || 0), 0);
      return {
        trackCount: records.length,
        totalBytes,
        totalMB: (totalBytes / (1024 * 1024)).toFixed(1),
      };
    } catch {
      return { trackCount: 0, totalBytes: 0, totalMB: '0.0' };
    }
  }
}

export const offlineCache = new OfflineCacheService();
export const silentlyDownloadAndCache = (
  song: Track,
  isPermanent = true,
  onProgress?: (percent: number) => void
) => offlineCache.silentlyDownloadAndCache(song, isPermanent, onProgress);
export const getAllDownloadedSongs = () => offlineCache.getAllDownloadedSongs();
export const getCachedSong = (songId: string) => offlineCache.getCachedSong(songId);
export const clearCache = () => offlineCache.clearCache();
