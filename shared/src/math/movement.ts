import type { MovementInput, PlayerPhysicsState } from '../types/index.js';

// Tuned for a snappy arena-shooter feel. Sprint/jump are added in M2 as
// straightforward extensions of this same accelerate-toward-target model.
export const MOVE_SPEED = 5; // m/s, top ground speed
export const GROUND_ACCEL = 40; // m/s^2, how fast velocity approaches target
export const GRAVITY = -20; // m/s^2
export const GROUND_Y = 0;
export const EYE_HEIGHT = 1.7; // m, camera offset above `position` (feet)

function approach(current: number, target: number, maxDelta: number): number {
  const diff = target - current;
  if (Math.abs(diff) <= maxDelta) return target;
  return current + Math.sign(diff) * maxDelta;
}

/**
 * Pure, deterministic single-step of player movement. No Three.js, no
 * globals — this is called identically by client prediction (M4) and the
 * server's authoritative simulation (M3+) so their results agree.
 *
 * `state.yaw` must already reflect the current look direction (the caller
 * updates it from mouse/input before stepping) — movement is relative to it.
 */
export function stepPlayerPhysics(
  state: PlayerPhysicsState,
  input: MovementInput,
  dt: number,
): PlayerPhysicsState {
  const { yaw } = state;
  const forward = { x: -Math.sin(yaw), z: -Math.cos(yaw) };
  const right = { x: Math.cos(yaw), z: -Math.sin(yaw) };

  let wishX = right.x * input.moveX + forward.x * input.moveZ;
  let wishZ = right.z * input.moveX + forward.z * input.moveZ;
  const wishLength = Math.hypot(wishX, wishZ);
  if (wishLength > 1) {
    wishX /= wishLength;
    wishZ /= wishLength;
  }

  const maxDelta = GROUND_ACCEL * dt;
  const vx = approach(state.velocity.x, wishX * MOVE_SPEED, maxDelta);
  const vz = approach(state.velocity.z, wishZ * MOVE_SPEED, maxDelta);
  let vy = state.velocity.y + GRAVITY * dt;

  let y = state.position.y + vy * dt;
  if (y <= GROUND_Y) {
    y = GROUND_Y;
    vy = 0;
  }

  return {
    position: {
      x: state.position.x + vx * dt,
      y,
      z: state.position.z + vz * dt,
    },
    velocity: { x: vx, y: vy, z: vz },
    yaw,
  };
}
