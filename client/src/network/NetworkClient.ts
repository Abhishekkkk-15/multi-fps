import {
  encodeMessage,
  parseServerMessage,
  type ClientMessage,
  type GameEvent,
  type InputCommand,
  type PlayerState,
  type ServerMessage,
} from '@multi-fps/shared';
import { SnapshotBuffer } from './SnapshotBuffer';

/**
 * Thin WebSocket wrapper: sends join/input, decodes server messages into
 * plain state the rest of the client reads.
 *
 * `players` always holds the *latest* raw snapshot -- used only for the
 * local player's reconciliation (PredictedPlayer), which needs the
 * freshest data available, not delayed data.
 *
 * `snapshotBuffer` holds recent snapshots timestamped by arrival, for
 * rendering *remote* players interpolated at a small delay behind "now"
 * (M5) -- see docs/ARCHITECTURE.md §7.3.
 *
 * `snapshotVersion` increments on every welcome/snapshot so callers
 * (PredictedPlayer's reconciliation) can detect "a new authoritative
 * sample just arrived" without polling message contents.
 *
 * `latestEvents` holds only the most recent snapshot's events (not
 * accumulated) -- callers that gate on snapshotVersion changing will
 * naturally process each batch exactly once (M6, e.g. spawning tracers).
 */
export class NetworkClient {
  playerId: string | null = null;
  tickRate = 30;
  mapId = '';
  lastProcessedInputSeq = 0;
  snapshotVersion = 0;
  latestEvents: GameEvent[] = [];
  
  // Match state exposures
  matchPhase: 'lobby' | 'playing' | 'victory' = 'lobby';
  matchTimer = 0;
  redScore = 0;
  blueScore = 0;

  readonly players = new Map<string, PlayerState>();
  readonly snapshotBuffer = new SnapshotBuffer();

  private readonly socket: WebSocket;

  constructor(url: string, name: string, characterType: number, botCount = 6, botDifficulty = 'balanced') {
    this.socket = new WebSocket(url);
    this.socket.addEventListener('open', () => {
      this.send({
        t: 'configureLobby',
        botCount,
        difficulty: botDifficulty as any
      });
      this.send({ t: 'join', name, characterType });
    });
    this.socket.addEventListener('message', (event) => {
      const message = parseServerMessage(String(event.data));
      if (message) this.handleMessage(message);
    });
    this.socket.addEventListener('close', () => {
      console.log('[net] disconnected from server');
    });
    this.socket.addEventListener('error', (event) => {
      console.error('[net] connection error', event);
    });
  }

  /** Sequencing is owned by the caller (PredictedPlayer) since prediction needs to know each seq to buffer it. */
  sendInput(command: InputCommand): void {
    this.send({ t: 'input', ...command });
  }

  private send(message: ClientMessage): void {
    if (this.socket.readyState === WebSocket.OPEN) {
      this.socket.send(encodeMessage(message));
    }
  }

  private handleMessage(message: ServerMessage): void {
    switch (message.t) {
      case 'welcome':
        this.playerId = message.playerId;
        this.tickRate = message.tickRate;
        this.mapId = message.mapId;
        this.matchPhase = message.matchPhase;
        this.matchTimer = message.matchTimer;
        this.redScore = message.redScore;
        this.blueScore = message.blueScore;
        this.players.clear();
        for (const player of message.players) this.players.set(player.id, player);
        this.snapshotBuffer.push(message.players, performance.now());
        this.snapshotVersion += 1;
        console.log(
          `[net] connected as ${message.playerId} (map=${message.mapId}, tick=${message.tickRate}Hz)`,
        );
        break;
      case 'snapshot':
        this.lastProcessedInputSeq = message.lastProcessedInputSeq;
        this.matchPhase = message.matchPhase;
        this.matchTimer = message.matchTimer;
        this.redScore = message.redScore;
        this.blueScore = message.blueScore;
        this.players.clear();
        for (const player of message.players) this.players.set(player.id, player);
        this.snapshotBuffer.push(message.players, performance.now());
        this.latestEvents = message.events;
        this.snapshotVersion += 1;
        break;
      case 'playerJoined':
        this.players.set(message.player.id, message.player);
        break;
      case 'playerLeft':
        this.players.delete(message.playerId);
        break;
      case 'disconnected':
        console.warn(`[net] server closed the connection: ${message.reason}`);
        break;
    }
  }
}
