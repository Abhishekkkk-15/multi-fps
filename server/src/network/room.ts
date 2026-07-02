import { randomUUID } from 'node:crypto';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  ARENA_MAP,
  MAX_PLAYERS,
  TICK_INTERVAL_MS,
  TICK_RATE,
  encodeMessage,
  parseClientMessage,
  type ServerMessage,
} from '@multi-fps/shared';
import { World } from '../core/World.js';
import { startTickLoop } from '../core/tickLoop.js';

interface Connection {
  id: string;
  socket: WebSocket;
  joined: boolean;
}

/** Wires WebSocket connection lifecycle to the authoritative World and drives the broadcast tick. */
export function createRoom(port: number): WebSocketServer {
  const wss = new WebSocketServer({ port });
  const world = new World();
  const connections = new Map<string, Connection>();

  function send(socket: WebSocket, message: ServerMessage): void {
    if (socket.readyState === socket.OPEN) socket.send(encodeMessage(message));
  }

  function broadcast(message: ServerMessage, excludeId?: string): void {
    for (const connection of connections.values()) {
      if (connection.id === excludeId) continue;
      send(connection.socket, message);
    }
  }

  wss.on('connection', (socket: WebSocket) => {
    if (connections.size >= MAX_PLAYERS) {
      send(socket, { t: 'disconnected', reason: 'full' });
      socket.close();
      return;
    }

    const id = randomUUID();
    const connection: Connection = { id, socket, joined: false };
    connections.set(id, connection);

    socket.on('message', (data) => {
      const message = parseClientMessage(data.toString());
      if (!message) return;

      if (message.t === 'join') {
        if (connection.joined) return; // ignore repeat joins
        connection.joined = true;
        const name = message.name.trim().slice(0, 24) || 'Player';
        const player = world.addPlayer(id, name);

        console.log(`[room] ${name} joined (${id}) -- ${connections.size}/${MAX_PLAYERS}`);

        send(socket, {
          t: 'welcome',
          playerId: id,
          tickRate: TICK_RATE,
          mapId: ARENA_MAP.id,
          players: world.getPlayerStates(),
        });
        broadcast({ t: 'playerJoined', player }, id);
        return;
      }

      if (message.t === 'input' && connection.joined) {
        world.queueInput(id, message);
      }
    });

    socket.on('close', () => {
      connections.delete(id);
      if (connection.joined) {
        world.removePlayer(id);
        broadcast({ t: 'playerLeft', playerId: id });
        console.log(`[room] player left (${id}) -- ${connections.size}/${MAX_PLAYERS}`);
      }
    });

    socket.on('error', (err) => {
      console.error('[room] socket error', err);
    });
  });

  wss.on('listening', () => {
    console.log(
      `[room] listening on ws://localhost:${port} (tick ${TICK_RATE}Hz, max ${MAX_PLAYERS} players)`,
    );
  });

  startTickLoop(TICK_RATE, (dt, tick) => {
    const events = world.tick(dt, tick * TICK_INTERVAL_MS);
    const players = world.getPlayerStates();
    for (const connection of connections.values()) {
      if (!connection.joined) continue;
      send(connection.socket, {
        t: 'snapshot',
        tick,
        lastProcessedInputSeq: world.getLastProcessedInputSeq(connection.id),
        players,
        events,
      });
    }
  });

  return wss;
}
