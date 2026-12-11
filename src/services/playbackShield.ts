import { Track } from '../types/music';
import { isFullLengthStreamUrl, musicApiService } from './musicApiService';
import { detectAudioMimeType } from './offlineCache';

const STORAGE_KEY_SHIELD_ENABLED = 'harmonix_playback_shield_enabled';
const STORAGE_KEY_WIFI_BYPASS_MS = 'harmonix_wifi_latency_bypass_ms';
const MAX_RAM_BLOBS = 4;

export type WifiLatencyBypassMode = 'auto' | number;

export interface PlaybackShieldSnapshot {
  shieldEnabled: boolean;
  wifiLatencyBypass: WifiLatencyBypassMode;
  effectiveBypassMs: number;
  wifiLatencyMs: number;
  jitterMs: number;
  ramLockedTrackIds: string[];
  warmingTrackId: string | null;
  warmingProgress: number;
  wakeLockActive: boolean;
  wakeLockSupported: boolean;
  storagePersisted: boolean;
  notificationsPermission: NotificationPermission | 'unsupported';
}

interface RamBlobEntry {
  trackId: string;
  url: string;
  sizeBytes: number;
  createdAt: number;
  lastUsedAt: number;
}

class PlaybackShieldService {
  private shieldEnabled: boolean = this.loadShieldEnabled();
  private wifiLatencyBypass: WifiLatencyBypassMode = this.loadWifiBypass();
  private wifiLatencyMs = 0;
  private jitterMs = 0;
  private pingSamples: number[] = [];
  private pingInterval: ReturnType<typeof setInterval> | null = null;
  private warmingTrackId: string | null = null;
  private warmingProgress = 0;
  private activeTrackId: string | null = null;

  private ramBlobs = new Map<string, RamBlobEntry>();
  private inflightWarming = new Map<string, Promise<string | null>>();

  private wakeLockSentinel: WakeLockSentinel | null = null;
  private wakeLockDesired = false;
  private storagePersisted = false;
  private notificationsPermission: NotificationPermission | 'unsupported' =
    typeof Notification !== 'undefined' ? Notification.permission : 'unsupported';

  private listeners = new Set<(snap: PlaybackShieldSnapshot) => void>();

  constructor() {
    this.refreshEnvironmentPermissions().catch(() => {});
  }

  private loadShieldEnabled(): boolean {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_SHIELD_ENABLED);
      if (saved === 'false') return false;
    } catch {
      // ignore
    }
    return true;
  }

  private loadWifiBypass(): WifiLatencyBypassMode {
    try {
      const saved = localStorage.getItem(STORAGE_KEY_WIFI_BYPASS_MS);
      if (!saved || saved === 'auto') return 'auto';
      const parsed = Number(saved);
      if (Number.isFinite(parsed) && parsed >= 0 && parsed <= 3000) {
        return Math.round(parsed);
      }
    } catch {
      // ignore
    }
    return 'auto';
  }

  public isEnabled(): boolean {
    return this.shieldEnabled;
  }

  public setEnabled(enabled: boolean): void {
    this.shieldEnabled = enabled;
    try {
      localStorage.setItem(STORAGE_KEY_SHIELD_ENABLED, String(enabled));
    } catch {
      // ignore
    }
    if (!enabled) {
      this.releaseWakeLock();
    }
    this.emit();
  }

  public getWifiLatencyBypass(): WifiLatencyBypassMode {
    return this.wifiLatencyBypass;
  }

  public setWifiLatencyBypass(mode: WifiLatencyBypassMode): void {
    const normalized: WifiLatencyBypassMode =
      mode === 'auto' ? 'auto' : Math.max(0, Math.min(3000, Math.round(mode)));
    this.wifiLatencyBypass = normalized;
    try {
      localStorage.setItem(STORAGE_KEY_WIFI_BYPASS_MS, String(normalized));
    } catch {
      // ignore
    }
    this.emit();
  }

  public getEffectiveBypassMs(): number {
    if (!this.shieldEnabled) return 0;
    if (typeof this.wifiLatencyBypass === 'number') {
      return this.wifiLatencyBypass;
    }
    const base = Math.round(this.wifiLatencyMs * 2 + this.jitterMs * 3 + 600);
    return Math.max(800, Math.min(4500, base));
  }

  public getBypassLeadSeconds(): number {
    return this.getEffectiveBypassMs() / 1000;
  }

  public setActiveTrackId(trackId: string | null): void {
    this.activeTrackId = trackId;
  }

  public getSnapshot(): PlaybackShieldSnapshot {
    return {
      shieldEnabled: this.shieldEnabled,
      wifiLatencyBypass: this.wifiLatencyBypass,
      effectiveBypassMs: this.getEffectiveBypassMs(),
      wifiLatencyMs: this.wifiLatencyMs,
      jitterMs: this.jitterMs,
      ramLockedTrackIds: Array.from(this.ramBlobs.keys()),
      warmingTrackId: this.warmingTrackId,
      warmingProgress: this.warmingProgress,
      wakeLockActive: Boolean(this.wakeLockSentinel && !this.wakeLockSentinel.released),
      wakeLockSupported: typeof navigator !== 'undefined' && 'wakeLock' in navigator,
      storagePersisted: this.storagePersisted,
      notificationsPermission:
        typeof Notification !== 'undefined' ? Notification.permission : this.notificationsPermission,
    };
  }

  public subscribe(listener: (snap: PlaybackShieldSnapshot) => void): () => void {
    this.listeners.add(listener);
    listener(this.getSnapshot());
    return () => {
      this.listeners.delete(listener);
    };
  }

  private emit(): void {
    const snap = this.getSnapshot();
    this.listeners.forEach((cb) => cb(snap));
  }

  /**
   * Measures real Wi-Fi / LAN / cellular RTT and jitter via /api/ping.
   */
  public async measureWifiLatency(): Promise<{ latencyMs: number; jitterMs: number }> {
    const start = performance.now();
    try {
      const res = await fetch(`/api/ping?t=${Date.now()}`, {
        cache: 'no-store',
        headers: { 'Cache-Control': 'no-cache' },
      });
      if (res.ok) {
        await res.text();
        const rtt = Math.max(1, Math.round(performance.now() - start));
        this.pingSamples.push(rtt);
        if (this.pingSamples.length > 6) this.pingSamples.shift();

        const avg = this.pingSamples.reduce((a, b) => a + b, 0) / this.pingSamples.length;
        const variance =
          this.pingSamples.reduce((acc, val) => acc + Math.pow(val - avg, 2), 0) / this.pingSamples.length;
        this.wifiLatencyMs = Math.round(avg);
        this.jitterMs = Math.round(Math.sqrt(variance));
        this.emit();
      }
    } catch {
      // ignore transient network probe failure
    }
    return { latencyMs: this.wifiLatencyMs, jitterMs: this.jitterMs };
  }

  public startLatencyMonitor(): () => void {
    this.measureWifiLatency().catch(() => {});
    if (this.pingInterval) clearInterval(this.pingInterval);
    this.pingInterval = setInterval(() => {
      this.measureWifiLatency().catch(() => {});
    }, 15000);

    return () => {
      if (this.pingInterval) {
        clearInterval(this.pingInterval);
        this.pingInterval = null;
      }
    };
  }

  public getRamBlobUrl(trackId: string): string | null {
    const entry = this.ramBlobs.get(trackId);
    if (!entry) return null;
    entry.lastUsedAt = Date.now();
    return entry.url;
  }

  private trimRamBlobs(): void {
    if (this.ramBlobs.size <= MAX_RAM_BLOBS) return;
    const entries = Array.from(this.ramBlobs.values())
      .filter((e) => e.trackId !== this.activeTrackId)
      .sort((a, b) => a.lastUsedAt - b.lastUsedAt);

    while (this.ramBlobs.size > MAX_RAM_BLOBS && entries.length > 0) {
      const oldest = entries.shift();
      if (!oldest) break;
      try {
        URL.revokeObjectURL(oldest.url);
      } catch {
        // ignore
      }
      this.ramBlobs.delete(oldest.trackId);
    }
  }

  /**
   * Pre-fetches the complete audio track into RAM as a local Blob URL so Wi-Fi/cellular jitter,
   * OS multitasking, or background throttling cannot pause or corrupt the audio stream.
   */
  public async warmTrackToRam(track: Track | null | undefined): Promise<string | null> {
    if (!this.shieldEnabled || !track?.id) return null;

    const existing = this.getRamBlobUrl(track.id);
    if (existing) return existing;

    const inflight = this.inflightWarming.get(track.id);
    if (inflight) return inflight;

    const task = (async (): Promise<string | null> => {
      try {
        let targetUrl = isFullLengthStreamUrl(track.streamUrl) ? track.streamUrl : '';
        if (!targetUrl) {
          targetUrl = (await musicApiService.resolveStreamById(track.id)) || '';
        }
        if (!targetUrl) {
          try {
            const ytRes = await fetch(
              `/api/yt-stream?title=${encodeURIComponent(track.title)}&artist=${encodeURIComponent(track.artist)}`
            );
            if (ytRes.ok) {
              const data = await ytRes.json();
              if (data?.streamUrl) targetUrl = data.streamUrl;
            }
          } catch {
            // ignore
          }
        }
        if (!targetUrl) return null;
        if (targetUrl.startsWith('blob:')) return targetUrl;

        const candidates: string[] = [];
        if (targetUrl.startsWith('/api/')) {
          candidates.push(targetUrl);
        } else {
          // Prefer resilient server range-resume proxy first on jittery networks, plus direct CDN
          candidates.push(targetUrl);
          if (targetUrl.startsWith('http://') || targetUrl.startsWith('https://')) {
            candidates.push(`/api/proxy-stream?url=${encodeURIComponent(targetUrl)}`);
          }
        }

        this.warmingTrackId = track.id;
        this.warmingProgress = 5;
        this.emit();

        let buffer: ArrayBuffer | null = null;
        for (const candidate of candidates) {
          try {
            const res = await fetch(candidate, { headers: { Accept: 'audio/*,*/*' } });
            if (!res.ok) continue;

            const total = parseInt(res.headers.get('content-length') || '0', 10);
            if (res.body && total > 0) {
              const reader = res.body.getReader();
              const chunks: Uint8Array[] = [];
              let received = 0;
              while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                if (value) {
                  chunks.push(value);
                  received += value.length;
                  const pct = Math.min(98, Math.max(5, Math.round((received / total) * 100)));
                  if (Math.abs(pct - this.warmingProgress) >= 8) {
                    this.warmingProgress = pct;
                    this.emit();
                  }
                }
              }
              const merged = new Uint8Array(received);
              let offset = 0;
              for (const chunk of chunks) {
                merged.set(chunk, offset);
                offset += chunk.length;
              }
              buffer = merged.buffer;
            } else {
              buffer = await res.arrayBuffer();
            }

            if (buffer && buffer.byteLength > 24576) {
              const mime = detectAudioMimeType(buffer);
              if (mime !== 'audio/wav') {
                break;
              }
            }
            buffer = null;
          } catch {
            // Try next candidate
          }
        }

        if (!buffer || buffer.byteLength <= 24576) {
          return null;
        }

        const mime = detectAudioMimeType(buffer);
        const blob = new Blob([buffer], { type: mime });
        const blobUrl = URL.createObjectURL(blob);
        this.ramBlobs.set(track.id, {
          trackId: track.id,
          url: blobUrl,
          sizeBytes: buffer.byteLength,
          createdAt: Date.now(),
          lastUsedAt: Date.now(),
        });
        this.trimRamBlobs();
        this.warmingProgress = 100;
        this.emit();
        return blobUrl;
      } catch {
        return null;
      } finally {
        if (this.warmingTrackId === track.id) {
          this.warmingTrackId = null;
          this.warmingProgress = 0;
        }
        this.inflightWarming.delete(track.id);
        this.emit();
      }
    })();

    this.inflightWarming.set(track.id, task);
    return task;
  }

  /**
   * Acquires Screen Wake Lock while playing so the phone OS does not suspend background audio decoding.
   */
  public async acquireWakeLock(): Promise<void> {
    this.wakeLockDesired = true;
    if (!this.shieldEnabled || typeof navigator === 'undefined' || !('wakeLock' in navigator)) return;
    if (document.visibilityState !== 'visible') return;
    if (this.wakeLockSentinel && !this.wakeLockSentinel.released) return;

    try {
      const sentinel = await navigator.wakeLock.request('screen');
      this.wakeLockSentinel = sentinel;
      sentinel.addEventListener('release', () => {
        if (this.wakeLockSentinel === sentinel) {
          this.wakeLockSentinel = null;
          this.emit();
        }
      });
      this.emit();
    } catch {
      // OS denied or battery saver active
    }
  }

  public async releaseWakeLock(): Promise<void> {
    this.wakeLockDesired = false;
    if (this.wakeLockSentinel) {
      try {
        await this.wakeLockSentinel.release();
      } catch {
        // ignore
      }
      this.wakeLockSentinel = null;
      this.emit();
    }
  }

  public handleVisibilityForWakeLock(): void {
    if (this.wakeLockDesired && this.shieldEnabled && document.visibilityState === 'visible') {
      this.acquireWakeLock().catch(() => {});
    }
  }

  public async refreshEnvironmentPermissions(): Promise<void> {
    try {
      if (navigator.storage?.persisted) {
        this.storagePersisted = await navigator.storage.persisted();
      }
    } catch {
      // ignore
    }
    if (typeof Notification !== 'undefined') {
      this.notificationsPermission = Notification.permission;
    }
    this.emit();
  }

  /**
   * Requests browser persistent storage (prevents OS eviction of cached audio) and
   * notification permission (elevates media app priority during background multitasking).
   */
  public async requestPlaybackPermissions(): Promise<{
    storagePersisted: boolean;
    notifications: NotificationPermission | 'unsupported';
    wakeLockActive: boolean;
  }> {
    try {
      if (navigator.storage?.persist) {
        this.storagePersisted = await navigator.storage.persist();
      } else if (navigator.storage?.persisted) {
        this.storagePersisted = await navigator.storage.persisted();
      }
    } catch {
      // ignore
    }

    if (typeof Notification !== 'undefined' && Notification.permission === 'default') {
      try {
        this.notificationsPermission = await Notification.requestPermission();
      } catch {
        // ignore
      }
    } else if (typeof Notification !== 'undefined') {
      this.notificationsPermission = Notification.permission;
    }

    await this.acquireWakeLock();
    this.emit();

    return {
      storagePersisted: this.storagePersisted,
      notifications: this.notificationsPermission,
      wakeLockActive: Boolean(this.wakeLockSentinel && !this.wakeLockSentinel.released),
    };
  }
}

export const playbackShield = new PlaybackShieldService();
