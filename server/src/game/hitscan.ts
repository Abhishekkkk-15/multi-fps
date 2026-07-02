import {
  PLAYER_HEIGHT,
  PLAYER_RADIUS,
  raycastVsBox,
  raycastVsCylinder,
  type MapDefinition,
  type Vector3Like,
} from '@multi-fps/shared';

export interface HitscanTarget {
  id: string;
  position: Vector3Like; // feet position (matches PlayerPhysicsState.position)
}

export interface HitscanResult {
  hitPoint: Vector3Like;
  targetId?: string;
}

/**
 * Finds what a ray first hits: a wall/obstacle, a player, or nothing
 * (capped at `maxRange`). Whichever is closer along the ray wins -- a shot
 * blocked by a wall never reaches a player standing behind it.
 */
export function resolveHitscan(
  origin: Vector3Like,
  dir: Vector3Like,
  targets: readonly HitscanTarget[],
  map: MapDefinition,
  maxRange: number,
): HitscanResult {
  let closestT = maxRange;
  let hitTargetId: string | undefined;

  for (const box of [...map.walls, ...map.obstacles]) {
    const t = raycastVsBox(origin, dir, box);
    if (t !== null && t < closestT) {
      closestT = t;
      hitTargetId = undefined;
    }
  }

  for (const target of targets) {
    const t = raycastVsCylinder(
      origin,
      dir,
      { x: target.position.x, z: target.position.z },
      target.position.y,
      PLAYER_HEIGHT,
      PLAYER_RADIUS,
    );
    if (t !== null && t < closestT) {
      closestT = t;
      hitTargetId = target.id;
    }
  }

  return {
    hitPoint: {
      x: origin.x + dir.x * closestT,
      y: origin.y + dir.y * closestT,
      z: origin.z + dir.z * closestT,
    },
    targetId: hitTargetId,
  };
}
