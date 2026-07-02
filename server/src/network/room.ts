import { randomUUID } from 'node:crypto';
import { WebSocketServer, type WebSocket } from 'ws';
import {
  MAX_PLAYERS,
  TICK_INTERVAL_MS,
  TICK_RATE,
  encodeMessage,
  parseClientMessage,
  type ServerMessage,
} from '@multi-fps/shared';
import { World } from '../core/World.js';
import { startTickLoop } from '../core/tickLoop.js';
import { chaosSend, loadChaosConfig } from './chaos.js';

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
  const chaos = loadChaosConfig();

  // Spawn default AI Bots
  const difficulties: ('easy' | 'medium' | 'hard' | 'nightmare')[] = ['easy', 'medium', 'hard', 'nightmare'];
  const personalities: ('aggressive' | 'defensive' | 'sniper' | 'flanker')[] = ['aggressive', 'defensive', 'sniper', 'flanker'];

  for (let i = 0; i < 6; i++) {
    const botId = `bot-${i + 1}`;
    const name = `TDM-Bot-${i + 1}`;
    const diff = difficulties[i % difficulties.length]!;
    const pers = personalities[i % personalities.length]!;
    const charType = i % 5; // cycle through character archetypes
    world.addBot(botId, name, diff, pers, charType);
  }

  // One-shot lifecycle messages (welcome/playerJoined/playerLeft/disconnected)
  // are never subject to simulated loss -- see chaosSend's doc comment.
  function send(socket: WebSocket, message: ServerMessage, applyLoss = true): void {
    chaosSend(socket, encodeMessage(message), chaos, applyLoss);
  }

  function broadcast(message: ServerMessage, excludeId?: string, applyLoss = true): void {
    for (const connection of connections.values()) {
      if (connection.id === excludeId) continue;
      send(connection.socket, message, applyLoss);
    }
  }

  wss.on('connection', (socket: WebSocket) => {
    if (connections.size >= MAX_PLAYERS) {
      send(socket, { t: 'disconnected', reason: 'full' }, false);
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
        const player = world.addPlayer(id, name, message.characterType);

        console.log(`[room] ${name} joined (${id}) -- ${connections.size}/${MAX_PLAYERS}`);

        send(
          socket,
          {
            t: 'welcome',
            playerId: id,
            tickRate: TICK_RATE,
            mapId: world.mapId,
            players: world.getPlayerStates(),
            matchPhase: world.matchPhase,
            matchTimer: world.matchTimer,
            redScore: world.redScore,
            blueScore: world.blueScore,
          },
          false,
        );
        broadcast({ t: 'playerJoined', player }, id, false);
        return;
      }

      if (message.t === 'input' && connection.joined) {
        world.queueInput(id, message);
      }

      if (message.t === 'configureLobby') {
        world.configureBots(message.botCount, message.difficulty);
      }
    });

    socket.on('close', () => {
      connections.delete(id);
      if (connection.joined) {
        world.removePlayer(id);
        broadcast({ t: 'playerLeft', playerId: id }, undefined, false);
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
    if (chaos.delayMs || chaos.jitterMs || chaos.lossRate) {
      console.log(
        `[room] chaos enabled: delay=${chaos.delayMs}ms jitter=${chaos.jitterMs}ms loss=${chaos.lossRate}`,
      );
    }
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
        matchPhase: world.matchPhase,
        matchTimer: world.matchTimer,
        redScore: world.redScore,
        blueScore: world.blueScore,
      });
    }
  });

  return wss;
}
