export type HelmetShape = 'sphere' | 'box' | 'cylinder' | 'cone';
export type AbilityType = 'adrenaline' | 'cloak' | 'fortress' | 'repair' | 'eagleeye';

export interface CharacterDefinition {
  type: string;
  name: string;
  description: string;
  color: number;
  shoulderScale: number;
  heightScale: number;
  helmetShape: HelmetShape;
  abilityType: AbilityType;
  abilityName: string;
  abilityDescription: string;
  abilityCooldown: number; // seconds
  abilityDuration: number; // seconds
}

export const CHAR_ASSAULT: CharacterDefinition = {
  type: 'assault',
  name: 'Assault',
  description: 'Balanced combat trooper. Armed for standard frontline pressure.',
  color: 0xe03232,
  shoulderScale: 1.0,
  heightScale: 1.0,
  helmetShape: 'box',
  abilityType: 'adrenaline',
  abilityName: 'Adrenaline Rush',
  abilityDescription: 'Temporarily boost movement speed by 60% for 4 seconds.',
  abilityCooldown: 14,
  abilityDuration: 4,
};

export const CHAR_RECON: CharacterDefinition = {
  type: 'recon',
  name: 'Recon',
  description: 'Lightweight and agile scout. Faster silhouette, high visibility colors.',
  color: 0x32e052,
  shoulderScale: 0.8,
  heightScale: 0.95,
  helmetShape: 'sphere',
  abilityType: 'cloak',
  abilityName: 'Ghost Cloak',
  abilityDescription: 'Vanish from enemy minimaps for 5 seconds.',
  abilityCooldown: 18,
  abilityDuration: 5,
};

export const CHAR_HEAVY: CharacterDefinition = {
  type: 'heavy',
  name: 'Heavy',
  description: 'Massively armored defender. Bulky silhouette built to take fire.',
  color: 0xe0781a,
  shoulderScale: 1.4,
  heightScale: 1.1,
  helmetShape: 'cylinder',
  abilityType: 'fortress',
  abilityName: 'Iron Fortress',
  abilityDescription: 'Reduce incoming damage by 70% for 3 seconds.',
  abilityCooldown: 20,
  abilityDuration: 3,
};

export const CHAR_ENGINEER: CharacterDefinition = {
  type: 'engineer',
  name: 'Engineer',
  description: 'Tactical technician. Yellow-highlighted support silhouette.',
  color: 0xe0c01a,
  shoulderScale: 1.1,
  heightScale: 0.98,
  helmetShape: 'box',
  abilityType: 'repair',
  abilityName: 'Auto-Repair',
  abilityDescription: 'Heal 40 HP over 5 seconds.',
  abilityCooldown: 16,
  abilityDuration: 5,
};

export const CHAR_SNIPER: CharacterDefinition = {
  type: 'sniper',
  name: 'Sniper',
  description: 'Lean marksman. Slender purple profile with hooded optics.',
  color: 0x8a1ae0,
  shoulderScale: 0.85,
  heightScale: 1.08,
  helmetShape: 'cone',
  abilityType: 'eagleeye',
  abilityName: 'Eagle Eye',
  abilityDescription: 'Eliminate aim jitter for 6 seconds.',
  abilityCooldown: 22,
  abilityDuration: 6,
};

export const CHARACTERS: CharacterDefinition[] = [CHAR_ASSAULT, CHAR_RECON, CHAR_HEAVY, CHAR_ENGINEER, CHAR_SNIPER];
export type CharacterType = 'assault' | 'recon' | 'heavy' | 'engineer' | 'sniper';

