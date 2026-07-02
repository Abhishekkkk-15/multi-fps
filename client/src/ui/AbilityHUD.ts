import { CHARACTERS } from '@multi-fps/shared';
import type { PlayerState } from '@multi-fps/shared';

const CIRCUMFERENCE = 2 * Math.PI * 18; // SVG circle r=18

export class AbilityHUD {
  private readonly ring: SVGCircleElement | null;
  private readonly nameLabel: HTMLElement | null;

  constructor() {
    this.ring = document.getElementById('ability-ring-fill') as SVGCircleElement | null;
    this.nameLabel = document.getElementById('ability-name');
  }

  /** Called each frame with the local player's current state from the server snapshot. */
  update(selfState: PlayerState): void {
    const charDef = CHARACTERS[selfState.characterType];
    if (!charDef) return;

    // Set ability name label
    if (this.nameLabel) {
      this.nameLabel.textContent = charDef.abilityName;
    }

    if (!this.ring) return;

    const { abilityChargeRatio, abilityActive } = selfState;

    // Update ring fill (stroke-dashoffset goes from CIRCUMFERENCE (0%) to 0 (100%))
    const offset = CIRCUMFERENCE * (1 - abilityChargeRatio);
    this.ring.style.strokeDashoffset = String(offset);

    // State classes
    this.ring.classList.remove('ready', 'active');
    if (abilityActive) {
      this.ring.classList.add('active');
    } else if (abilityChargeRatio >= 1) {
      this.ring.classList.add('ready');
    }
  }
}
