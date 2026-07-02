import type { Vector3Like } from '../types/index.js';

export const TICK_RATE = 30; // Hz, server authoritative simulation rate
export const TICK_INTERVAL_MS = 1000 / TICK_RATE;
export const MAX_PLAYERS = 8;

/** Movement intent for one input sample. `seq` is client-assigned, monotonically increasing. */
export interface InputCommand {
  seq: number;
  moveX: number;
  moveZ: number;
  yaw: number;
  jump: boolean;
  sprint: boolean;
}

/** Authoritative per-player state as broadcast to all clients. */
export interface PlayerState {
  id: string;
  name: string;
  position: Vector3Like;
  yaw: number;
}

export interface JoinMessage {
  t: 'join';
  name: string;
}

export interface InputMessage extends InputCommand {
  t: 'input';
}

export type ClientMessage = JoinMessage | InputMessage;

export interface WelcomeMessage {
  t: 'welcome';
  playerId: string;
  tickRate: number;
  mapId: string;
  players: PlayerState[];
}

export interface SnapshotMessage {
  t: 'snapshot';
  tick: number;
  lastProcessedInputSeq: number; // acknowledged for *this* recipient only
  players: PlayerState[];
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
