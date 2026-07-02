import type { MovementInput } from '@multi-fps/shared';

const FORWARD_KEYS = ['KeyW', 'ArrowUp'];
const BACKWARD_KEYS = ['KeyS', 'ArrowDown'];
const LEFT_KEYS = ['KeyA', 'ArrowLeft'];
const RIGHT_KEYS = ['KeyD', 'ArrowRight'];

export class KeyboardState {
  private readonly pressed = new Set<string>();

  constructor() {
    window.addEventListener('keydown', this.onKeyDown);
    window.addEventListener('keyup', this.onKeyUp);
  }

  private readonly onKeyDown = (event: KeyboardEvent): void => {
    this.pressed.add(event.code);
  };

  private readonly onKeyUp = (event: KeyboardEvent): void => {
    this.pressed.delete(event.code);
  };

  getMovementInput(): MovementInput {
    const forward = FORWARD_KEYS.some((key) => this.pressed.has(key)) ? 1 : 0;
    const backward = BACKWARD_KEYS.some((key) => this.pressed.has(key)) ? 1 : 0;
    const right = RIGHT_KEYS.some((key) => this.pressed.has(key)) ? 1 : 0;
    const left = LEFT_KEYS.some((key) => this.pressed.has(key)) ? 1 : 0;

    return {
      moveX: right - left,
      moveZ: forward - backward,
    };
  }
}
