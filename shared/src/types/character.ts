export type HelmetShape = 'sphere' | 'box' | 'cylinder' | 'cone';

export interface CharacterDefinition {
  type: string;
  name: string;
  description: string;
  color: number; // Hex code color representation
  shoulderScale: number; // multiplier for shoulder width
  heightScale: number; // multiplier for player height
  helmetShape: HelmetShape;
}

export const CHAR_ASSAULT: CharacterDefinition = {
  type: 'assault',
  name: 'Assault',
  description: 'Balanced combat trooper. Armed for standard frontline pressure.',
  color: 0xe03232, // Red armor
  shoulderScale: 1.0,
  heightScale: 1.0,
  helmetShape: 'box',
};

export const CHAR_RECON: CharacterDefinition = {
  type: 'recon',
  name: 'Recon',
  description: 'Lightweight and agile scout. Faster silhouette, high visibility colors.',
  color: 0x32e052, // Neon green armor
  shoulderScale: 0.8,
  heightScale: 0.95,
  helmetShape: 'sphere',
};

export const CHAR_HEAVY: CharacterDefinition = {
  type: 'heavy',
  name: 'Heavy',
  description: 'Massively armored defender. Bulky silhouette built to take fire.',
  color: 0xe0781a, // Hazard Orange/Rust
  shoulderScale: 1.4,
  heightScale: 1.1,
  helmetShape: 'cylinder',
};

export const CHAR_ENGINEER: CharacterDefinition = {
  type: 'engineer',
  name: 'Engineer',
  description: 'Tactical technician. Yellow-highlighted support silhouette.',
  color: 0xe0c01a, // Bright Yellow
  shoulderScale: 1.1,
  heightScale: 0.98,
  helmetShape: 'box', // boxy visor
};

export const CHAR_SNIPER: CharacterDefinition = {
  type: 'sniper',
  name: 'Sniper',
  description: 'Lean marksman. Slender purple profile with hooded optics.',
  color: 0x8a1ae0, // Purple
  shoulderScale: 0.85,
  heightScale: 1.08,
  helmetShape: 'cone',
};

export const CHARACTERS: CharacterDefinition[] = [CHAR_ASSAULT, CHAR_RECON, CHAR_HEAVY, CHAR_ENGINEER, CHAR_SNIPER];
export type CharacterType = 'assault' | 'recon' | 'heavy' | 'engineer' | 'sniper';
