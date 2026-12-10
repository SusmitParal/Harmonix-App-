import http from 'http';
import { URL } from 'url';
import { WebSocket, WebSocketServer } from 'ws';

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

export type PeerBufferStatus = 'idle' | 'buffering' | 'ready' | 'error';

interface InternalPeer {
  peerId: string;
  deviceName: string;
  role: 'host' | 'guest';
  latencyMs: number;
  bufferProgress: number;
  bufferStatus: PeerBufferStatus;
  joinedAt: number;
  ws: WebSocket;
}

interface InternalRoom {
  code: string;
  hostPeerId: string;
  createdAt: number;
  relayMode: boolean;
  track: PartyTrackMeta | null;
  playbackState: 'idle' | 'buffering' | 'playing' | 'paused';
  targetTimestamp: number;
  startPosition: number;
  startDelayMs: number;
  peers: Map<string, InternalPeer>;
}

export interface PublicPeerInfo {
  peerId: string;
  deviceName: string;
  role: 'host' | 'guest';
  latencyMs: number;
  bufferProgress: number;
  bufferStatus: PeerBufferStatus;
}

export interface PublicRoomState {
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
  peers: PublicPeerInfo[];
}

const rooms = new Map<string, InternalRoom>();

function generatePeerId(): string {
  return `p_${Math.random().toString(36).slice(2, 10)}`;
}

function generateFourDigitCode(): string {
  for (let i = 0; i < 200; i++) {
    const code = String(Math.floor(1000 + Math.random() * 9000));
    if (!rooms.has(code)) return code;
  }
  // Exhaustion safety fallback (still 4 digits)
  for (let n = 1000; n <= 9999; n++) {
    const code = String(n);
    if (!rooms.has(code)) return code;
  }
  return String(Math.floor(1000 + Math.random() * 9000));
}

function getMaxLatencyMs(room: InternalRoom): number {
  let max = 0;
  for (const peer of room.peers.values()) {
    if (Number.isFinite(peer.latencyMs) && peer.latencyMs > max) {
      max = peer.latencyMs;
    }
  }
  return Math.round(max);
}

function computeCurrentPosition(room: InternalRoom, nowMs = Date.now()): number {
  if (room.playbackState !== 'playing' || !room.targetTimestamp) {
    return room.startPosition || 0;
  }
  const elapsedSec = (nowMs - room.targetTimestamp) / 1000;
  const pos = room.startPosition + Math.max(0, elapsedSec);
  const maxDur = room.track?.duration || 600;
  return Math.max(0, Math.min(maxDur, pos));
}

function serializeRoom(room: InternalRoom): PublicRoomState {
  const peers: PublicPeerInfo[] = Array.from(room.peers.values()).map((p) => ({
    peerId: p.peerId,
    deviceName: p.deviceName,
    role: p.role,
    latencyMs: Math.round(p.latencyMs),
    bufferProgress: Math.round(p.bufferProgress),
    bufferStatus: p.bufferStatus,
  }));

  const allReady =
    Boolean(room.track) &&
    peers.length > 0 &&
    peers.every((p) => p.bufferStatus === 'ready');

  return {
    code: room.code,
    hostPeerId: room.hostPeerId,
    relayMode: room.relayMode,
    track: room.track,
    playbackState: room.playbackState,
    targetTimestamp: room.targetTimestamp,
    startPosition: room.startPosition,
    startDelayMs: room.startDelayMs,
    maxLatencyMs: getMaxLatencyMs(room),
    allReady,
    peers,
  };
}

function safeSend(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(room: InternalRoom, payload: unknown): void {
  const encoded = JSON.stringify(payload);
  for (const peer of room.peers.values()) {
    if (peer.ws.readyState === WebSocket.OPEN) {
      peer.ws.send(encoded);
    }
  }
}

export function attachPartySyncWebSocket(httpServer: http.Server): WebSocketServer {
  const wss = new WebSocketServer({ noServer: true });

  httpServer.on('upgrade', (request, socket, head) => {
    try {
      const parsed = new URL(request.url || '/', `http://${request.headers.host || 'localhost'}`);
      if (parsed.pathname !== '/ws/party-sync') {
        // Leave other upgrade routes (e.g. Vite HMR) untouched
        return;
      }

      wss.handleUpgrade(request, socket, head, (ws) => {
        wss.emit('connection', ws, request);
      });
    } catch {
      socket.destroy();
    }
  });

  wss.on('connection', (ws) => {
    const peerId = generatePeerId();
    let activeRoomCode: string | null = null;

    safeSend(ws, {
      type: 'CONNECTED',
      peerId,
      serverTime: Date.now(),
    });

    const leaveCurrentRoom = (explicitEnd = false) => {
      if (!activeRoomCode) return;
      const room = rooms.get(activeRoomCode);
      const code = activeRoomCode;
      activeRoomCode = null;
      if (!room) return;

      const leaving = room.peers.get(peerId);
      room.peers.delete(peerId);

      if (room.peers.size === 0 || (explicitEnd && leaving?.role === 'host')) {
        broadcastRoom(room, { type: 'ROOM_CLOSED', code, reason: 'Host ended the party sync session' });
        for (const remaining of room.peers.values()) {
          remaining.ws.close();
        }
        rooms.delete(code);
        return;
      }

      if (leaving?.role === 'host') {
        const nextHost = Array.from(room.peers.values()).sort((a, b) => a.joinedAt - b.joinedAt)[0];
        if (nextHost) {
          nextHost.role = 'host';
          room.hostPeerId = nextHost.peerId;
        }
      }

      broadcastRoom(room, {
        type: 'PEER_LEFT',
        peerId,
        state: serializeRoom(room),
      });
    };

    ws.on('message', (rawData) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(rawData.toString());
      } catch {
        return;
      }

      const type = String(msg.type || '');

      // Ultra-fast NTP ping response with server timestamp
      if (type === 'NTP_PING') {
        safeSend(ws, {
          type: 'NTP_PONG',
          clientT0: Number(msg.clientT0 || 0),
          serverTime: Date.now(),
        });
        return;
      }

      if (type === 'HOST_CREATE') {
        leaveCurrentRoom(true);
        const code = generateFourDigitCode();
        const deviceName = String(msg.deviceName || 'Host Phone').slice(0, 40);
        const relayMode = Boolean(msg.relayMode);
        const initialTrack = (msg.track as PartyTrackMeta | null) || null;

        const room: InternalRoom = {
          code,
          hostPeerId: peerId,
          createdAt: Date.now(),
          relayMode,
          track: initialTrack,
          playbackState: initialTrack ? 'buffering' : 'idle',
          targetTimestamp: 0,
          startPosition: 0,
          startDelayMs: 1500,
          peers: new Map(),
        };

        room.peers.set(peerId, {
          peerId,
          deviceName,
          role: 'host',
          latencyMs: 0,
          bufferProgress: 0,
          bufferStatus: initialTrack ? 'buffering' : 'idle',
          joinedAt: Date.now(),
          ws,
        });

        rooms.set(code, room);
        activeRoomCode = code;

        const state = serializeRoom(room);
        safeSend(ws, { type: 'ROOM_JOINED', peerId, role: 'host', state });
        return;
      }

      if (type === 'JOIN_ROOM') {
        const code = String(msg.code || '').replace(/\D/g, '').slice(0, 4);
        const room = rooms.get(code);
        if (!room) {
          safeSend(ws, {
            type: 'JOIN_ERROR',
            code,
            message: 'Party room not found. Check the 4-digit code on the host screen.',
          });
          return;
        }

        leaveCurrentRoom(false);
        const deviceName = String(msg.deviceName || `Guest ${room.peers.size + 1}`).slice(0, 40);

        room.peers.set(peerId, {
          peerId,
          deviceName,
          role: 'guest',
          latencyMs: 0,
          bufferProgress: 0,
          bufferStatus: room.track ? 'buffering' : 'idle',
          joinedAt: Date.now(),
          ws,
        });

        activeRoomCode = code;
        const state = serializeRoom(room);
        safeSend(ws, { type: 'ROOM_JOINED', peerId, role: 'guest', state });

        broadcastRoom(room, {
          type: 'ROOM_STATE',
          state,
        });
        return;
      }

      if (type === 'LEAVE_ROOM') {
        leaveCurrentRoom(Boolean(msg.endParty));
        return;
      }

      if (!activeRoomCode) return;
      const room = rooms.get(activeRoomCode);
      if (!room) return;
      const peer = room.peers.get(peerId);
      if (!peer) return;

      if (type === 'REPORT_LATENCY') {
        const latencyMs = Math.max(0, Math.min(5000, Number(msg.latencyMs || 0)));
        peer.latencyMs = latencyMs;
        broadcastRoom(room, { type: 'ROOM_STATE', state: serializeRoom(room) });
        return;
      }

      if (type === 'BUFFER_PROGRESS') {
        const progress = Math.max(0, Math.min(100, Number(msg.progress || 0)));
        const status = (msg.status as PeerBufferStatus) || (progress >= 100 ? 'ready' : 'buffering');
        peer.bufferProgress = progress;
        peer.bufferStatus = status;
        broadcastRoom(room, { type: 'ROOM_STATE', state: serializeRoom(room) });
        return;
      }

      if (type === 'SET_RELAY_MODE') {
        if (peer.role !== 'host') return;
        room.relayMode = Boolean(msg.relayMode);
        broadcastRoom(room, { type: 'ROOM_STATE', state: serializeRoom(room) });
        return;
      }

      if (type === 'SELECT_TRACK') {
        if (peer.role !== 'host') return;
        const track = (msg.track as PartyTrackMeta | null) || null;
        if (!track || !track.streamUrl) return;

        room.track = track;
        room.playbackState = 'buffering';
        room.targetTimestamp = 0;
        room.startPosition = 0;

        for (const p of room.peers.values()) {
          p.bufferProgress = 0;
          p.bufferStatus = 'buffering';
        }

        const state = serializeRoom(room);
        broadcastRoom(room, {
          type: 'TRACK_BROADCAST',
          track,
          relayMode: room.relayMode,
          state,
        });
        return;
      }

      if (type === 'HOST_COMMAND') {
        if (peer.role !== 'host') {
          safeSend(ws, { type: 'COMMAND_REJECTED', message: 'Only the host can control party playback.' });
          return;
        }

        const action = String(msg.action || '').toUpperCase();
        if (!room.track) {
          safeSend(ws, { type: 'COMMAND_REJECTED', message: 'Select a track before starting playback.' });
          return;
        }

        if (action === 'PLAY') {
          const pendingDevices = Array.from(room.peers.values()).filter((p) => p.bufferStatus !== 'ready');
          if (pendingDevices.length > 0) {
            safeSend(ws, {
              type: 'COMMAND_REJECTED',
              message: `Waiting for ${pendingDevices.length} device${pendingDevices.length > 1 ? 's' : ''} to finish pre-buffering (100% READY).`,
            });
            return;
          }

          const maxLatencyMs = getMaxLatencyMs(room);
          // Fixed safety lead time: startDelay = maxDeviceLatency + 1500ms
          const startDelayMs = maxLatencyMs + 1500;
          const targetTimestamp = Date.now() + startDelayMs;
          const startPosition =
            typeof msg.startPosition === 'number' && Number.isFinite(msg.startPosition)
              ? Math.max(0, msg.startPosition)
              : computeCurrentPosition(room);

          room.playbackState = 'playing';
          room.targetTimestamp = targetTimestamp;
          room.startPosition = startPosition;
          room.startDelayMs = startDelayMs;

          const state = serializeRoom(room);
          broadcastRoom(room, {
            type: 'SYNC_CONTROL',
            action: 'PLAY',
            targetTimestamp,
            startPosition,
            startDelayMs,
            maxLatencyMs,
            state,
          });
          return;
        }

        if (action === 'PAUSE') {
          const pausedPos =
            typeof msg.startPosition === 'number' && Number.isFinite(msg.startPosition)
              ? Math.max(0, msg.startPosition)
              : computeCurrentPosition(room);
          room.playbackState = 'paused';
          room.startPosition = pausedPos;
          room.targetTimestamp = 0;

          const state = serializeRoom(room);
          broadcastRoom(room, {
            type: 'SYNC_CONTROL',
            action: 'PAUSE',
            targetTimestamp: Date.now(),
            startPosition: pausedPos,
            startDelayMs: 0,
            maxLatencyMs: getMaxLatencyMs(room),
            state,
          });
          return;
        }

        if (action === 'SEEK') {
          const seekPos = Math.max(0, Number(msg.startPosition || 0));
          const maxLatencyMs = getMaxLatencyMs(room);
          const wasPlaying = room.playbackState === 'playing';
          const startDelayMs = wasPlaying ? maxLatencyMs + 1500 : 0;
          const targetTimestamp = wasPlaying ? Date.now() + startDelayMs : 0;

          room.startPosition = seekPos;
          room.targetTimestamp = targetTimestamp;
          room.startDelayMs = startDelayMs;

          const state = serializeRoom(room);
          broadcastRoom(room, {
            type: 'SYNC_CONTROL',
            action: 'SEEK',
            targetTimestamp,
            startPosition: seekPos,
            startDelayMs,
            maxLatencyMs,
            isPlaying: wasPlaying,
            state,
          });
          return;
        }
      }

      if (type === 'RTC_SIGNAL') {
        const targetPeerId = String(msg.targetPeerId || '');
        const targetPeer = room.peers.get(targetPeerId);
        if (!targetPeer) return;

        safeSend(targetPeer.ws, {
          type: 'RTC_SIGNAL',
          fromPeerId: peerId,
          signalType: msg.signalType,
          payload: msg.payload,
        });
      }
    });

    ws.on('close', () => {
      leaveCurrentRoom(false);
    });
  });

  // Periodic stale empty-room garbage collector
  setInterval(() => {
    for (const [code, room] of rooms.entries()) {
      if (room.peers.size === 0) {
        rooms.delete(code);
      }
    }
  }, 60_000);

  return wss;
}
