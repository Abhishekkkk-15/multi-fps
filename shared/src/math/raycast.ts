import type { BoxRegion } from '../types/map.js';
import type { Vector3Like } from '../types/index.js';

const EPSILON = 1e-9;

/** Ray-vs-AABB slab test. Returns the distance `t` to the nearest intersection, or null. */
export function raycastVsBox(origin: Vector3Like, dir: Vector3Like, box: BoxRegion): number | null {
  const bounds = {
    x: [box.center.x - box.size.x / 2, box.center.x + box.size.x / 2],
    y: [box.center.y - box.size.y / 2, box.center.y + box.size.y / 2],
    z: [box.center.z - box.size.z / 2, box.center.z + box.size.z / 2],
  } as const;

  let tMin = -Infinity;
  let tMax = Infinity;

  for (const axis of ['x', 'y', 'z'] as const) {
    const o = origin[axis];
    const d = dir[axis];
    const [min, max] = bounds[axis];

    if (Math.abs(d) < EPSILON) {
      if (o < min || o > max) return null;
      continue;
    }

    let t1 = (min - o) / d;
    let t2 = (max - o) / d;
    if (t1 > t2) [t1, t2] = [t2, t1];
    tMin = Math.max(tMin, t1);
    tMax = Math.min(tMax, t2);
    if (tMin > tMax) return null;
  }

  if (tMax < 0) return null;
  return tMin >= 0 ? tMin : tMax;
}

/**
 * Ray-vs-finite-upright-cylinder test, used as the player hitbox (a
 * simplification of the capsule avatar mesh -- side-wall intersection only,
 * no cap/dome test, which is a fine approximation for a hitscan prototype;
 * the gap it misses is a ray entering exactly through the flat top/bottom,
 * i.e. shooting straight down/up at point-blank range).
 */
export function raycastVsCylinder(
  origin: Vector3Like,
  dir: Vector3Like,
  center: { x: number; z: number },
  baseY: number,
  height: number,
  radius: number,
): number | null {
  const ox = origin.x - center.x;
  const oz = origin.z - center.z;
  const a = dir.x * dir.x + dir.z * dir.z;
  const b = 2 * (ox * dir.x + oz * dir.z);
  const c = ox * ox + oz * oz - radius * radius;

  if (a < EPSILON) {
    // Ray is (near) vertical -- only hits if its XZ position is already inside the footprint.
    if (c > 0 || Math.abs(dir.y) < EPSILON) return null;
    const tEnter = (baseY - origin.y) / dir.y;
    const tExit = (baseY + height - origin.y) / dir.y;
    const tMin = Math.min(tEnter, tExit);
    return tMin >= 0 ? tMin : null;
  }

  const discriminant = b * b - 4 * a * c;
  if (discriminant < 0) return null;
  const sqrtDisc = Math.sqrt(discriminant);
  const roots = [(-b - sqrtDisc) / (2 * a), (-b + sqrtDisc) / (2 * a)];

  for (const t of roots) {
    if (t < 0) continue;
    const y = origin.y + t * dir.y;
    if (y >= baseY && y <= baseY + height) return t;
  }
  return null;
}
