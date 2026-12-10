import express from 'express';
import type { Request, Response } from 'express';

export interface RoomListener {
  uid: string;
  name: string;
  isHost: boolean;
  joinedAt: number;
}

export interface RoomState {
  roomId: string;
  hostId: string;
  currentSong: any | null;
  queue: any[];
  status: 'playing' | 'paused' | 'stopped';
  currentTime: number;
  actionTimestamp: number;
  listeners: RoomListener[];
  updatedAt: number;
}

interface InternalRoom {
  roomId: string;
  hostId: string;
  currentSong: any | null;
  queue: any[];
  status: 'playing' | 'paused' | 'stopped';
  currentTime: number;
  actionTimestamp: number;
  listeners: Map<string, RoomListener>;
  clients: Set<Response>;
  updatedAt: number;
}

const rooms = new Map<string, InternalRoom>();

function sanitizeRoomId(raw: string): string {
  return raw.trim().replace(/[^a-zA-Z0-9_-]/g, '').slice(0, 48);
}

function serializeRoom(room: InternalRoom): RoomState {
  const sortedListeners = Array.from(room.listeners.values()).sort((a, b) => {
    if (a.uid === room.hostId) return -1;
    if (b.uid === room.hostId) return 1;
    return a.joinedAt - b.joinedAt;
  });

  return {
    roomId: room.roomId,
    hostId: room.hostId,
    currentSong: room.currentSong,
    queue: room.queue,
    status: room.status,
    currentTime: room.currentTime,
    actionTimestamp: room.actionTimestamp,
    listeners: sortedListeners,
    updatedAt: room.updatedAt,
  };
}

function broadcastRoom(room: InternalRoom): void {
  const payload = `data: ${JSON.stringify(serializeRoom(room))}\n\n`;
  for (const client of room.clients) {
    if (!client.writableEnded) {
      client.write(payload);
    }
  }
}

function getOrCreateRoom(roomId: string, hostId?: string): InternalRoom {
  let existing = rooms.get(roomId);
  if (!existing) {
    existing = {
      roomId,
      hostId: hostId || 'host_guest',
      currentSong: null,
      queue: [],
      status: 'stopped',
      currentTime: 0,
      actionTimestamp: Date.now(),
      listeners: new Map(),
      clients: new Set(),
      updatedAt: Date.now(),
    };
    rooms.set(roomId, existing);
  }
  return existing;
}

export const roomsRouter = express.Router();

// Create or host a room
roomsRouter.post('/', (req: Request, res: Response) => {
  const roomId = sanitizeRoomId(String(req.body?.roomId || ''));
  const hostId = String(req.body?.hostId || 'host_guest').slice(0, 64);
  if (!roomId) {
    res.status(400).json({ error: 'Invalid roomId' });
    return;
  }

  const existing = rooms.get(roomId);
  if (existing) {
    if (req.body?.currentSong && !existing.currentSong) {
      existing.currentSong = req.body.currentSong;
    }
    res.json(serializeRoom(existing));
    return;
  }

  const room: InternalRoom = {
    roomId,
    hostId,
    currentSong: req.body?.currentSong || null,
    queue: Array.isArray(req.body?.queue) ? req.body.queue : [],
    status: req.body?.status === 'playing' ? 'playing' : 'paused',
    currentTime: Number(req.body?.currentTime || 0),
    actionTimestamp: Date.now(),
    listeners: new Map(),
    clients: new Set(),
    updatedAt: Date.now(),
  };

  rooms.set(roomId, room);
  res.json(serializeRoom(room));
});

// Get room snapshot
roomsRouter.get('/:roomId', (req: Request, res: Response) => {
  const roomId = sanitizeRoomId(String(req.params.roomId || ''));
  if (!roomId) {
    res.status(400).json({ error: 'Invalid roomId' });
    return;
  }
  const room = getOrCreateRoom(roomId);
  res.json(serializeRoom(room));
});

// SSE Real-time subscription
roomsRouter.get('/:roomId/events', (req: Request, res: Response) => {
  const roomId = sanitizeRoomId(String(req.params.roomId || ''));
  if (!roomId) {
    res.status(400).end();
    return;
  }

  const room = getOrCreateRoom(roomId);
  res.setHeader('Content-Type', 'text/event-stream');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.flushHeaders?.();

  room.clients.add(res);
  res.write(`data: ${JSON.stringify(serializeRoom(room))}\n\n`);

  const keepAlive = setInterval(() => {
    if (!res.writableEnded) {
      res.write(': ping\n\n');
    }
  }, 20000);

  req.on('close', () => {
    clearInterval(keepAlive);
    room.clients.delete(res);
  });
});

// Join room listener presence
roomsRouter.post('/:roomId/join', (req: Request, res: Response) => {
  const roomId = sanitizeRoomId(String(req.params.roomId || ''));
  const uid = String(req.body?.uid || '').slice(0, 64);
  if (!roomId || !uid) {
    res.status(400).json({ error: 'Missing roomId or uid' });
    return;
  }

  const room = getOrCreateRoom(roomId, uid);
  const name = String(req.body?.name || `Listener ${uid.slice(-4)}`).slice(0, 40);
  const isHost = uid === room.hostId;

  room.listeners.set(uid, {
    uid,
    name,
    isHost,
    joinedAt: room.listeners.get(uid)?.joinedAt || Date.now(),
  });
  room.updatedAt = Date.now();
  broadcastRoom(room);
  res.json(serializeRoom(room));
});

// Leave room listener presence
roomsRouter.post('/:roomId/leave', (req: Request, res: Response) => {
  const roomId = sanitizeRoomId(String(req.params.roomId || ''));
  const uid = String(req.body?.uid || '').slice(0, 64);
  const room = rooms.get(roomId);
  if (room && uid) {
    room.listeners.delete(uid);
    room.updatedAt = Date.now();
    broadcastRoom(room);
  }
  res.json({ ok: true });
});

// Mutate room state (play, pause, seek, queue, skip)
roomsRouter.post('/:roomId/action', (req: Request, res: Response) => {
  const roomId = sanitizeRoomId(String(req.params.roomId || ''));
  if (!roomId) {
    res.status(400).json({ error: 'Invalid roomId' });
    return;
  }

  const room = getOrCreateRoom(roomId, req.body?.uid);
  const { currentSong, queue, status, currentTime, actionTimestamp } = req.body || {};

  if (currentSong !== undefined) room.currentSong = currentSong;
  if (Array.isArray(queue)) room.queue = queue;
  if (status === 'playing' || status === 'paused' || status === 'stopped') {
    room.status = status;
  }
  if (typeof currentTime === 'number' && Number.isFinite(currentTime)) {
    room.currentTime = Math.max(0, currentTime);
  }
  room.actionTimestamp =
    typeof actionTimestamp === 'number' && Number.isFinite(actionTimestamp)
      ? actionTimestamp
      : Date.now();
  room.updatedAt = Date.now();

  broadcastRoom(room);
  res.json(serializeRoom(room));
});
