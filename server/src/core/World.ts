import {
  ARENA_MAP,
  EYE_HEIGHT,
  RIFLE,
  computeAimDirection,
  stepPlayerPhysics,
  type GameEvent,
  type InputCommand,
  type PlayerPhysicsState,
  type PlayerState,
} from '@multi-fps/shared';
import { resolveHitscan } from '../game/hitscan.js';

interface ServerPlayer {
  id: string;
  name: string;
  physics: PlayerPhysicsState;
  pitch: number;
  health: number;
  lastFireTime: number; // ms, deterministic tick-based clock (see Room)
  pendingInputs: InputCommand[];
  lastQueuedSeq: number;
  lastProcessedInputSeq: number;
}

const NEUTRAL_INPUT = { moveX: 0, moveZ: 0, jump: false, sprint: false };
const STARTING_HEALTH = 100;

function toPlayerState(player: ServerPlayer): PlayerState {
  return {
    id: player.id,
    name: player.name,
    position: player.physics.position,
    velocity: player.physics.velocity,
    yaw: player.physics.yaw,
    onGround: player.physics.onGround,
    health: player.health,
  };
}

/**
 * Authoritative game state: every connected player's physics + combat
 * state, driven entirely by shared, framework-free logic (stepPlayerPhysics
 * for movement, resolveHitscan for shooting) -- the same functions the
 * client uses for prediction/cosmetics, so results agree by construction.
 * No networking concerns live here.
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
      pitch: 0,
      health: STARTING_HEALTH,
      lastFireTime: -Infinity,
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
   * Advances every player by one fixed tick and resolves any fire inputs.
   * Movement runs first for *all* players, then fire is resolved against
   * everyone's now-current position -- so hit results don't depend on
   * player iteration order (no "whoever gets processed first" advantage).
   *
   * Per player, movement consumes only the most recently queued input --
   * intermediate inputs in the same window are superseded. This is a
   * deliberate simplification (see docs/ARCHITECTURE.md §10); client-side
   * reconciliation (M4) tolerates the resulting small timing differences.
   *
   * `nowMs` is the deterministic tick-based clock (tick index * interval),
   * not wall-clock time, so fire-rate limiting isn't affected by server
   * jitter.
   */
  tick(dt: number, nowMs: number): GameEvent[] {
    const firing: ServerPlayer[] = [];

    for (const player of this.players.values()) {
      const input = player.pendingInputs.at(-1);
      player.pendingInputs = [];

      if (input) {
        player.physics.yaw = input.yaw;
        player.pitch = input.pitch;
        player.lastProcessedInputSeq = input.seq;
        if (input.fire) firing.push(player);
      }

      const movement = input
        ? { moveX: input.moveX, moveZ: input.moveZ, jump: input.jump, sprint: input.sprint }
        : NEUTRAL_INPUT;
      player.physics = stepPlayerPhysics(player.physics, movement, dt, ARENA_MAP);
    }

    const events: GameEvent[] = [];
    for (const player of firing) {
      if (nowMs - player.lastFireTime < RIFLE.fireIntervalMs) continue;
      player.lastFireTime = nowMs;
      events.push(this.resolveFire(player));
    }
    return events;
  }

  private resolveFire(shooter: ServerPlayer): GameEvent {
    const origin = {
      x: shooter.physics.position.x,
      y: shooter.physics.position.y + EYE_HEIGHT,
      z: shooter.physics.position.z,
    };
    const dir = computeAimDirection(shooter.physics.yaw, shooter.pitch);
    const targets = [...this.players.values()]
      .filter((p) => p.id !== shooter.id)
      .map((p) => ({ id: p.id, position: p.physics.position }));

    const result = resolveHitscan(origin, dir, targets, ARENA_MAP, RIFLE.range);

    let damage: number | undefined;
    if (result.targetId) {
      const target = this.players.get(result.targetId);
      if (target) {
        target.health = Math.max(0, target.health - RIFLE.damage);
        damage = RIFLE.damage;
      }
    }

    return {
      type: 'shot',
      shooterId: shooter.id,
      origin,
      hitPoint: result.hitPoint,
      targetId: result.targetId,
      damage,
    };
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
