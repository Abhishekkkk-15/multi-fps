import type { MovementInput } from '@multi-fps/shared';

const FORWARD_KEYS = ['KeyW', 'ArrowUp'];
const BACKWARD_KEYS = ['KeyS', 'ArrowDown'];
const LEFT_KEYS = ['KeyA', 'ArrowLeft'];
const RIGHT_KEYS = ['KeyD', 'ArrowRight'];
const JUMP_KEYS = ['Space'];
const SPRINT_KEYS = ['ShiftLeft', 'ShiftRight'];
const ABILITY_KEYS = ['KeyE'];
const PREVENT_DEFAULT_KEYS = ['Space', 'Tab']; // stop page scroll / focus-stealing

export class KeyboardState {
  private readonly pressed = new Set<string>();
  private abilityPending = false; // consumed once per press

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    if (PREVENT_DEFAULT_KEYS.includes(event.code)) event.preventDefault();
    if (ABILITY_KEYS.includes(event.code) && !this.pressed.has(event.code)) {
      this.abilityPending = true;
    }
    this.pressed.add(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.pressed.delete(event.code);
  };

  isKeyDown(code: string): boolean {
    return this.pressed.has(code);
  }

  /** Returns true once per E key press, then resets until E is released and pressed again. */
  consumeAbilityUse(): boolean {
    if (this.abilityPending) {
      this.abilityPending = false;
      return true;
    }
    return false;
  }

  getMovementInput(): MovementInput {
    const forward = FORWARD_KEYS.some((key) => this.pressed.has(key)) ? 1 : 0;
    const backward = BACKWARD_KEYS.some((key) => this.pressed.has(key)) ? 1 : 0;
    const right = RIGHT_KEYS.some((key) => this.pressed.has(key)) ? 1 : 0;
    const left = LEFT_KEYS.some((key) => this.pressed.has(key)) ? 1 : 0;

    return {
      moveX: right - left,
      moveZ: forward - backward,
      jump: JUMP_KEYS.some((key) => this.pressed.has(key)),
      sprint: SPRINT_KEYS.some((key) => this.pressed.has(key)),
    };
  }
}

