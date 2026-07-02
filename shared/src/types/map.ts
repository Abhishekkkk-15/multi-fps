import type { Vector3Like } from './index.js';

/** Axis-aligned box, defined by center and full (not half) extents. */
export interface BoxRegion {
  center: Vector3Like;
  size: Vector3Like;
}

export interface MapDefinition {
  id: string;
  name: string;
  floor: { width: number; depth: number };
  wallHeight: number;
  walls: BoxRegion[];
  obstacles: BoxRegion[];
  spawnPoints: Vector3Like[];
}

export const ARENA_MAP: MapDefinition = {
  id: 'arena-01',
  name: 'Standard Arena',
  floor: { width: 40, depth: 40 },
  wallHeight: 6,
  walls: [
    { center: { x: 0, y: 3, z: -20.5 }, size: { x: 41, y: 6, z: 1 } }, // north
    { center: { x: 0, y: 3, z: 20.5 }, size: { x: 41, y: 6, z: 1 } }, // south
    { center: { x: -20.5, y: 3, z: 0 }, size: { x: 1, y: 6, z: 41 } }, // west
    { center: { x: 20.5, y: 3, z: 0 }, size: { x: 1, y: 6, z: 41 } }, // east
  ],
  obstacles: [
    { center: { x: 5, y: 1, z: 5 }, size: { x: 2, y: 2, z: 2 } },
    { center: { x: -6, y: 1.5, z: -4 }, size: { x: 2, y: 3, z: 6 } },
    { center: { x: 0, y: 0.75, z: 0 }, size: { x: 3, y: 1.5, z: 3 } },
    { center: { x: -8, y: 1.5, z: 8 }, size: { x: 2, y: 3, z: 2 } },
    { center: { x: 9, y: 1, z: -9 }, size: { x: 4, y: 2, z: 1 } },
  ],
  spawnPoints: [
    { x: 0, y: 0, z: 15 },
    { x: 15, y: 0, z: 0 },
    { x: 0, y: 0, z: -15 },
    { x: -15, y: 0, z: 0 },
    { x: 12, y: 0, z: 12 },
    { x: -12, y: 0, z: 12 },
    { x: 12, y: 0, z: -12 },
    { x: -12, y: 0, z: -12 },
  ],
};

export const SCI_FI_MAP: MapDefinition = {
  id: 'sci-fi-station',
  name: 'Sci-Fi Outpost',
  floor: { width: 50, depth: 50 },
  wallHeight: 6,
  walls: [
    // Outer boundary walls
    { center: { x: 0, y: 3, z: -25.5 }, size: { x: 52, y: 6, z: 1 } }, // north outer
    { center: { x: 0, y: 3, z: 25.5 }, size: { x: 52, y: 6, z: 1 } }, // south outer
    { center: { x: -25.5, y: 3, z: 0 }, size: { x: 1, y: 6, z: 52 } }, // west outer
    { center: { x: 25.5, y: 3, z: 0 }, size: { x: 1, y: 6, z: 52 } }, // east outer

    // North Room divider walls (centered at x=0, z=-16, size=10x10)
    { center: { x: -4, y: 3, z: -10.5 }, size: { x: 5, y: 6, z: 1 } },
    { center: { x: 4, y: 3, z: -10.5 }, size: { x: 5, y: 6, z: 1 } },
    { center: { x: -6.5, y: 3, z: -16 }, size: { x: 1, y: 6, z: 10 } },
    { center: { x: 6.5, y: 3, z: -16 }, size: { x: 1, y: 6, z: 10 } },

    // South Room divider walls (centered at x=0, z=16, size=10x10)
    { center: { x: -4, y: 3, z: 10.5 }, size: { x: 5, y: 6, z: 1 } },
    { center: { x: 4, y: 3, z: 10.5 }, size: { x: 5, y: 6, z: 1 } },
    { center: { x: -6.5, y: 3, z: 16 }, size: { x: 1, y: 6, z: 10 } },
    { center: { x: 6.5, y: 3, z: 16 }, size: { x: 1, y: 6, z: 10 } },

    // West Room divider walls (centered at x=-16, z=0, size=10x10)
    { center: { x: -10.5, y: 3, z: -4 }, size: { x: 1, y: 6, z: 5 } },
    { center: { x: -10.5, y: 3, z: 4 }, size: { x: 1, y: 6, z: 5 } },
    { center: { x: -16, y: 3, z: -6.5 }, size: { x: 10, y: 6, z: 1 } },
    { center: { x: -16, y: 3, z: 6.5 }, size: { x: 10, y: 6, z: 1 } },

    // East Room divider walls (centered at x=16, z=0, size=10x10)
    { center: { x: 10.5, y: 3, z: -4 }, size: { x: 1, y: 6, z: 5 } },
    { center: { x: 10.5, y: 3, z: 4 }, size: { x: 1, y: 6, z: 5 } },
    { center: { x: 16, y: 3, z: -6.5 }, size: { x: 10, y: 6, z: 1 } },
    { center: { x: 16, y: 3, z: 6.5 }, size: { x: 10, y: 6, z: 1 } },

    // Central Room divider walls (centered at x=0, z=0, size=12x12)
    { center: { x: -4, y: 3, z: -6.5 }, size: { x: 5, y: 6, z: 1 } },
    { center: { x: 4, y: 3, z: -6.5 }, size: { x: 5, y: 6, z: 1 } },
    { center: { x: -4, y: 3, z: 6.5 }, size: { x: 5, y: 6, z: 1 } },
    { center: { x: 4, y: 3, z: 6.5 }, size: { x: 5, y: 6, z: 1 } },
    { center: { x: -6.5, y: 3, z: -4 }, size: { x: 1, y: 6, z: 5 } },
    { center: { x: -6.5, y: 3, z: 4 }, size: { x: 1, y: 6, z: 5 } },
    { center: { x: 6.5, y: 3, z: -4 }, size: { x: 1, y: 6, z: 5 } },
    { center: { x: 6.5, y: 3, z: 4 }, size: { x: 1, y: 6, z: 5 } },

    // Corridor walls to keep players in hallways
    { center: { x: -1.6, y: 3, z: -8.5 }, size: { x: 0.2, y: 6, z: 4 } }, // North hallway west side
    { center: { x: 1.6, y: 3, z: -8.5 }, size: { x: 0.2, y: 6, z: 4 } }, // North hallway east side
    { center: { x: -1.6, y: 3, z: 8.5 }, size: { x: 0.2, y: 6, z: 4 } }, // South hallway west side
    { center: { x: 1.6, y: 3, z: 8.5 }, size: { x: 0.2, y: 6, z: 4 } }, // South hallway east side
    { center: { x: -8.5, y: 3, z: -1.6 }, size: { x: 4, y: 6, z: 0.2 } }, // West hallway north side
    { center: { x: -8.5, y: 3, z: 1.6 }, size: { x: 4, y: 6, z: 0.2 } }, // West hallway south side
    { center: { x: 8.5, y: 3, z: -1.6 }, size: { x: 4, y: 6, z: 0.2 } }, // East hallway north side
    { center: { x: 8.5, y: 3, z: 1.6 }, size: { x: 4, y: 6, z: 0.2 } }, // East hallway south side
  ],
  obstacles: [
    // Covers inside rooms
    { center: { x: 0, y: 1, z: 0 }, size: { x: 3, y: 2, z: 3 } }, // Center pillar
    { center: { x: -16, y: 1, z: 0 }, size: { x: 2, y: 2, z: 2 } }, // West room obstacle
    { center: { x: 16, y: 1, z: 0 }, size: { x: 2, y: 2, z: 2 } }, // East room obstacle
    { center: { x: 0, y: 1.5, z: -16 }, size: { x: 4, y: 3, z: 1.5 } }, // North room screen
    { center: { x: 0, y: 1.5, z: 16 }, size: { x: 4, y: 3, z: 1.5 } }, // South room screen
  ],
  spawnPoints: [
    { x: 0, y: 0, z: 0 }, // Center
    { x: 0, y: 0, z: -16 }, // North room center
    { x: 0, y: 0, z: 16 }, // South room center
    { x: -16, y: 0, z: 0 }, // West room center
    { x: 16, y: 0, z: 0 }, // East room center
    { x: -16, y: 0, z: -16 }, // Northwest corner
    { x: 16, y: 0, z: -16 }, // Northeast corner
    { x: -16, y: 0, z: 16 }, // Southwest corner
  ],
};

export const MAPS: Record<string, MapDefinition> = {
  [ARENA_MAP.id]: ARENA_MAP,
  [SCI_FI_MAP.id]: SCI_FI_MAP,
};

export function getMap(id: string): MapDefinition {
  return MAPS[id] ?? SCI_FI_MAP; // default to sci-fi map
}
