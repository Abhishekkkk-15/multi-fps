import type { MovementInput, PlayerPhysicsState } from '../types/index.js';
import type { MapDefinition } from '../types/map.js';
import { resolveHorizontalCollisions } from './collision.js';

// Tuned for a snappy arena-shooter feel.
export const MOVE_SPEED = 5; // m/s, top ground speed (walking)
export const SPRINT_SPEED = 8; // m/s, top ground speed (sprinting)
export const GROUND_ACCEL = 40; // m/s^2, how fast velocity approaches target
export const GRAVITY = -20; // m/s^2
export const JUMP_SPEED = 7; // m/s, vertical velocity applied on jump (~1.2m hop)
export const GROUND_Y = 0;
export const EYE_HEIGHT = 1.7; // m, camera offset above `position` (feet)
export const PLAYER_RADIUS = 0.4; // m, footprint used for wall/obstacle collision
export const PLAYER_HEIGHT = 1.8; // m, used for vertical overlap against obstacles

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
 * `map` supplies the walls/obstacles used for horizontal collision.
 */
export function stepPlayerPhysics(
  state: PlayerPhysicsState,
  input: MovementInput,
  dt: number,
  map: MapDefinition,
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

  const targetSpeed = input.sprint ? SPRINT_SPEED : MOVE_SPEED;
  const maxDelta = GROUND_ACCEL * dt;
  const vx = approach(state.velocity.x, wishX * targetSpeed, maxDelta);
  const vz = approach(state.velocity.z, wishZ * targetSpeed, maxDelta);

  // Jumping only fires while grounded, and leaving the ground this frame
  // (onGround flips false below) naturally prevents holding Space from
  // re-triggering mid-air -- classic bunny-hop-on-landing behavior, no
  // separate edge-detection needed.
  let vy = state.onGround && input.jump ? JUMP_SPEED : state.velocity.y;
  vy += GRAVITY * dt;

  let y = state.position.y + vy * dt;
  let onGround = false;
  if (y <= GROUND_Y) {
    y = GROUND_Y;
    vy = 0;
    onGround = true;
  }

  const collidables = [...map.walls, ...map.obstacles];
  const { x, z } = resolveHorizontalCollisions(
    { x: state.position.x + vx * dt, y, z: state.position.z + vz * dt },
    PLAYER_RADIUS,
    PLAYER_HEIGHT,
    collidables,
  );

  return {
    position: { x, y, z },
    velocity: { x: vx, y: vy, z: vz },
    yaw,
    onGround,
  };
}
