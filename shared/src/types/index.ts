export interface Vector3Like {
  x: number;
  y: number;
  z: number;
}

/** Ground-truth movement state. No rendering concerns (eye height, FOV) live here. */
export interface PlayerPhysicsState {
  position: Vector3Like;
  velocity: Vector3Like;
  yaw: number;
  onGround: boolean;
}

/** Movement intent for a single simulation step. Populated from keyboard state client-side. */
export interface MovementInput {
  moveX: number; // strafe, -1 (left) .. 1 (right)
  moveZ: number; // forward/back, -1 (back) .. 1 (forward)
  jump: boolean;
  sprint: boolean;
}
