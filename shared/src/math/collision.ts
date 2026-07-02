import type { BoxRegion } from '../types/map.js';
import type { Vector3Like } from '../types/index.js';

/**
 * Resolves a circle (player footprint, radius `radius`, centered at x,z)
 * against an axis-aligned box, pushing the circle out along the shallowest
 * penetration axis. Returns the input position unchanged if there's no
 * overlap.
 */
export function resolveCircleVsBox(
  x: number,
  z: number,
  radius: number,
  box: BoxRegion,
): { x: number; z: number } {
  const minX = box.center.x - box.size.x / 2;
  const maxX = box.center.x + box.size.x / 2;
  const minZ = box.center.z - box.size.z / 2;
  const maxZ = box.center.z + box.size.z / 2;

  const closestX = Math.min(Math.max(x, minX), maxX);
  const closestZ = Math.min(Math.max(z, minZ), maxZ);
  const dx = x - closestX;
  const dz = z - closestZ;
  const distSq = dx * dx + dz * dz;

  if (distSq >= radius * radius) return { x, z };

  if (distSq === 0) {
    // Circle center is exactly on/inside the box boundary (e.g. spawned
    // overlapping geometry) -- push out along whichever side is shallowest.
    const penRight = maxX - x;
    const penLeft = x - minX;
    const penTop = maxZ - z;
    const penBottom = z - minZ;
    const minPen = Math.min(penRight, penLeft, penTop, penBottom);
    if (minPen === penRight) return { x: maxX + radius, z };
    if (minPen === penLeft) return { x: minX - radius, z };
    if (minPen === penTop) return { x, z: maxZ + radius };
    return { x, z: minZ - radius };
  }

  const dist = Math.sqrt(distSq);
  const penetration = radius - dist;
  return {
    x: x + (dx / dist) * penetration,
    z: z + (dz / dist) * penetration,
  };
}

function verticalOverlap(playerY: number, playerHeight: number, box: BoxRegion): boolean {
  const playerMaxY = playerY + playerHeight;
  const boxMinY = box.center.y - box.size.y / 2;
  const boxMaxY = box.center.y + box.size.y / 2;
  return playerMaxY > boxMinY && playerY < boxMaxY;
}

/**
 * Resolves player XZ position against a set of boxes (walls + obstacles),
 * skipping boxes the player's vertical extent doesn't overlap. Boxes are
 * resolved sequentially in a single pass -- good enough for a handful of
 * static boxes; a multi-iteration solver would be needed for tightly packed
 * geometry, not required at this map's scale.
 */
export function resolveHorizontalCollisions(
  position: Vector3Like,
  radius: number,
  height: number,
  boxes: readonly BoxRegion[],
): { x: number; z: number } {
  let { x, z } = position;
  for (const box of boxes) {
    if (!verticalOverlap(position.y, height, box)) continue;
    const resolved = resolveCircleVsBox(x, z, radius, box);
    x = resolved.x;
    z = resolved.z;
  }
  return { x, z };
}
