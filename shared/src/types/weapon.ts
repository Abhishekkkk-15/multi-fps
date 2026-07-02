export interface WeaponConfig {
  damage: number;
  range: number;
  fireIntervalMs: number;
}

/** Fire-rate-limited hitscan, unlimited ammo -- no magazine/reload for this prototype. */
export const RIFLE: WeaponConfig = {
  damage: 20,
  range: 100,
  fireIntervalMs: 125, // ~8 rounds/sec
};
