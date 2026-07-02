export type WeaponType = 'ar' | 'shotgun' | 'sniper';

export interface WeaponConfig {
  type: WeaponType;
  name: string;
  damage: number;
  range: number;
  fireIntervalMs: number;
  spread: number;
  pellets: number;
  recoilKick: number;
  fovZoom: number;
}

export const AR: WeaponConfig = {
  type: 'ar',
  name: 'Assault Rifle',
  damage: 20,
  range: 120,
  fireIntervalMs: 130, // ~7.7 rounds/sec
  spread: 0.02,
  pellets: 1,
  recoilKick: 0.04,
  fovZoom: 75, // normal FOV
};

export const SHOTGUN: WeaponConfig = {
  type: 'shotgun',
  name: 'Shotgun',
  damage: 10, // 10 * 8 pellets = 80 max damage
  range: 25,
  fireIntervalMs: 800, // slow rate of fire
  spread: 0.12, // wide spread
  pellets: 8,
  recoilKick: 0.15,
  fovZoom: 75,
};

export const SNIPER: WeaponConfig = {
  type: 'sniper',
  name: 'Sniper Rifle',
  damage: 100, // one-shot kill
  range: 200,
  fireIntervalMs: 1500, // very slow
  spread: 0, // perfect accuracy
  pellets: 1,
  recoilKick: 0.25,
  fovZoom: 30, // 2.5x zoom
};

export const WEAPONS: WeaponConfig[] = [AR, SHOTGUN, SNIPER];
