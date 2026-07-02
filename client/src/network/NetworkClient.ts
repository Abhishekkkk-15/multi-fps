import {
  encodeMessage,
  parseServerMessage,
  type ClientMessage,
  type InputCommand,
  type PlayerState,
  type ServerMessage,
} from '@multi-fps/shared';

/**
 * Thin WebSocket wrapper: sends join/input, decodes server messages into
 * plain state the rest of the client reads. No prediction/interpolation
 * here yet (M4/M5) -- `players` always holds the latest raw snapshot.
 */
export class NetworkClient {
  playerId: string | null = null;
  tickRate = 30;
  lastProcessedInputSeq = 0;
  readonly players = new Map<string, PlayerState>();

  private readonly socket: WebSocket;
  private seq = 0;

  constructor(url: string, name: string) {
    this.socket = new WebSocket(url);
    this.socket.addEventListener('open', () => this.send({ t: 'join', name }));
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

  sendInput(command: Omit<InputCommand, 'seq'>): void {
    this.seq += 1;
    this.send({ t: 'input', seq: this.seq, ...command });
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
        this.players.clear();
        for (const player of message.players) this.players.set(player.id, player);
        console.log(
          `[net] connected as ${message.playerId} (map=${message.mapId}, tick=${message.tickRate}Hz)`,
        );
        break;
      case 'snapshot':
        this.lastProcessedInputSeq = message.lastProcessedInputSeq;
        this.players.clear();
        for (const player of message.players) this.players.set(player.id, player);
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
