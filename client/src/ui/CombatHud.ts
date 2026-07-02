import { RESPAWN_DELAY_MS } from '@multi-fps/shared';

function mustGetElement(id: string): HTMLElement {
  const el = document.getElementById(id);
  if (!el) throw new Error(`#${id} element not found`);
  return el;
}

/**
 * The death screen's countdown is a purely cosmetic client-side timer
 * started the moment the local player's death is observed, not derived
 * from server clock values -- the server and client clocks have unrelated
 * epochs (see NetworkClient), and a countdown that's off by a network
 * round trip is imperceptible. The actual respawn is always authoritative
 * server-side regardless of what this timer displays.
 */
export class CombatHud {
  private readonly deathScreen: HTMLElement;
  private readonly deathMessage: HTMLElement;
  private readonly damageFlash: HTMLElement;
  private countdownTimer: number | null = null;

  constructor() {
    this.deathScreen = mustGetElement('death-screen');
    this.deathMessage = mustGetElement('death-message');
    this.damageFlash = mustGetElement('damage-flash');
  }

  showDeath(killerName: string | undefined): void {
    this.deathScreen.classList.remove('hidden');

    let remainingMs = RESPAWN_DELAY_MS;
    const render = (): void => {
      const seconds = Math.max(0, Math.ceil(remainingMs / 1000));
      this.deathMessage.textContent = killerName
        ? `Killed by ${killerName} — respawning in ${seconds}...`
        : `You died — respawning in ${seconds}...`;
    };
    render();

    if (this.countdownTimer !== null) window.clearInterval(this.countdownTimer);
    this.countdownTimer = window.setInterval(() => {
      remainingMs -= 250;
      render();
      if (remainingMs <= 0 && this.countdownTimer !== null) {
        window.clearInterval(this.countdownTimer);
        this.countdownTimer = null;
      }
    }, 250);
  }

  hideDeath(): void {
    this.deathScreen.classList.add('hidden');
    if (this.countdownTimer !== null) {
      window.clearInterval(this.countdownTimer);
      this.countdownTimer = null;
    }
  }

  flashDamage(): void {
    this.damageFlash.classList.remove('active');
    void this.damageFlash.offsetWidth; // force reflow so re-adding the class restarts the CSS animation
    this.damageFlash.classList.add('active');
  }
}
