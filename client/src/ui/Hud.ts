import { mustGetElement } from './dom';

const HEALTHY_COLOR = '#4caf50';
const HURT_COLOR = '#ffb300';
const CRITICAL_COLOR = '#e53935';

/**
 * Always-on HUD elements: health bar, hit marker, kill feed. No ammo
 * display -- there's no ammo/reload system (M6's unlimited-ammo,
 * fire-rate-limited-only decision), so there'd be nothing meaningful to
 * show. No crosshair logic here; it's a static CSS element with no state.
 */
export class Hud {
  private readonly healthFill: HTMLElement;
  private readonly healthValue: HTMLElement;
  private readonly hitMarker: HTMLElement;
  private readonly killFeed: HTMLElement;

  constructor() {
    this.healthFill = mustGetElement('health-fill');
    this.healthValue = mustGetElement('health-value');
    this.hitMarker = mustGetElement('hit-marker');
    this.killFeed = mustGetElement('kill-feed');
  }

  updateHealth(health: number): void {
    const pct = Math.max(0, Math.min(100, health));
    this.healthFill.style.width = `${pct}%`;
    this.healthFill.style.backgroundColor = pct > 50 ? HEALTHY_COLOR : pct > 25 ? HURT_COLOR : CRITICAL_COLOR;
    this.healthValue.textContent = String(Math.round(pct));
  }

  flashHitMarker(isKill: boolean): void {
    this.hitMarker.classList.remove('active', 'kill');
    void this.hitMarker.offsetWidth; // force reflow so re-adding the class restarts the CSS animation
    this.hitMarker.classList.toggle('kill', isKill);
    this.hitMarker.classList.add('active');
  }

  addKillFeedEntry(killerName: string, victimName: string): void {
    const entry = document.createElement('div');
    entry.className = 'kill-feed-entry';
    entry.textContent = `${killerName} eliminated ${victimName}`;
    entry.addEventListener('animationend', () => entry.remove());
    this.killFeed.appendChild(entry);
  }
}
