import type { Vector3Like } from '../types/index.js';

/**
 * 3D look direction from yaw/pitch, extending the yaw-only forward vector
 * already used for movement (see movement.ts) with a vertical component.
 * Matches this codebase's camera convention: positive pitch looks up (see
 * PointerLookController, and the standard three.js PointerLockControls
 * convention it follows).
 */
export function computeAimDirection(yaw: number, pitch: number): Vector3Like {
  const cosPitch = Math.cos(pitch);
  return {
    x: -Math.sin(yaw) * cosPitch,
    y: Math.sin(pitch),
    z: -Math.cos(yaw) * cosPitch,
  };
}
