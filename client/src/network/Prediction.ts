import {
  ARENA_MAP,
  stepPlayerPhysics,
  type InputCommand,
  type MovementInput,
  type PlayerPhysicsState,
  type PlayerState,
} from '@multi-fps/shared';

interface BufferedInput {
  command: InputCommand;
  dt: number;
}

function toMovementInput(command: InputCommand): MovementInput {
  return { moveX: command.moveX, moveZ: command.moveZ, jump: command.jump, sprint: command.sprint };
}

export function physicsFromPlayerState(state: PlayerState): PlayerPhysicsState {
  return {
    position: { ...state.position },
    velocity: { ...state.velocity },
    yaw: state.yaw,
    onGround: state.onGround,
  };
}

/**
 * Client-side prediction + server reconciliation for the local player only
 * (§7.1/7.2 of docs/ARCHITECTURE.md) -- remote players are never predicted,
 * just rendered from interpolated snapshots (see SnapshotBuffer, M5).
 *
 * `pitch`/`fire` ride along in every InputCommand but are intentionally
 * excluded from toMovementInput()'s replay subset: firing has zero effect
 * on physics, and combat is resolved exactly once, authoritatively, by the
 * server (§6.4) -- it is never predicted or replayed client-side.
 */
export class PredictedPlayer {
  physics: PlayerPhysicsState;
  private readonly pending: BufferedInput[] = [];
  private nextSeq = 0;

  /** Count of predicted inputs not yet acknowledged by the server -- useful for a future debug HUD. */
  get pendingCount(): number {
    return this.pending.length;
  }

  constructor(initial: PlayerPhysicsState) {
    this.physics = initial;
  }

  /** Applies a new input immediately (prediction) and returns the InputCommand to send to the server. */
  predict(input: MovementInput, yaw: number, pitch: number, fire: boolean, dt: number): InputCommand {
    this.nextSeq += 1;
    const command: InputCommand = {
      seq: this.nextSeq,
      moveX: input.moveX,
      moveZ: input.moveZ,
      yaw,
      pitch,
      jump: input.jump,
      sprint: input.sprint,
      fire,
    };

    this.physics.yaw = yaw;
    this.physics = stepPlayerPhysics(this.physics, input, dt, ARENA_MAP);
    this.pending.push({ command, dt });

    return command;
  }

  /**
   * Reconciles against a newly-arrived authoritative snapshot for this
   * player: drops inputs the server has already acknowledged, snaps to the
   * server's state, then replays only the still-unacknowledged inputs (with
   * the same dt each was originally predicted with) on top of it.
   */
  reconcile(serverState: PlayerState, lastProcessedInputSeq: number): void {
    while (this.pending.length > 0) {
      const next = this.pending[0];
      if (!next || next.command.seq > lastProcessedInputSeq) break;
      this.pending.shift();
    }

    this.physics = physicsFromPlayerState(serverState);
    for (const { command, dt } of this.pending) {
      this.physics.yaw = command.yaw;
      this.physics = stepPlayerPhysics(this.physics, toMovementInput(command), dt, ARENA_MAP);
    }
  }
}
