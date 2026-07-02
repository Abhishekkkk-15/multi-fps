import {
  ARENA_MAP,
  stepPlayerPhysics,
  type InputCommand,
  type PlayerPhysicsState,
  type PlayerState,
} from '@multi-fps/shared';

interface ServerPlayer {
  id: string;
  name: string;
  physics: PlayerPhysicsState;
  pendingInputs: InputCommand[];
  lastQueuedSeq: number;
  lastProcessedInputSeq: number;
}

const NEUTRAL_INPUT = { moveX: 0, moveZ: 0, jump: false, sprint: false };

function toPlayerState(player: ServerPlayer): PlayerState {
  return {
    id: player.id,
    name: player.name,
    position: player.physics.position,
    velocity: player.physics.velocity,
    yaw: player.physics.yaw,
    onGround: player.physics.onGround,
  };
}

/**
 * Authoritative game state: every connected player's physics state, driven
 * entirely by the shared `stepPlayerPhysics` -- the same function the
 * client uses locally (M1/M2) and for prediction (M4), so results agree by
 * construction. No networking concerns live here.
 */
export class World {
  private readonly players = new Map<string, ServerPlayer>();
  private nextSpawnIndex = 0;

  addPlayer(id: string, name: string): PlayerState {
    const spawn = ARENA_MAP.spawnPoints[this.nextSpawnIndex % ARENA_MAP.spawnPoints.length] ?? {
      x: 0,
      y: 0,
      z: 0,
    };
    this.nextSpawnIndex += 1;

    const physics: PlayerPhysicsState = {
      position: { ...spawn },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: 0,
      onGround: true,
    };
    const player: ServerPlayer = {
      id,
      name,
      physics,
      pendingInputs: [],
      lastQueuedSeq: 0,
      lastProcessedInputSeq: 0,
    };
    this.players.set(id, player);

    return toPlayerState(player);
  }

  removePlayer(id: string): void {
    this.players.delete(id);
  }

  queueInput(id: string, input: InputCommand): void {
    const player = this.players.get(id);
    if (!player) return;
    if (input.seq <= player.lastQueuedSeq) return; // stale, duplicate, or out-of-order
    player.lastQueuedSeq = input.seq;
    player.pendingInputs.push(input);
  }

  /**
   * Advances every player by one fixed tick. Per player, consumes only the
   * most recently queued input -- intermediate inputs received in the same
   * window are superseded. This is a deliberate simplification (movement
   * intent rarely changes frame-to-frame); client-side reconciliation (M4)
   * tolerates the resulting small client/server timing differences by
   * design (see docs/ARCHITECTURE.md §10) rather than requiring the server
   * to replay every individual input.
   */
  tick(dt: number): void {
    for (const player of this.players.values()) {
      const input = player.pendingInputs.at(-1);
      player.pendingInputs = [];

      if (input) {
        player.physics.yaw = input.yaw;
        player.lastProcessedInputSeq = input.seq;
      }

      const movement = input
        ? { moveX: input.moveX, moveZ: input.moveZ, jump: input.jump, sprint: input.sprint }
        : NEUTRAL_INPUT;
      player.physics = stepPlayerPhysics(player.physics, movement, dt, ARENA_MAP);
    }
  }

  getPlayerState(id: string): PlayerState | undefined {
    const player = this.players.get(id);
    return player ? toPlayerState(player) : undefined;
  }

  getPlayerStates(): PlayerState[] {
    return [...this.players.values()].map(toPlayerState);
  }

  getLastProcessedInputSeq(id: string): number {
    return this.players.get(id)?.lastProcessedInputSeq ?? 0;
  }

  get playerCount(): number {
    return this.players.size;
  }
}
