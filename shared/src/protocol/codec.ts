import type { ClientMessage, ServerMessage } from './messages.js';

export function encodeMessage(message: ClientMessage | ServerMessage): string {
  return JSON.stringify(message);
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === 'object' && value !== null;
}

/**
 * Client input is untrusted -- validate every field's shape before it ever
 * reaches game logic. Anything malformed is dropped rather than crashing
 * the server or corrupting world state.
 */
export function parseClientMessage(raw: string): ClientMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data)) return null;

  if (
    data.t === 'createRoom' &&
    typeof data.roomId === 'string' &&
    typeof data.botCount === 'number' &&
    (data.difficulty === 'easy' || data.difficulty === 'medium' || data.difficulty === 'hard' || data.difficulty === 'nightmare' || data.difficulty === 'balanced')
  ) {
    return {
      t: 'createRoom',
      roomId: data.roomId,
      botCount: data.botCount,
      difficulty: data.difficulty
    };
  }

  if (
    data.t === 'joinRoom' &&
    typeof data.roomId === 'string' &&
    typeof data.name === 'string' &&
    typeof data.characterType === 'number'
  ) {
    return {
      t: 'joinRoom',
      roomId: data.roomId,
      name: data.name,
      characterType: data.characterType
    };
  }

  if (
    data.t === 'input' &&
    typeof data.seq === 'number' &&
    typeof data.moveX === 'number' &&
    typeof data.moveZ === 'number' &&
    typeof data.yaw === 'number' &&
    typeof data.pitch === 'number' &&
    typeof data.jump === 'boolean' &&
    typeof data.sprint === 'boolean' &&
    typeof data.fire === 'boolean' &&
    typeof data.activeWeapon === 'number'
  ) {
    return {
      t: 'input',
      seq: data.seq,
      moveX: data.moveX,
      moveZ: data.moveZ,
      yaw: data.yaw,
      pitch: data.pitch,
      jump: data.jump,
      sprint: data.sprint,
      fire: data.fire,
      activeWeapon: data.activeWeapon,
      abilityUse: data.abilityUse === true,
    };
  }

  return null;
}

/**
 * The server is a trusted source in this architecture (§7.4) -- this is a
 * shape-existence check to avoid crashing on garbage, not a full validator.
 */
export function parseServerMessage(raw: string): ServerMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data) || typeof data.t !== 'string') return null;
  return data as unknown as ServerMessage;
}
