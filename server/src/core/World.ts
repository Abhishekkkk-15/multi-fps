import {
  ARENA_MAP,
  EYE_HEIGHT,
  MAX_HEALTH,
  RESPAWN_DELAY_MS,
  RIFLE,
  computeAimDirection,
  stepPlayerPhysics,
  type GameEvent,
  type InputCommand,
  type PlayerPhysicsState,
  type PlayerState,
  type Vector3Like,
} from '@multi-fps/shared';
import { resolveHitscan } from '../game/hitscan.js';

interface ServerPlayer {
  id: string;
  name: string;
  physics: PlayerPhysicsState;
  pitch: number;
  health: number;
  alive: boolean;
  score: number;
  respawnAt: number; // ms, tick-based clock -- only meaningful while dead
  lastFireTime: number; // ms, deterministic tick-based clock (see Room)
  pendingInputs: InputCommand[];
  lastQueuedSeq: number;
  lastProcessedInputSeq: number;
}

const NEUTRAL_INPUT = { moveX: 0, moveZ: 0, jump: false, sprint: false };
const DEFAULT_SPAWN: Vector3Like = { x: 0, y: 0, z: 0 };

function toPlayerState(player: ServerPlayer): PlayerState {
  return {
    id: player.id,
    name: player.name,
    position: player.physics.position,
    velocity: player.physics.velocity,
    yaw: player.physics.yaw,
    onGround: player.physics.onGround,
    health: player.health,
    alive: player.alive,
    score: player.score,
  };
}

function distance(a: Vector3Like, b: Vector3Like): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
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
    const physics: PlayerPhysicsState = {
      position: { x: 0, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: 0,
      onGround: true,
    };
    const player: ServerPlayer = {
      id,
      name,
      physics,
      pitch: 0,
      health: MAX_HEALTH,
      alive: true,
      score: 0,
      respawnAt: 0,
      lastFireTime: -Infinity,
      pendingInputs: [],
      lastQueuedSeq: 0,
      lastProcessedInputSeq: 0,
    };
    physics.position = { ...this.pickSpawnPoint(id) };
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
   * Advances every player by one fixed tick, respawns anyone whose timer
   * has elapsed, and resolves any fire inputs. Movement runs first for
   * *all* alive players, then fire is resolved against everyone's
   * now-current position -- so hit results don't depend on player
   * iteration order (no "whoever gets processed first" advantage).
   *
   * A dead player is skipped entirely here (no movement, can't fire) --
   * "non-simulated" per the design, not just zero-velocity.
   *
   * Per player, movement consumes only the most recently queued input --
   * intermediate inputs in the same window are superseded. This is a
   * deliberate simplification (see docs/ARCHITECTURE.md §10); client-side
   * reconciliation (M4) tolerates the resulting small timing differences.
   *
   * `nowMs` is the deterministic tick-based clock (tick index * interval),
   * not wall-clock time, so fire-rate/respawn timing isn't affected by
   * server jitter.
   */
  tick(dt: number, nowMs: number): GameEvent[] {
    const events: GameEvent[] = [];
    const firing: ServerPlayer[] = [];

    for (const player of this.players.values()) {
      if (!player.alive && nowMs >= player.respawnAt) {
        this.respawn(player);
        events.push({ type: 'respawn', playerId: player.id, position: { ...player.physics.position } });
      }

      if (!player.alive) {
        player.pendingInputs = [];
        continue;
      }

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

    for (const player of firing) {
      if (nowMs - player.lastFireTime < RIFLE.fireIntervalMs) continue;
      player.lastFireTime = nowMs;
      events.push(...this.resolveFire(player, nowMs));
    }
    return events;
  }

  private resolveFire(shooter: ServerPlayer, nowMs: number): GameEvent[] {
    const origin = {
      x: shooter.physics.position.x,
      y: shooter.physics.position.y + EYE_HEIGHT,
      z: shooter.physics.position.z,
    };
    const dir = computeAimDirection(shooter.physics.yaw, shooter.pitch);
    const targets = [...this.players.values()]
      .filter((p) => p.id !== shooter.id && p.alive) // dead players aren't valid targets
      .map((p) => ({ id: p.id, position: p.physics.position }));

    const result = resolveHitscan(origin, dir, targets, ARENA_MAP, RIFLE.range);

    const events: GameEvent[] = [];
    let damage: number | undefined;
    let target: ServerPlayer | undefined;
    if (result.targetId) {
      target = this.players.get(result.targetId);
      if (target) {
        target.health = Math.max(0, target.health - RIFLE.damage);
        damage = RIFLE.damage;
      }
    }

    events.push({
      type: 'shot',
      shooterId: shooter.id,
      origin,
      hitPoint: result.hitPoint,
      targetId: result.targetId,
      damage,
    });

    if (target && target.health <= 0) {
      target.alive = false;
      target.respawnAt = nowMs + RESPAWN_DELAY_MS;
      shooter.score += 1;
      events.push({ type: 'death', victimId: target.id, killerId: shooter.id });
    }

    return events;
  }

  private respawn(player: ServerPlayer): void {
    player.physics = {
      position: { ...this.pickSpawnPoint(player.id) },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: player.physics.yaw,
      onGround: true,
    };
    player.health = MAX_HEALTH;
    player.alive = true;
  }

  /**
   * Picks the spawn point farthest (by min-distance) from every other
   * currently-alive player, to avoid spawning next to whoever might still
   * be nearby -- "avoiding immediate re-death where reasonably possible".
   * Falls back to simple round-robin when there's no one to avoid (e.g.
   * the first player to join an empty room).
   */
  private pickSpawnPoint(excludeId: string): Vector3Like {
    const enemies = [...this.players.values()].filter((p) => p.id !== excludeId && p.alive);
    if (enemies.length === 0) {
      const spawn = ARENA_MAP.spawnPoints[this.nextSpawnIndex % ARENA_MAP.spawnPoints.length] ?? DEFAULT_SPAWN;
      this.nextSpawnIndex += 1;
      return spawn;
    }

    let best = ARENA_MAP.spawnPoints[0] ?? DEFAULT_SPAWN;
    let bestMinDistance = -Infinity;
    for (const candidate of ARENA_MAP.spawnPoints) {
      const minDistance = Math.min(...enemies.map((enemy) => distance(candidate, enemy.physics.position)));
      if (minDistance > bestMinDistance) {
        bestMinDistance = minDistance;
        best = candidate;
      }
    }
    return best;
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
