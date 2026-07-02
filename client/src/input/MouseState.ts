/**
 * Tracks the left mouse button as fire intent, gated on pointer lock being
 * active -- the click that *acquires* pointer lock shouldn't also count as
 * a shot (mousedown fires before the lock request resolves, so this falls
 * out naturally rather than needing explicit first-click suppression).
 */
export class MouseState {
  firing = false;
  scoping = false;

  constructor(private readonly domElement: HTMLElement) {
    document.addEventListener('mousedown', this.handleMouseDown);
    document.addEventListener('mouseup', this.handleMouseUp);
    document.addEventListener('pointerlockchange', this.handleLockChange);
    this.domElement.addEventListener('contextmenu', this.handleContextMenu);
  }

  private readonly handleMouseDown = (event: MouseEvent): void => {
    if (document.pointerLockElement !== this.domElement) return;
    if (event.button === 0) this.firing = true;
    if (event.button === 2) this.scoping = true;
  };

  private readonly handleMouseUp = (event: MouseEvent): void => {
    if (event.button === 0) this.firing = false;
    if (event.button === 2) this.scoping = false;
  };

  private readonly handleLockChange = (): void => {
    if (document.pointerLockElement !== this.domElement) {
      this.firing = false;
      this.scoping = false;
    }
  };

  private readonly handleContextMenu = (event: MouseEvent): void => {
    event.preventDefault();
  };
}
