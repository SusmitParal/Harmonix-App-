import { Track } from '../types/music';
import { adaptiveAudioEngine } from './adaptiveAudioEngine';
import { audioEngine } from './audioEngine';
import { offlineCache } from './offlineCache';

export type PeerBufferStatus = 'idle' | 'buffering' | 'ready' | 'error';

export interface PartyTrackMeta {
  id: string;
  title: string;
  artist: string;
  album: string;
  artwork: string;
  duration: number;
  streamUrl: string;
  bitrate?: string;
  language?: string;
}

export interface PartyPeerInfo {
  peerId: string;
  deviceName: string;
  role: 'host' | 'guest';
  latencyMs: number;
  bufferProgress: number;
  bufferStatus: PeerBufferStatus;
}

export interface PartyRoomState {
  code: string;
  hostPeerId: string;
  relayMode: boolean;
  track: PartyTrackMeta | null;
  playbackState: 'idle' | 'buffering' | 'playing' | 'paused';
  targetTimestamp: number;
  startPosition: number;
  startDelayMs: number;
  maxLatencyMs: number;
  allReady: boolean;
  peers: PartyPeerInfo[];
}

export interface PartySyncSnapshot {
  connected: boolean;
  inRoom: boolean;
  peerId: string | null;
  role: 'host' | 'guest' | null;
  room: PartyRoomState | null;
  localLatencyMs: number;
  clockOffsetMs: number;
  ntpCalibrated: boolean;
  localBufferProgress: number;
  localBufferStatus: PeerBufferStatus;
  relayTransferSource: 'idle' | 'http-blob' | 'webrtc-p2p';
  scheduledStartInMs: number;
  lastDriftMs: number;
  driftCorrectionMode: 'locked' | 'nudge-fast' | 'nudge-slow' | 'hard-seek';
  partyMonoBoostActive: boolean;
  error: string | null;
  statusMessage: string | null;
}

type SnapshotListener = (snapshot: PartySyncSnapshot) => void;
type ExternalPlaybackHooks = {
  onSyncedTrackChange?: (track: Track) => void;
  onSyncedPlayState?: (playing: boolean, track?: Track, timeSec?: number) => void;
  onToast?: (msg: string) => void;
};

const DEVICE_NAME_KEY = 'harmonix_party_device_name';

function getDefaultDeviceName(): string {
  try {
    const saved = localStorage.getItem(DEVICE_NAME_KEY);
    if (saved) return saved;
  } catch {
    // ignore
  }
  const ua = typeof navigator !== 'undefined' ? navigator.userAgent : '';
  if (/iPhone/i.test(ua)) return 'iPhone Speaker';
  if (/Android/i.test(ua)) return 'Android Phone';
  if (/iPad/i.test(ua)) return 'iPad Speaker';
  return `Harmonix-${Math.floor(10 + Math.random() * 89)}`;
}

class PartySyncEngine {
  private ws: WebSocket | null = null;
  private listeners = new Set<SnapshotListener>();
  private hooks: ExternalPlaybackHooks = {};

  private snapshot: PartySyncSnapshot = {
    connected: false,
    inRoom: false,
    peerId: null,
    role: null,
    room: null,
    localLatencyMs: 0,
    clockOffsetMs: 0,
    ntpCalibrated: false,
    localBufferProgress: 0,
    localBufferStatus: 'idle',
    relayTransferSource: 'idle',
    scheduledStartInMs: 0,
    lastDriftMs: 0,
    driftCorrectionMode: 'locked',
    partyMonoBoostActive: false,
    error: null,
    statusMessage: null,
  };

  // NTP rolling window
  private rttSamples: number[] = [];
  private offsetSamples: number[] = [];
  private ntpPingTimer: ReturnType<typeof setInterval> | null = null;

  // Buffer & RAM Blob management
  private activeBlobUrl: string | null = null;
  private activeTrackBuffer: ArrayBuffer | null = null;
  private activeTrackMime = 'audio/mp4';
  private activeBufferedTrackId: string | null = null;
  private fetchAbortController: AbortController | null = null;
  private lastProgressSentAt = 0;

  // Scheduled Start & 2s Micro-Drift Lock
  private startCountdownTimer: ReturnType<typeof setInterval> | null = null;
  private startExecuteTimer: ReturnType<typeof setTimeout> | null = null;
  private driftLockTimer: ReturnType<typeof setInterval> | null = null;
  private nudgeResetTimer: ReturnType<typeof setTimeout> | null = null;
  private activeTargetTimestamp = 0;
  private activeStartPosition = 0;

  // WebRTC Local Wi-Fi P2P Blob Relay
  private peerConnections = new Map<string, RTCPeerConnection>();
  private sentToPeersForTrack = new Set<string>();
  private guestFallbackTimer: ReturnType<typeof setTimeout> | null = null;
  private incomingRtcChunks: ArrayBuffer[] = [];
  private incomingRtcMeta: { trackId: string; mimeType: string; totalBytes: number; receivedBytes: number } | null = null;

  public subscribe(listener: SnapshotListener): () => void {
    this.listeners.add(listener);
    listener({ ...this.snapshot });
    return () => {
      this.listeners.delete(listener);
    };
  }

  public registerHooks(hooks: ExternalPlaybackHooks): void {
    this.hooks = hooks;
  }

  public getSnapshot(): PartySyncSnapshot {
    return { ...this.snapshot };
  }

  public getDeviceName(): string {
    return getDefaultDeviceName();
  }

  public setDeviceName(name: string): void {
    try {
      localStorage.setItem(DEVICE_NAME_KEY, name.trim().slice(0, 32));
    } catch {
      // ignore
    }
  }

  private emit(): void {
    const copy = { ...this.snapshot };
    this.listeners.forEach((cb) => cb(copy));
  }

  private updateSnapshot(partial: Partial<PartySyncSnapshot>): void {
    this.snapshot = { ...this.snapshot, ...partial };
    this.emit();
  }

  private async ensureConnected(): Promise<WebSocket> {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      return this.ws;
    }

    if (this.ws && this.ws.readyState === WebSocket.CONNECTING) {
      return new Promise((resolve, reject) => {
        const check = setInterval(() => {
          if (this.ws?.readyState === WebSocket.OPEN) {
            clearInterval(check);
            resolve(this.ws);
          } else if (!this.ws || this.ws.readyState >= WebSocket.CLOSING) {
            clearInterval(check);
            reject(new Error('WebSocket connection closed'));
          }
        }, 40);
      });
    }

    return new Promise((resolve, reject) => {
      const proto = window.location.protocol === 'https:' ? 'wss:' : 'ws:';
      const url = `${proto}//${window.location.host}/ws/party-sync`;
      const socket = new WebSocket(url);
      this.ws = socket;

      const timeout = setTimeout(() => {
        if (socket.readyState !== WebSocket.OPEN) {
          socket.close();
          reject(new Error('Timed out connecting to Party Sync server'));
        }
      }, 8000);

      socket.onopen = () => {
        clearTimeout(timeout);
        this.updateSnapshot({ connected: true, error: null });
        resolve(socket);
      };

      socket.onmessage = (evt) => {
        this.handleServerMessage(evt.data);
      };

      socket.onerror = () => {
        clearTimeout(timeout);
        this.updateSnapshot({ connected: false, error: 'Party Sync connection interrupted' });
      };

      socket.onclose = () => {
        this.cleanupSessionInternals(false);
        this.updateSnapshot({
          connected: false,
          inRoom: false,
          role: null,
          room: null,
          partyMonoBoostActive: false,
        });
      };
    });
  }

  private sendWs(payload: unknown): void {
    if (this.ws && this.ws.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify(payload));
    }
  }

  public async hostParty(initialTrack?: Track | null, relayMode = true): Promise<void> {
    this.updateSnapshot({ error: null, statusMessage: 'Creating 4-digit Party Sync room...' });
    const ws = await this.ensureConnected();
    const meta = initialTrack ? this.toTrackMeta(initialTrack) : null;
    ws.send(
      JSON.stringify({
        type: 'HOST_CREATE',
        deviceName: getDefaultDeviceName(),
        relayMode,
        track: meta,
      })
    );
  }

  public async joinParty(code: string): Promise<void> {
    const clean = code.replace(/\D/g, '').slice(0, 4);
    if (clean.length !== 4) {
      this.updateSnapshot({ error: 'Enter a valid 4-digit room code' });
      return;
    }
    this.updateSnapshot({ error: null, statusMessage: `Joining Party Room ${clean}...` });
    const ws = await this.ensureConnected();
    ws.send(
      JSON.stringify({
        type: 'JOIN_ROOM',
        code: clean,
        deviceName: getDefaultDeviceName(),
      })
    );
  }

  public leaveParty(endForAll = false): void {
    if (this.snapshot.inRoom) {
      this.sendWs({ type: 'LEAVE_ROOM', endParty: endForAll });
    }
    this.cleanupSessionInternals(true);
    this.updateSnapshot({
      inRoom: false,
      role: null,
      room: null,
      localBufferProgress: 0,
      localBufferStatus: 'idle',
      relayTransferSource: 'idle',
      scheduledStartInMs: 0,
      lastDriftMs: 0,
      driftCorrectionMode: 'locked',
      partyMonoBoostActive: false,
      statusMessage: null,
      error: null,
    });
  }

  public selectTrack(track: Track): void {
    if (this.snapshot.role !== 'host') return;
    this.sendWs({
      type: 'SELECT_TRACK',
      track: this.toTrackMeta(track),
    });
  }

  public setRelayMode(enabled: boolean): void {
    if (this.snapshot.role !== 'host') return;
    this.sendWs({
      type: 'SET_RELAY_MODE',
      relayMode: enabled,
    });
  }

  public startSyncedPlayback(startPosition?: number): void {
    if (this.snapshot.role !== 'host') return;
    audioEngine.ensureAudioContext().catch(() => {});
    this.sendWs({
      type: 'HOST_COMMAND',
      action: 'PLAY',
      startPosition,
    });
  }

  public pauseSyncedPlayback(): void {
    if (this.snapshot.role !== 'host') return;
    const el = audioEngine.getMasterElement();
    this.sendWs({
      type: 'HOST_COMMAND',
      action: 'PAUSE',
      startPosition: el ? el.currentTime : 0,
    });
  }

  public seekSyncedPlayback(positionSec: number): void {
    if (this.snapshot.role !== 'host') return;
    this.sendWs({
      type: 'HOST_COMMAND',
      action: 'SEEK',
      startPosition: positionSec,
    });
  }

  private toTrackMeta(track: Track): PartyTrackMeta {
    return {
      id: track.id,
      title: track.title,
      artist: track.artist,
      album: track.album,
      artwork: track.artwork,
      duration: track.duration,
      streamUrl: track.streamUrl,
      bitrate: track.bitrate,
      language: track.language,
    };
  }

  private toTrack(meta: PartyTrackMeta): Track {
    return {
      id: meta.id,
      title: meta.title,
      artist: meta.artist,
      album: meta.album,
      artwork: meta.artwork,
      duration: meta.duration,
      streamUrl: meta.streamUrl,
      bitrate: meta.bitrate || '320kbps',
      language: meta.language,
    };
  }

  private handleServerMessage(raw: string): void {
    let msg: Record<string, unknown>;
    try {
      msg = JSON.parse(raw);
    } catch {
      return;
    }

    const type = String(msg.type || '');

    if (type === 'CONNECTED') {
      this.updateSnapshot({ peerId: String(msg.peerId || '') });
      return;
    }

    if (type === 'NTP_PONG') {
      const clientT0 = Number(msg.clientT0 || 0);
      const serverTime = Number(msg.serverTime || 0);
      const t1 = Date.now();
      const rtt = Math.max(0, t1 - clientT0);
      const offset = serverTime - (clientT0 + rtt / 2);

      this.rttSamples.push(rtt);
      if (this.rttSamples.length > 8) this.rttSamples.shift();

      this.offsetSamples.push(offset);
      if (this.offsetSamples.length > 8) this.offsetSamples.shift();

      // Median filter on clock offset (immune to single-packet Wi-Fi spikes), rolling avg for RTT
      const sortedOffsets = [...this.offsetSamples].sort((a, b) => a - b);
      const medianOffset = sortedOffsets[Math.floor(sortedOffsets.length / 2)];
      const avgRtt = Math.round(this.rttSamples.reduce((a, b) => a + b, 0) / this.rttSamples.length);

      this.updateSnapshot({
        localLatencyMs: avgRtt,
        clockOffsetMs: medianOffset,
        ntpCalibrated: this.rttSamples.length >= 5,
      });

      this.sendWs({ type: 'REPORT_LATENCY', latencyMs: avgRtt });
      return;
    }

    if (type === 'JOIN_ERROR' || type === 'COMMAND_REJECTED') {
      const errText = String(msg.message || 'Party Sync error');
      this.updateSnapshot({ error: errText });
      this.hooks.onToast?.(errText);
      return;
    }

    if (type === 'ROOM_CLOSED') {
      const reason = String(msg.reason || 'Host ended the party session');
      this.cleanupSessionInternals(true);
      this.updateSnapshot({
        inRoom: false,
        role: null,
        room: null,
        partyMonoBoostActive: false,
        statusMessage: null,
        error: reason,
      });
      this.hooks.onToast?.(reason);
      return;
    }

    if (type === 'ROOM_JOINED') {
      const room = msg.state as PartyRoomState;
      const role = (msg.role as 'host' | 'guest') || 'guest';
      const multiPhone = room.peers.length >= 2;

      // Automatically engage Party Mono Boost when 2+ phones are connected in Party Sync
      audioEngine.setPartyMonoBoost(multiPhone);

      this.updateSnapshot({
        inRoom: true,
        peerId: String(msg.peerId || this.snapshot.peerId || ''),
        role,
        room,
        partyMonoBoostActive: multiPhone,
        error: null,
        statusMessage: multiPhone
          ? `Synced in Room ${room.code} • Party Mono Boost Active`
          : `Room ${room.code} active • Waiting for phones to join`,
      });

      this.runFivePingNtpCalibration();

      if (room.track) {
        this.beginTrackPrebuffer(room.track, room.relayMode, role);
      }
      return;
    }

    if (type === 'ROOM_STATE' || type === 'PEER_LEFT') {
      const room = msg.state as PartyRoomState;
      const amHost = room.hostPeerId === this.snapshot.peerId;
      const multiPhone = room.peers.length >= 2;
      const wasBoostActive = this.snapshot.partyMonoBoostActive;

      if (multiPhone !== wasBoostActive) {
        audioEngine.setPartyMonoBoost(multiPhone);
        if (!multiPhone) {
          adaptiveAudioEngine.reapplyCurrentTrackIfEnabled();
        }
      }

      this.updateSnapshot({
        room,
        role: amHost ? 'host' : 'guest',
        partyMonoBoostActive: multiPhone,
        statusMessage: multiPhone
          ? `Synced in Room ${room.code} • Party Mono Boost Active`
          : this.snapshot.statusMessage,
      });

      // Host: if relayMode is ON and track buffer is ready in RAM, relay to newly joined guests
      if (amHost && room.relayMode && this.activeTrackBuffer && room.track?.id === this.activeBufferedTrackId) {
        this.relayAudioToReadyGuests(room);
      }
      return;
    }

    if (type === 'TRACK_BROADCAST') {
      const track = msg.track as PartyTrackMeta;
      const room = msg.state as PartyRoomState;
      this.clearSyncTimers();
      this.resetWebRtcConnections();
      this.sentToPeersForTrack.clear();

      this.updateSnapshot({
        room,
        localBufferProgress: 0,
        localBufferStatus: 'buffering',
        scheduledStartInMs: 0,
        lastDriftMs: 0,
        driftCorrectionMode: 'locked',
      });

      if (track) {
        this.beginTrackPrebuffer(track, Boolean(msg.relayMode), this.snapshot.role || 'guest');
      }
      return;
    }

    if (type === 'SYNC_CONTROL') {
      const action = String(msg.action || '');
      const targetTimestamp = Number(msg.targetTimestamp || 0);
      const startPosition = Number(msg.startPosition || 0);
      const room = msg.state as PartyRoomState;
      this.updateSnapshot({ room });

      if (action === 'PLAY') {
        this.scheduleSyncedPlay(targetTimestamp, startPosition, room.track);
      } else if (action === 'PAUSE') {
        this.clearSyncTimers();
        const el = audioEngine.getMasterElement();
        if (el) {
          el.pause();
          el.currentTime = startPosition;
          audioEngine.setPlaybackRate(1.0);
        }
        if (room.track) {
          this.hooks.onSyncedPlayState?.(false, this.toTrack(room.track), startPosition);
        }
        this.updateSnapshot({ scheduledStartInMs: 0, driftCorrectionMode: 'locked', lastDriftMs: 0 });
      } else if (action === 'SEEK') {
        const isPlaying = Boolean(msg.isPlaying);
        if (isPlaying) {
          this.scheduleSyncedPlay(targetTimestamp, startPosition, room.track);
        } else {
          const el = audioEngine.getMasterElement();
          if (el) el.currentTime = startPosition;
          if (room.track) {
            this.hooks.onSyncedPlayState?.(false, this.toTrack(room.track), startPosition);
          }
        }
      }
      return;
    }

    if (type === 'RTC_SIGNAL') {
      const fromPeerId = String(msg.fromPeerId || '');
      const signalType = String(msg.signalType || '');
      this.handleRtcSignal(fromPeerId, signalType, msg.payload);
    }
  }

  /**
   * 5-Ping NTP-Style Clock Calibration + Rolling Keepalive
   */
  private runFivePingNtpCalibration(): void {
    this.rttSamples = [];
    this.offsetSamples = [];
    if (this.ntpPingTimer) {
      clearInterval(this.ntpPingTimer);
      this.ntpPingTimer = null;
    }

    for (let i = 0; i < 5; i++) {
      setTimeout(() => {
        if (this.snapshot.inRoom) {
          this.sendWs({ type: 'NTP_PING', clientT0: Date.now() });
        }
      }, i * 110);
    }

    this.ntpPingTimer = setInterval(() => {
      if (this.snapshot.inRoom) {
        this.sendWs({ type: 'NTP_PING', clientT0: Date.now() });
      }
    }, 4500);
  }

  /**
   * Zero-Buffer Pre-Fetch into RAM Blob (`URL.createObjectURL(blob)` + `preload="auto"`)
   * Supports Host WebRTC DataChannel Local Wi-Fi Relay with seamless proxy fallback.
   */
  private async beginTrackPrebuffer(trackMeta: PartyTrackMeta, relayMode: boolean, role: 'host' | 'guest'): Promise<void> {
    if (this.fetchAbortController) {
      this.fetchAbortController.abort();
      this.fetchAbortController = null;
    }
    if (this.guestFallbackTimer) {
      clearTimeout(this.guestFallbackTimer);
      this.guestFallbackTimer = null;
    }

    const fullTrack = this.toTrack(trackMeta);
    this.hooks.onSyncedTrackChange?.(fullTrack);
    this.activeBufferedTrackId = trackMeta.id;
    this.activeTrackBuffer = null;

    this.updateSnapshot({
      localBufferProgress: 0,
      localBufferStatus: 'buffering',
      relayTransferSource: 'idle',
      error: null,
    });
    this.reportBufferProgress(0, 'buffering');

    // If Guest and Local Wi-Fi WebRTC Relay is active, wait briefly for Host DataChannel transfer first
    if (role === 'guest' && relayMode) {
      this.updateSnapshot({ statusMessage: 'Receiving audio over local Wi-Fi P2P relay...' });
      this.guestFallbackTimer = setTimeout(() => {
        if (
          this.activeBufferedTrackId === trackMeta.id &&
          this.snapshot.localBufferStatus !== 'ready' &&
          !this.incomingRtcMeta
        ) {
          this.fetchTrackIntoBlob(fullTrack);
        }
      }, 2800);
      return;
    }

    await this.fetchTrackIntoBlob(fullTrack);
  }

  private async fetchTrackIntoBlob(track: Track): Promise<void> {
    const controller = new AbortController();
    this.fetchAbortController = controller;

    try {
      // 1. Check local IndexedDB offline cache first for instant zero-network RAM load
      const cachedUrl = await offlineCache.getCachedBlobUrl(track.id);
      if (cachedUrl && this.activeBufferedTrackId === track.id) {
        const res = await fetch(cachedUrl, { signal: controller.signal });
        const buf = await res.arrayBuffer();
        const mime = res.headers.get('content-type') || 'audio/mp4';
        await this.commitLoadedBuffer(track, buf, mime, 'http-blob');
        return;
      }

      // 2. Fetch full audio stream cleanly via server CORS-safe proxy with chunked progress
      const resolvedUrl = await audioEngine.resolvePlayableUrl(track);
      const fetchTarget =
        resolvedUrl.startsWith('/api/') || resolvedUrl.startsWith('blob:')
          ? resolvedUrl
          : `/api/proxy-stream?url=${encodeURIComponent(resolvedUrl)}`;

      const response = await fetch(fetchTarget, { signal: controller.signal });
      if (!response.ok) {
        throw new Error(`Stream HTTP ${response.status}`);
      }

      const contentType = response.headers.get('content-type') || 'audio/mp4';
      const totalBytes = Number(response.headers.get('content-length') || 0);

      let buffer: ArrayBuffer;
      if (response.body) {
        const reader = response.body.getReader();
        const chunks: Uint8Array[] = [];
        let received = 0;

        while (true) {
          const { done, value } = await reader.read();
          if (done) break;
          if (value) {
            chunks.push(value);
            received += value.byteLength;
            const pct = totalBytes > 0
              ? Math.min(98, Math.round((received / totalBytes) * 100))
              : Math.min(95, Math.round((received / (3.8 * 1024 * 1024)) * 100));
            this.reportBufferProgress(pct, 'buffering');
          }
        }

        const merged = new Uint8Array(received);
        let offset = 0;
        for (const chunk of chunks) {
          merged.set(chunk, offset);
          offset += chunk.byteLength;
        }
        buffer = merged.buffer;
      } else {
        buffer = await response.arrayBuffer();
      }

      if (this.activeBufferedTrackId !== track.id) return;
      await this.commitLoadedBuffer(track, buffer, contentType, 'http-blob');
    } catch (err) {
      if ((err as Error)?.name === 'AbortError') return;
      console.error('[PartySync] Pre-buffer error:', err);
      this.updateSnapshot({
        localBufferStatus: 'error',
        error: 'Failed to pre-buffer audio into RAM',
      });
      this.reportBufferProgress(0, 'error');
    }
  }

  private async commitLoadedBuffer(
    track: Track,
    buffer: ArrayBuffer,
    mimeType: string,
    sourceMode: 'http-blob' | 'webrtc-p2p'
  ): Promise<void> {
    if (this.activeBlobUrl) {
      URL.revokeObjectURL(this.activeBlobUrl);
      this.activeBlobUrl = null;
    }

    const blob = new Blob([buffer], { type: mimeType || 'audio/mp4' });
    const blobUrl = URL.createObjectURL(blob);
    this.activeBlobUrl = blobUrl;
    this.activeTrackBuffer = buffer;
    this.activeTrackMime = mimeType || 'audio/mp4';

    const el = audioEngine.getMasterElement();
    if (el) {
      el.pause();
      el.preload = 'auto';
      el.src = blobUrl;
      el.playbackRate = 1.0;
      el.load();

      // Wait for local RAM Blob decode readiness (fast ~50ms, capped at 1.5s)
      await new Promise<void>((resolve) => {
        if (el.readyState >= 3) {
          resolve();
          return;
        }
        const done = () => {
          clearTimeout(fallbackTimer);
          el.removeEventListener('canplaythrough', done);
          el.removeEventListener('loadeddata', done);
          resolve();
        };
        const fallbackTimer = setTimeout(done, 1500);
        el.addEventListener('canplaythrough', done, { once: true });
        el.addEventListener('loadeddata', done, { once: true });
      });
    }

    this.updateSnapshot({
      localBufferProgress: 100,
      localBufferStatus: 'ready',
      relayTransferSource: sourceMode,
      statusMessage: `100% Loaded in RAM (${sourceMode === 'webrtc-p2p' ? 'Local Wi-Fi P2P' : 'Local Blob'})`,
    });
    this.reportBufferProgress(100, 'ready', true);

    // If Host & Local Wi-Fi Relay enabled, immediately push Blob to waiting guests over WebRTC DataChannel
    if (this.snapshot.role === 'host' && this.snapshot.room?.relayMode && this.snapshot.room) {
      this.relayAudioToReadyGuests(this.snapshot.room);
    }
  }

  private reportBufferProgress(progress: number, status: PeerBufferStatus, force = false): void {
    const now = Date.now();
    this.updateSnapshot({ localBufferProgress: progress, localBufferStatus: status });
    if (!force && now - this.lastProgressSentAt < 130) {
      return;
    }
    this.lastProgressSentAt = now;
    this.sendWs({
      type: 'BUFFER_PROGRESS',
      progress,
      status,
    });
  }

  /**
   * Optional Local Wi-Fi WebRTC DataChannel Peer-to-Peer Blob Relay (Host -> Guests)
   */
  private relayAudioToReadyGuests(room: PartyRoomState): void {
    if (!this.activeTrackBuffer || !room.track) return;
    const trackId = room.track.id;

    for (const peer of room.peers) {
      if (peer.peerId === this.snapshot.peerId) continue;
      if (peer.bufferStatus === 'ready') continue;
      const key = `${trackId}:${peer.peerId}`;
      if (this.sentToPeersForTrack.has(key)) continue;

      this.sentToPeersForTrack.add(key);
      this.startHostRtcRelayToPeer(peer.peerId, trackId, this.activeTrackBuffer, this.activeTrackMime);
    }
  }

  private async startHostRtcRelayToPeer(
    guestPeerId: string,
    trackId: string,
    buffer: ArrayBuffer,
    mimeType: string
  ): Promise<void> {
    try {
      const pc = new RTCPeerConnection({
        iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
      });
      this.peerConnections.set(guestPeerId, pc);

      pc.onicecandidate = (event) => {
        if (event.candidate) {
          this.sendWs({
            type: 'RTC_SIGNAL',
            targetPeerId: guestPeerId,
            signalType: 'ice',
            payload: event.candidate,
          });
        }
      };

      const channel = pc.createDataChannel('party-audio-relay', { ordered: true });
      channel.binaryType = 'arraybuffer';
      channel.bufferedAmountLowThreshold = 256 * 1024;

      channel.onopen = async () => {
        try {
          channel.send(
            JSON.stringify({
              kind: 'AUDIO_META',
              trackId,
              mimeType,
              totalBytes: buffer.byteLength,
            })
          );

          const CHUNK_SIZE = 16 * 1024;
          for (let offset = 0; offset < buffer.byteLength; offset += CHUNK_SIZE) {
            if (channel.readyState !== 'open') return;
            while (channel.bufferedAmount > 1024 * 1024) {
              await new Promise<void>((resolve) => {
                const onLow = () => {
                  channel.removeEventListener('bufferedamountlow', onLow);
                  resolve();
                };
                channel.addEventListener('bufferedamountlow', onLow);
                setTimeout(onLow, 80);
              });
            }
            const end = Math.min(buffer.byteLength, offset + CHUNK_SIZE);
            channel.send(buffer.slice(offset, end));
          }

          if (channel.readyState === 'open') {
            channel.send(JSON.stringify({ kind: 'AUDIO_END', trackId }));
          }
        } catch {
          // Guest falls back seamlessly to /api/proxy-stream
        }
      };

      const offer = await pc.createOffer();
      await pc.setLocalDescription(offer);
      this.sendWs({
        type: 'RTC_SIGNAL',
        targetPeerId: guestPeerId,
        signalType: 'offer',
        payload: offer,
      });
    } catch {
      // Guest falls back cleanly to HTTP blob pre-fetch
    }
  }

  private async handleRtcSignal(fromPeerId: string, signalType: string, payload: unknown): Promise<void> {
    try {
      if (signalType === 'offer') {
        const pc = new RTCPeerConnection({
          iceServers: [{ urls: 'stun:stun.l.google.com:19302' }],
        });
        this.peerConnections.set(fromPeerId, pc);

        pc.onicecandidate = (event) => {
          if (event.candidate) {
            this.sendWs({
              type: 'RTC_SIGNAL',
              targetPeerId: fromPeerId,
              signalType: 'ice',
              payload: event.candidate,
            });
          }
        };

        pc.ondatachannel = (event) => {
          const ch = event.channel;
          ch.binaryType = 'arraybuffer';
          ch.onmessage = async (msgEvent) => {
            if (typeof msgEvent.data === 'string') {
              const meta = JSON.parse(msgEvent.data);
              if (meta.kind === 'AUDIO_META') {
                if (this.guestFallbackTimer) {
                  clearTimeout(this.guestFallbackTimer);
                  this.guestFallbackTimer = null;
                }
                this.incomingRtcChunks = [];
                this.incomingRtcMeta = {
                  trackId: meta.trackId,
                  mimeType: meta.mimeType || 'audio/mp4',
                  totalBytes: Number(meta.totalBytes || 0),
                  receivedBytes: 0,
                };
                this.updateSnapshot({ statusMessage: 'Streaming audio P2P from Host phone...' });
              } else if (meta.kind === 'AUDIO_END' && this.incomingRtcMeta) {
                const full = new Uint8Array(this.incomingRtcMeta.receivedBytes);
                let pos = 0;
                for (const c of this.incomingRtcChunks) {
                  full.set(new Uint8Array(c), pos);
                  pos += c.byteLength;
                }
                const trackMeta = this.snapshot.room?.track;
                if (trackMeta && trackMeta.id === this.incomingRtcMeta.trackId) {
                  await this.commitLoadedBuffer(
                    this.toTrack(trackMeta),
                    full.buffer,
                    this.incomingRtcMeta.mimeType,
                    'webrtc-p2p'
                  );
                }
                this.incomingRtcChunks = [];
                this.incomingRtcMeta = null;
              }
            } else if (msgEvent.data instanceof ArrayBuffer && this.incomingRtcMeta) {
              this.incomingRtcChunks.push(msgEvent.data);
              this.incomingRtcMeta.receivedBytes += msgEvent.data.byteLength;
              const pct = this.incomingRtcMeta.totalBytes > 0
                ? Math.min(99, Math.round((this.incomingRtcMeta.receivedBytes / this.incomingRtcMeta.totalBytes) * 100))
                : 50;
              this.reportBufferProgress(pct, 'buffering');
            }
          };
        };

        await pc.setRemoteDescription(new RTCSessionDescription(payload as RTCSessionDescriptionInit));
        const answer = await pc.createAnswer();
        await pc.setLocalDescription(answer);
        this.sendWs({
          type: 'RTC_SIGNAL',
          targetPeerId: fromPeerId,
          signalType: 'answer',
          payload: answer,
        });
      } else if (signalType === 'answer') {
        const pc = this.peerConnections.get(fromPeerId);
        if (pc) {
          await pc.setRemoteDescription(new RTCSessionDescription(payload as RTCSessionDescriptionInit));
        }
      } else if (signalType === 'ice') {
        const pc = this.peerConnections.get(fromPeerId);
        if (pc && payload) {
          await pc.addIceCandidate(new RTCIceCandidate(payload as RTCIceCandidateInit));
        }
      }
    } catch {
      // Non-fatal: HTTP Blob fallback handles seamless recovery
    }
  }

  /**
   * Synchronized Calibrated Playback Start + Continuous 2s Micro-Drift Lock
   */
  private scheduleSyncedPlay(targetTimestamp: number, startPosition: number, trackMeta: PartyTrackMeta | null): void {
    this.clearSyncTimers();
    this.activeTargetTimestamp = targetTimestamp;
    this.activeStartPosition = startPosition;

    const el = audioEngine.getMasterElement();
    if (!el || !trackMeta) return;

    const localTargetMs = targetTimestamp - this.snapshot.clockOffsetMs;
    const waitMs = localTargetMs - Date.now();

    el.pause();
    el.currentTime = Math.max(0, startPosition);
    audioEngine.setPlaybackRate(1.0);

    const executePlay = async () => {
      this.clearCountdownOnly();
      this.updateSnapshot({ scheduledStartInMs: 0 });
      try {
        await audioEngine.ensureAudioContext();
        const postWakeLagMs = Date.now() + this.snapshot.clockOffsetMs - targetTimestamp;
        const correctedStart = startPosition + (postWakeLagMs > 8 ? postWakeLagMs / 1000 : 0);
        el.currentTime = Math.max(0, correctedStart);
        audioEngine.setPlaybackRate(1.0);
        await el.play();
        this.hooks.onSyncedPlayState?.(true, this.toTrack(trackMeta), correctedStart);
        this.startMicroDriftLock();
      } catch (err) {
        console.error('[PartySync] Synced play blocked by browser:', err);
        this.hooks.onToast?.('Tap anywhere on screen to allow speaker audio playback');
      }
    };

    if (waitMs <= 12) {
      executePlay();
      return;
    }

    this.updateSnapshot({ scheduledStartInMs: Math.round(waitMs) });
    this.startCountdownTimer = setInterval(() => {
      const remaining = Math.max(0, Math.round(localTargetMs - Date.now()));
      this.updateSnapshot({ scheduledStartInMs: remaining });
    }, 60);

    this.startExecuteTimer = setTimeout(executePlay, waitMs);
  }

  /**
   * Continuous Micro-Drift Lock (every 2 seconds during playback):
   * - 15ms..80ms (and up to 120ms): smoothly nudge audio.playbackRate (1.015 or 0.985) for 1s
   * - >120ms: hard seek audio.currentTime
   */
  private startMicroDriftLock(): void {
    if (this.driftLockTimer) {
      clearInterval(this.driftLockTimer);
      this.driftLockTimer = null;
    }

    this.driftLockTimer = setInterval(() => {
      const el = audioEngine.getMasterElement();
      if (!el || el.paused || this.snapshot.room?.playbackState !== 'playing') {
        return;
      }

      const elapsedSec = (Date.now() + this.snapshot.clockOffsetMs - this.activeTargetTimestamp) / 1000;
      const expectedSec = this.activeStartPosition + Math.max(0, elapsedSec);
      const driftMs = Math.round((el.currentTime - expectedSec) * 1000);
      const absDrift = Math.abs(driftMs);

      if (absDrift > 120) {
        // Hard seek when drift exceeds 120ms
        audioEngine.setPlaybackRate(1.0);
        el.currentTime = Math.max(0, expectedSec);
        this.updateSnapshot({ lastDriftMs: driftMs, driftCorrectionMode: 'hard-seek' });
      } else if (absDrift >= 15) {
        // 15ms–80ms (and smooth transition up to 120ms): nudge playbackRate cleanly for 1 second
        const isBehind = driftMs < 0;
        const nudgeRate = isBehind ? 1.015 : 0.985;
        audioEngine.setPlaybackRate(nudgeRate);
        this.updateSnapshot({
          lastDriftMs: driftMs,
          driftCorrectionMode: isBehind ? 'nudge-fast' : 'nudge-slow',
        });

        if (this.nudgeResetTimer) clearTimeout(this.nudgeResetTimer);
        this.nudgeResetTimer = setTimeout(() => {
          audioEngine.setPlaybackRate(1.0);
          this.updateSnapshot({ driftCorrectionMode: 'locked' });
        }, 1000);
      } else {
        audioEngine.setPlaybackRate(1.0);
        this.updateSnapshot({ lastDriftMs: driftMs, driftCorrectionMode: 'locked' });
      }
    }, 2000);
  }

  private clearCountdownOnly(): void {
    if (this.startCountdownTimer) {
      clearInterval(this.startCountdownTimer);
      this.startCountdownTimer = null;
    }
    if (this.startExecuteTimer) {
      clearTimeout(this.startExecuteTimer);
      this.startExecuteTimer = null;
    }
  }

  private clearSyncTimers(): void {
    this.clearCountdownOnly();
    if (this.driftLockTimer) {
      clearInterval(this.driftLockTimer);
      this.driftLockTimer = null;
    }
    if (this.nudgeResetTimer) {
      clearTimeout(this.nudgeResetTimer);
      this.nudgeResetTimer = null;
    }
    audioEngine.setPlaybackRate(1.0);
  }

  private resetWebRtcConnections(): void {
    for (const pc of this.peerConnections.values()) {
      try {
        pc.close();
      } catch {
        // ignore
      }
    }
    this.peerConnections.clear();
  }

  private cleanupSessionInternals(restoreAudioEngine: boolean): void {
    if (this.ntpPingTimer) {
      clearInterval(this.ntpPingTimer);
      this.ntpPingTimer = null;
    }
    if (this.guestFallbackTimer) {
      clearTimeout(this.guestFallbackTimer);
      this.guestFallbackTimer = null;
    }
    if (this.fetchAbortController) {
      this.fetchAbortController.abort();
      this.fetchAbortController = null;
    }
    this.clearSyncTimers();
    this.resetWebRtcConnections();
    this.sentToPeersForTrack.clear();
    this.incomingRtcChunks = [];
    this.incomingRtcMeta = null;
    this.activeTrackBuffer = null;
    this.activeBufferedTrackId = null;

    if (this.activeBlobUrl) {
      URL.revokeObjectURL(this.activeBlobUrl);
      this.activeBlobUrl = null;
    }

    if (restoreAudioEngine) {
      audioEngine.setPartyMonoBoost(false);
      audioEngine.setPlaybackRate(1.0);
      if (adaptiveAudioEngine.isEnabled()) {
        adaptiveAudioEngine.reapplyCurrentTrackIfEnabled();
      } else {
        audioEngine.restoreManualDspSettings();
      }
    }
  }
}

export const partySyncService = new PartySyncEngine();
