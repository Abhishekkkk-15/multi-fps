import { CHARACTERS, type AbilityType } from '@multi-fps/shared';

export interface AbilityState {
  type: AbilityType;
  cooldownMs: number;   // total cooldown in ms
  durationMs: number;   // effect duration in ms
  cooldownRemaining: number; // ms until next activation allowed
  activeRemaining: number;   // ms while effect is running
}

export interface AbilityEffects {
  speedMultiplier: number;    // applied to movement (default 1.0)
  damageMult: number;         // incoming damage multiplier (default 1.0)
  cloaked: boolean;           // hidden from enemy minimap
  suppressJitter: boolean;    // removes aim spread
  repairing: boolean;         // heals over time
}

export const ABILITY_DEFAULTS: AbilityEffects = {
  speedMultiplier: 1.0,
  damageMult: 1.0,
  cloaked: false,
  suppressJitter: false,
  repairing: false,
};

const REPAIR_HPS = 8; // HP per second while Engineer ability is active

export class AbilityManager {
  private readonly states = new Map<string, AbilityState>();

  /** Register a player and assign them the correct ability based on characterType. */
  register(playerId: string, characterType: number): void {
    const def = CHARACTERS[characterType] ?? CHARACTERS[0]!;
    this.states.set(playerId, {
      type: def.abilityType,
      cooldownMs: def.abilityCooldown * 1000,
      durationMs: def.abilityDuration * 1000,
      cooldownRemaining: 0, // ready immediately
      activeRemaining: 0,
    });
  }

  unregister(playerId: string): void {
    this.states.delete(playerId);
  }

  /**
   * Called once per tick for a player.
   * Returns the ability effects to apply this tick, and a heal amount if applicable.
   */
  tick(
    playerId: string,
    dt: number,
    tryActivate: boolean,
    currentHealth: number,
    maxHealth: number,
  ): { effects: AbilityEffects; heal: number; activated: boolean; chargeRatio: number; active: boolean } {
    const state = this.states.get(playerId);
    if (!state) return { effects: ABILITY_DEFAULTS, heal: 0, activated: false, chargeRatio: 1, active: false };

    const dtMs = dt * 1000;
    let activated = false;

    // Tick cooldown
    if (state.cooldownRemaining > 0) {
      state.cooldownRemaining = Math.max(0, state.cooldownRemaining - dtMs);
    }

    // Tick active duration
    if (state.activeRemaining > 0) {
      state.activeRemaining = Math.max(0, state.activeRemaining - dtMs);
    }

    // Try to activate if ready and not already active
    if (tryActivate && state.cooldownRemaining === 0 && state.activeRemaining === 0) {
      state.activeRemaining = state.durationMs;
      state.cooldownRemaining = state.cooldownMs;
      activated = true;
    }

    const effects: AbilityEffects = { ...ABILITY_DEFAULTS };
    let heal = 0;
    const isActive = state.activeRemaining > 0;

    if (isActive) {
      switch (state.type) {
        case 'adrenaline':
          effects.speedMultiplier = 1.6;
          break;
        case 'cloak':
          effects.cloaked = true;
          break;
        case 'fortress':
          effects.damageMult = 0.3; // 70% damage reduction
          break;
        case 'repair':
          effects.repairing = true;
          heal = Math.min(REPAIR_HPS * dt, maxHealth - currentHealth);
          break;
        case 'eagleeye':
          effects.suppressJitter = true;
          break;
      }
    }

    // Charge ratio: 1 = ready, 0 = just used, fills as cooldown drops
    const chargeRatio = state.cooldownRemaining === 0
      ? 1
      : 1 - state.cooldownRemaining / state.cooldownMs;

    return { effects, heal, activated, chargeRatio, active: isActive };
  }

  getChargeRatio(playerId: string): number {
    const state = this.states.get(playerId);
    if (!state) return 1;
    if (state.cooldownRemaining === 0) return 1;
    return 1 - state.cooldownRemaining / state.cooldownMs;
  }

  isActive(playerId: string): boolean {
    return (this.states.get(playerId)?.activeRemaining ?? 0) > 0;
  }
}
