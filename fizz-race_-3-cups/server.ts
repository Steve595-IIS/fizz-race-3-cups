import http from 'node:http';
import path from 'node:path';
import fs from 'node:fs';
import express from 'express';
import { WebSocketServer, WebSocket } from 'ws';
import {
  advanceToNextRound,
  changeOwnCharacter,
  createRoomState,
  disconnectClient,
  expirePickingPhase,
  finalizeReveal,
  forceRevealConnectedTeams,
  generateRoomCode,
  joinTeamSlot,
  lockInTeamPick,
  markTeamViewedResults,
  normalizeRoomCode,
  reconnectClient,
  renameOwnTeam,
  resetRoomForRematch,
  selectCupPick,
  serializeRoomForClient,
  startMultiplayerRace,
} from './src/game/rooms.ts';
import type { RoomState } from './src/game/rooms.ts';
import { PICK_TIMEOUT_MS } from './src/game/rules.ts';

interface SocketMeta {
  ws: WebSocket;
  clientId: string;
  roomCode: string | null;
}

const PORT = Number(process.env.PORT) || 3000;
const REVEAL_DURATION_MS = 4800;
const ROOM_TTL_MS = 2 * 60 * 60 * 1000;

const rooms = new Map<string, RoomState>();
const revealTimers = new Map<string, ReturnType<typeof setTimeout>>();
const pickTimers = new Map<string, ReturnType<typeof setTimeout>>();
const socketClients = new Map<WebSocket, SocketMeta>();

function generateUniqueRoomCode(): string {
  for (let i = 0; i < 40; i++) {
    const code = generateRoomCode();
    if (!rooms.has(code)) return code;
  }
  return `${generateRoomCode()}${Math.floor(Math.random() * 9)}`;
}

function sendJson(ws: WebSocket, payload: unknown): void {
  if (ws.readyState === WebSocket.OPEN) {
    ws.send(JSON.stringify(payload));
  }
}

function broadcastRoom(code: string): void {
  const room = rooms.get(code);
  if (!room) return;
  for (const meta of socketClients.values()) {
    if (meta.roomCode === code) {
      sendJson(meta.ws, {
        type: 'room:state',
        room: serializeRoomForClient(room, meta.clientId),
      });
    }
  }
}

function scheduleRevealFinish(code: string): void {
  const existing = revealTimers.get(code);
  if (existing) clearTimeout(existing);

  const timer = setTimeout(() => {
    revealTimers.delete(code);
    const room = rooms.get(code);
    if (!room) return;
    if (finalizeReveal(room)) {
      broadcastRoom(code);
    }
  }, REVEAL_DURATION_MS);

  revealTimers.set(code, timer);
}

function clearRevealTimer(code: string): void {
  const existing = revealTimers.get(code);
  if (existing) {
    clearTimeout(existing);
    revealTimers.delete(code);
  }
}

function clearPickTimer(code: string): void {
  const existing = pickTimers.get(code);
  if (existing) {
    clearTimeout(existing);
    pickTimers.delete(code);
  }
}

function schedulePickTimeout(code: string): void {
  clearPickTimer(code);
  const timer = setTimeout(() => {
    pickTimers.delete(code);
    const room = rooms.get(code);
    if (!room) return;
    if (expirePickingPhase(room)) {
      broadcastRoom(code);
      scheduleRevealFinish(code);
    }
  }, PICK_TIMEOUT_MS);
  pickTimers.set(code, timer);
}

setInterval(() => {
  const cutoff = Date.now() - ROOM_TTL_MS;
  for (const [code, room] of rooms.entries()) {
    if (room.updatedAt < cutoff) {
      clearRevealTimer(code);
      clearPickTimer(code);
      rooms.delete(code);
    }
  }
}, 10 * 60 * 1000).unref();

async function startServer(): Promise<void> {
  const app = express();
  app.use(express.json());

  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, rooms: rooms.size });
  });

  app.get('/api/rooms/:code', (req, res) => {
    const code = normalizeRoomCode(String(req.params.code || ''));
    const room = rooms.get(code);
    if (!room) {
      res.status(404).json({ ok: false, error: 'Room not found. Check the code and try again.' });
      return;
    }
    res.json({
      ok: true,
      code: room.code,
      teamCount: room.teamCount,
      status: room.status,
      claimedCount: room.teams.filter((t) => t.clientId !== null).length,
    });
  });

  const server = http.createServer(app);
  const wss = new WebSocketServer({ server, path: '/ws' });

  wss.on('connection', (ws) => {
    socketClients.set(ws, { ws, clientId: '', roomCode: null });

    ws.on('message', (raw) => {
      let msg: Record<string, unknown>;
      try {
        msg = JSON.parse(String(raw)) as Record<string, unknown>;
      } catch {
        sendJson(ws, { type: 'room:error', error: 'Invalid message format.' });
        return;
      }

      const type = String(msg.type || '');
      const clientId = String(msg.clientId || '').trim().slice(0, 64);
      const meta = socketClients.get(ws);
      if (!meta) return;

      if (!clientId) {
        sendJson(ws, { type: 'room:error', error: 'Missing client identifier.' });
        return;
      }
      meta.clientId = clientId;

      if (type === 'ping') {
        sendJson(ws, { type: 'pong' });
        return;
      }

      if (type === 'room:create') {
        const teamCount = Number(msg.teamCount);
        if (![2, 3, 4].includes(teamCount)) {
          sendJson(ws, { type: 'room:error', error: 'Choose 2, 3, or 4 teams for multiplayer.' });
          return;
        }
        const code = generateUniqueRoomCode();
        const room = createRoomState(teamCount, clientId, code);
        if (typeof msg.teamName === 'string' && msg.teamName.trim()) {
          renameOwnTeam(room, clientId, msg.teamName);
        }
        if (typeof msg.characterEmoji === 'string') {
          changeOwnCharacter(room, clientId, msg.characterEmoji);
        }
        rooms.set(code, room);
        meta.roomCode = code;
        broadcastRoom(code);
        return;
      }

      if (type === 'room:join') {
        const code = normalizeRoomCode(String(msg.code || ''));
        const room = rooms.get(code);
        if (!room) {
          sendJson(ws, { type: 'room:error', error: `Room "${code || '?'}" was not found.` });
          return;
        }
        const slotIndex =
          typeof msg.slotIndex === 'number' && Number.isInteger(msg.slotIndex)
            ? msg.slotIndex
            : undefined;
        const customName = typeof msg.teamName === 'string' ? msg.teamName : undefined;

        const res = joinTeamSlot(room, clientId, slotIndex, customName);
        if (!res.ok) {
          if (room.status !== 'lobby') {
            meta.roomCode = code;
            sendJson(ws, { type: 'room:error', error: res.error });
            sendJson(ws, {
              type: 'room:state',
              room: serializeRoomForClient(room, clientId),
            });
            return;
          }
          sendJson(ws, { type: 'room:error', error: res.error });
          return;
        }
        meta.roomCode = code;
        broadcastRoom(code);
        return;
      }

      if (type === 'room:leave') {
        const code = normalizeRoomCode(String(msg.code || meta.roomCode || ''));
        meta.roomCode = null;
        const room = rooms.get(code);
        if (room) {
          disconnectClient(room, clientId);
          broadcastRoom(code);
        }
        return;
      }

      const code = normalizeRoomCode(String(msg.code || meta.roomCode || ''));
      const room = rooms.get(code);
      if (!room) {
        sendJson(ws, { type: 'room:error', error: 'Room session expired or does not exist.' });
        return;
      }
      meta.roomCode = code;

      if (type === 'room:sync') {
        reconnectClient(room, clientId);
        broadcastRoom(code);
        return;
      }

      if (type === 'room:rename') {
        const res = renameOwnTeam(room, clientId, String(msg.name || ''));
        if (!res.ok) {
          sendJson(ws, { type: 'room:error', error: res.error });
          return;
        }
        broadcastRoom(code);
        return;
      }

      if (type === 'room:character') {
        const res = changeOwnCharacter(room, clientId, String(msg.emoji || ''));
        if (!res.ok) {
          sendJson(ws, { type: 'room:error', error: res.error });
          return;
        }
        broadcastRoom(code);
        return;
      }

      if (type === 'room:start') {
        const res = startMultiplayerRace(room, clientId);
        if (!res.ok) {
          sendJson(ws, { type: 'room:error', error: res.error });
          return;
        }
        clearRevealTimer(code);
        schedulePickTimeout(code);
        broadcastRoom(code);
        return;
      }

      if (type === 'room:pick') {
        const cupIndex = Number(msg.cupIndex);
        const res = selectCupPick(room, clientId, cupIndex);
        if (!res.ok) {
          sendJson(ws, { type: 'room:error', error: res.error });
          return;
        }
        broadcastRoom(code);
        return;
      }

      if (type === 'room:lock') {
        const res = lockInTeamPick(room, clientId);
        if (!res.ok) {
          sendJson(ws, { type: 'room:error', error: res.error });
          return;
        }
        if (res.everyoneLocked && room.status === 'revealing') {
          clearPickTimer(code);
          broadcastRoom(code);
          scheduleRevealFinish(code);
        } else {
          broadcastRoom(code);
        }
        return;
      }

      if (type === 'room:force_reveal') {
        const res = forceRevealConnectedTeams(room, clientId);
        if (!res.ok) {
          sendJson(ws, { type: 'room:error', error: res.error });
          return;
        }
        if (room.status === 'revealing') {
          clearPickTimer(code);
          broadcastRoom(code);
          scheduleRevealFinish(code);
        } else {
          broadcastRoom(code);
        }
        return;
      }

      if (type === 'room:next') {
        const res = advanceToNextRound(room, clientId);
        if (!res.ok) {
          sendJson(ws, { type: 'room:error', error: res.error });
          return;
        }
        if (room.status === 'picking') {
          schedulePickTimeout(code);
        } else {
          clearPickTimer(code);
        }
        broadcastRoom(code);
        return;
      }

      if (type === 'room:view_results') {
        const res = markTeamViewedResults(room, clientId);
        if (!res.ok) {
          sendJson(ws, { type: 'room:error', error: res.error });
          return;
        }
        broadcastRoom(code);
        return;
      }

      if (type === 'room:restart') {
        clearRevealTimer(code);
        clearPickTimer(code);
        const res = resetRoomForRematch(room, clientId);
        if (!res.ok) {
          sendJson(ws, { type: 'room:error', error: res.error });
          return;
        }
        broadcastRoom(code);
      }
    });

    ws.on('close', () => {
      const meta = socketClients.get(ws);
      socketClients.delete(ws);
      if (meta && meta.roomCode && meta.clientId) {
        const room = rooms.get(meta.roomCode);
        if (room) {
          disconnectClient(room, meta.clientId);
          broadcastRoom(meta.roomCode);
        }
      }
    });
  });

  if (process.env.NODE_ENV === 'production') {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      const indexFile = path.join(distDir, 'index.html');
      if (fs.existsSync(indexFile)) {
        res.sendFile(indexFile);
      } else {
        res.status(404).send('Build output not found. Run npm run build first.');
      }
    });
  } else {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  }

  server.listen(PORT, '0.0.0.0', () => {
    console.log(`Fizz Race server listening on http://0.0.0.0:${PORT}`);
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
