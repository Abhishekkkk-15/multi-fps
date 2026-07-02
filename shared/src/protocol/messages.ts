import type { Vector3Like } from '../types/index.js';

export const TICK_RATE = 30; // Hz, server authoritative simulation rate
export const TICK_INTERVAL_MS = 1000 / TICK_RATE;
export const MAX_PLAYERS = 8;

/** Movement + aim + fire intent for one input sample. `seq` is client-assigned, monotonically increasing. */
export interface InputCommand {
  seq: number;
  moveX: number;
  moveZ: number;
  yaw: number;
  pitch: number;
  jump: boolean;
  sprint: boolean;
  fire: boolean;
  activeWeapon: number; // 0 = AR, 1 = Shotgun, 2 = Sniper
  abilityUse: boolean; // press E to activate character ability
}

/**
 * Authoritative per-player state as broadcast to all clients. Includes
 * velocity/onGround (not just position/yaw) so the owning client can seed a
 * full PlayerPhysicsState from it during reconciliation (M4) -- remote
 * clients just ignore those fields when rendering avatars. `health` is
 * clamped at 0; `alive` is the explicit death/respawn state (M7) -- a dead
 * player is "non-simulated" server-side (frozen, can't move or fire, isn't
 * a valid hitscan target) until they respawn. `score` (kill count) is
 * match-persistent -- it survives death/respawn, there's no round system.
 */
export interface PlayerState {
  id: string;
  name: string;
  position: Vector3Like;
  velocity: Vector3Like;
  yaw: number;
  onGround: boolean;
  health: number;
  alive: boolean;
  score: number;
  activeWeapon: number;
  characterType: number; // index of CHARACTERS
  team: number; // 0 = None, 1 = Red, 2 = Blue
  abilityChargeRatio: number; // 0..1, 1 = ready
  abilityActive: boolean; // true while ability effect is ongoing
}

/**
 * A resolved shot, always emitted when a fire input is accepted
 * (rate limit satisfied) -- even on a miss, so every shot gets a tracer.
 * `targetId`/`damage` are only present when a player was actually hit.
 */
export interface ShotEvent {
  type: 'shot';
  shooterId: string;
  origin: Vector3Like;
  hitPoint: Vector3Like;
  targetId?: string;
  damage?: number;
  weaponIndex: number;
}

/** Emitted once, the tick a player's health reaches 0 from an alive state. */
export interface DeathEvent {
  type: 'death';
  victimId: string;
  killerId: string;
}

/** Emitted once, the tick a dead player's respawn timer elapses. */
export interface RespawnEvent {
  type: 'respawn';
  playerId: string;
  position: Vector3Like;
}

/** Emitted once when a player activates their character ability. */
export interface AbilityEvent {
  type: 'ability';
  playerId: string;
  abilityType: string;
}

export type GameEvent = ShotEvent | DeathEvent | RespawnEvent | AbilityEvent;

export interface CreateRoomMessage {
  t: 'createRoom';
  roomId: string;
  botCount: number;
  difficulty: 'easy' | 'medium' | 'hard' | 'nightmare' | 'balanced';
}

export interface JoinRoomMessage {
  t: 'joinRoom';
  roomId: string;
  name: string;
  characterType: number;
}

export interface InputMessage extends InputCommand {
  t: 'input';
}

export type ClientMessage = CreateRoomMessage | JoinRoomMessage | InputMessage;

export interface WelcomeMessage {
  t: 'welcome';
  playerId: string;
  tickRate: number;
  mapId: string;
  players: PlayerState[];
  matchPhase: 'lobby' | 'playing' | 'victory';
  matchTimer: number;
  redScore: number;
  blueScore: number;
}

export interface SnapshotMessage {
  t: 'snapshot';
  tick: number;
  lastProcessedInputSeq: number; // acknowledged for *this* recipient only
  players: PlayerState[];
  events: GameEvent[];
  matchPhase: 'lobby' | 'playing' | 'victory';
  matchTimer: number;
  redScore: number;
  blueScore: number;
}

export interface PlayerJoinedMessage {
  t: 'playerJoined';
  player: PlayerState;
}

export interface PlayerLeftMessage {
  t: 'playerLeft';
  playerId: string;
}

export interface DisconnectedMessage {
  t: 'disconnected';
  reason: string;
}

export type ServerMessage =
  | WelcomeMessage
  | SnapshotMessage
  | PlayerJoinedMessage
  | PlayerLeftMessage
  | DisconnectedMessage;
