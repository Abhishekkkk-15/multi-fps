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
  roomId: string | null;
}

interface GameRoom {
  roomId: string;
  world: World;
  connections: Map<string, Connection>;
}

/** Wires WebSocket connection lifecycle to multi-room worlds and drives separate tick updates. */
export function createRoom(port: number): WebSocketServer {
  const wss = new WebSocketServer({ port });
  const rooms = new Map<string, GameRoom>();
  const chaos = loadChaosConfig();

  // One-shot lifecycle messages
  function send(socket: WebSocket, message: ServerMessage, applyLoss = true): void {
    chaosSend(socket, encodeMessage(message), chaos, applyLoss);
  }

  function roomBroadcast(room: GameRoom, message: ServerMessage, excludeId?: string): void {
    for (const connection of room.connections.values()) {
      if (connection.id === excludeId) continue;
      send(connection.socket, message, false);
    }
  }

  wss.on('connection', (socket: WebSocket) => {
    const id = randomUUID();
    const connection: Connection = { id, socket, joined: false, roomId: null };

    socket.on('message', (data) => {
      const message = parseClientMessage(data.toString());
      if (!message) return;

      // Handle Room Creation
      if (message.t === 'createRoom') {
        const rId = message.roomId.trim().toLowerCase();
        if (!rId) {
          send(socket, { t: 'disconnected', reason: 'Invalid Room ID' }, false);
          socket.close();
          return;
        }
        if (rooms.has(rId)) {
          send(socket, { t: 'disconnected', reason: 'Room already exists' }, false);
          socket.close();
          return;
        }

        const world = new World();
        world.configureBots(message.botCount, message.difficulty);

        const newRoom: GameRoom = {
          roomId: rId,
          world,
          connections: new Map(),
        };
        rooms.set(rId, newRoom);
        console.log(`[room] Room created: "${rId}" (bots=${message.botCount}, diff=${message.difficulty})`);
        
        // Notify client room was successfully created
        send(socket, { t: 'disconnected', reason: 'Room Created' }, false);
        socket.close();
        return;
      }

      // Handle Room Joining
      if (message.t === 'joinRoom') {
        if (connection.joined) return;
        const rId = message.roomId.trim().toLowerCase();
        const room = rooms.get(rId);

        if (!room) {
          send(socket, { t: 'disconnected', reason: 'Room does not exist' }, false);
          socket.close();
          return;
        }

        if (room.connections.size >= MAX_PLAYERS) {
          send(socket, { t: 'disconnected', reason: 'Room is full' }, false);
          socket.close();
          return;
        }

        connection.roomId = rId;
        connection.joined = true;
        room.connections.set(id, connection);

        const name = message.name.trim().slice(0, 24) || 'Player';
        const player = room.world.addPlayer(id, name, message.characterType);

        console.log(`[room] ${name} joined room "${rId}" (${id}) -- ${room.connections.size}/${MAX_PLAYERS}`);

        send(
          socket,
          {
            t: 'welcome',
            playerId: id,
            tickRate: TICK_RATE,
            mapId: room.world.mapId,
            players: room.world.getPlayerStates(),
            matchPhase: room.world.matchPhase,
            matchTimer: room.world.matchTimer,
            redScore: room.world.redScore,
            blueScore: room.world.blueScore,
          },
          false,
        );

        roomBroadcast(room, { t: 'playerJoined', player }, id);
        return;
      }

      // Route simulation input commands to correct room world
      if (message.t === 'input' && connection.joined && connection.roomId) {
        const room = rooms.get(connection.roomId);
        if (room) {
          room.world.queueInput(id, message);
        }
      }
    });

    socket.on('close', () => {
      if (connection.joined && connection.roomId) {
        const room = rooms.get(connection.roomId);
        if (room) {
          room.connections.delete(id);
          room.world.removePlayer(id);
          roomBroadcast(room, { t: 'playerLeft', playerId: id });
          console.log(`[room] player left room "${connection.roomId}" (${id}) -- ${room.connections.size}/${MAX_PLAYERS}`);
          
          // Clean up empty rooms to prevent memory leaks
          if (room.connections.size === 0) {
            rooms.delete(connection.roomId);
            console.log(`[room] Destroyed empty room: "${connection.roomId}"`);
          }
        }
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

  // Ticks every active room separately
  startTickLoop(TICK_RATE, (dt, tick) => {
    for (const room of rooms.values()) {
      const world = room.world;
      const events = world.tick(dt, tick * TICK_INTERVAL_MS);
      const players = world.getPlayerStates();
      for (const connection of room.connections.values()) {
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
    }
  });

  return wss;
}
