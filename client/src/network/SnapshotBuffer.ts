import type { PlayerState } from '@multi-fps/shared';

interface TimedSnapshot {
  time: number;
  players: PlayerState[];
}

const MAX_BUFFER_AGE_MS = 1000;

function lerp(a: number, b: number, t: number): number {
  return a + (b - a) * t;
}

function interpolatePlayerState(older: PlayerState | undefined, newer: PlayerState, t: number): PlayerState {
  if (!older) return newer; // just joined -- nothing to interpolate from yet, show it as-is
  return {
    id: newer.id,
    name: newer.name,
    position: {
      x: lerp(older.position.x, newer.position.x, t),
      y: lerp(older.position.y, newer.position.y, t),
      z: lerp(older.position.z, newer.position.z, t),
    },
    // Yaw is never angle-wrapped anywhere in this codebase (it accumulates
    // unbounded in radians -- see PointerLookController), so consecutive
    // snapshots are always numerically close and a plain lerp is safe. If
    // yaw is ever normalized to [-pi, pi], this needs shortest-path
    // interpolation instead, or it'll spin the wrong way across the wrap.
    yaw: lerp(older.yaw, newer.yaw, t),
    velocity: newer.velocity,
    onGround: newer.onGround,
    health: newer.health,
    alive: newer.alive,
    score: newer.score,
    activeWeapon: newer.activeWeapon,
    characterType: newer.characterType,
    team: newer.team,
    abilityChargeRatio: lerp(older.abilityChargeRatio, newer.abilityChargeRatio, t),
    abilityActive: newer.abilityActive,
  };
}

/**
 * Buffers received snapshots by client arrival time so remote players can
 * be rendered at a small fixed delay behind "now" (§7.3), interpolated
 * between two real samples instead of snapped to the latest one. Holds at
 * the nearest edge rather than extrapolating when the requested time falls
 * outside the buffered range (e.g. right after connecting, or a stall).
 */
export class SnapshotBuffer {
  private readonly entries: TimedSnapshot[] = [];

  push(players: PlayerState[], time: number): void {
    this.entries.push({ time, players });
    const cutoff = time - MAX_BUFFER_AGE_MS;
    while (this.entries.length > 0 && (this.entries[0]?.time ?? Infinity) < cutoff) {
      this.entries.shift();
    }
  }

  sample(renderTime: number): PlayerState[] {
    const first = this.entries[0];
    const last = this.entries.at(-1);
    if (!first || !last) return [];
    if (this.entries.length === 1 || renderTime <= first.time) return first.players;
    if (renderTime >= last.time) return last.players;

    for (let i = 0; i < this.entries.length - 1; i++) {
      const older = this.entries[i];
      const newer = this.entries[i + 1];
      if (!older || !newer) continue;
      if (renderTime < older.time || renderTime > newer.time) continue;

      const span = newer.time - older.time;
      const t = span > 0 ? (renderTime - older.time) / span : 1;
      const olderById = new Map(older.players.map((p) => [p.id, p]));
      return newer.players.map((p) => interpolatePlayerState(olderById.get(p.id), p, t));
    }

    return last.players;
  }
}
