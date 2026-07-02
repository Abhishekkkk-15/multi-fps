const MAX_PITCH = Math.PI / 2 - 0.01;
const DEFAULT_SENSITIVITY = 0.0022;

/**
 * Pointer-lock based mouse look. Click the target element to lock; yaw/pitch
 * accumulate from raw mouse movement deltas while locked, clamped so the
 * camera can't flip over.
 */
export class PointerLookController {
  yaw = 0;
  pitch = 0;

  constructor(
    private readonly domElement: HTMLElement,
    private readonly sensitivity: number = DEFAULT_SENSITIVITY,
    private readonly onLockChange?: (locked: boolean) => void,
  ) {
    this.domElement.addEventListener('click', this.requestLock);
    document.addEventListener('pointerlockchange', this.handleLockChange);
    document.addEventListener('mousemove', this.handleMouseMove);
  }

  private readonly requestLock = (): void => {
    this.domElement.requestPointerLock();
  };

  private readonly handleLockChange = (): void => {
    this.onLockChange?.(document.pointerLockElement === this.domElement);
  };

  private readonly handleMouseMove = (event: MouseEvent): void => {
    if (document.pointerLockElement !== this.domElement) return;
    this.yaw -= event.movementX * this.sensitivity;
    this.pitch -= event.movementY * this.sensitivity;
    this.pitch = Math.max(-MAX_PITCH, Math.min(MAX_PITCH, this.pitch));
  };
}
