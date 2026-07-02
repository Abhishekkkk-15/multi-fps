/**
 * Tracks the left mouse button as fire intent, gated on pointer lock being
 * active -- the click that *acquires* pointer lock shouldn't also count as
 * a shot (mousedown fires before the lock request resolves, so this falls
 * out naturally rather than needing explicit first-click suppression).
 */
export class MouseState {
  firing = false;

  constructor(private readonly domElement: HTMLElement) {
    document.addEventListener('mousedown', this.handleMouseDown);
    document.addEventListener('mouseup', this.handleMouseUp);
    document.addEventListener('pointerlockchange', this.handleLockChange);
  }

  private readonly handleMouseDown = (event: MouseEvent): void => {
    if (document.pointerLockElement !== this.domElement) return;
    if (event.button === 0) this.firing = true;
  };

  private readonly handleMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) this.firing = false;
  };

  private readonly handleLockChange = (): void => {
    if (document.pointerLockElement !== this.domElement) this.firing = false;
  };
}
