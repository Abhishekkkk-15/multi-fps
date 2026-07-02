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

export const FACILITY_MAP: MapDefinition = {
  id: 'facility-01',
  name: 'Multi-Zone Facility',
  floor: { width: 120, depth: 120 },
  wallHeight: 10,
  walls: [
    // Outer walls of the 120x120 map
    { center: { x: 0, y: 5, z: -60.5 }, size: { x: 121, y: 10, z: 1 } }, // North
    { center: { x: 0, y: 5, z: 60.5 }, size: { x: 121, y: 10, z: 1 } }, // South
    { center: { x: -60.5, y: 5, z: 0 }, size: { x: 1, y: 10, z: 121 } }, // West
    { center: { x: 60.5, y: 5, z: 0 }, size: { x: 1, y: 10, z: 121 } }, // East

    // Command Center (Center Room: 30x30)
    // Left wall of Command Center (Leaving Z: [-3, 3] gap)
    { center: { x: -15, y: 5, z: -9 }, size: { x: 1, y: 10, z: 12 } },
    { center: { x: -15, y: 5, z: 9 }, size: { x: 1, y: 10, z: 12 } },
    // Right wall of Command Center (Leaving Z: [-3, 3] gap)
    { center: { x: 15, y: 5, z: -9 }, size: { x: 1, y: 10, z: 12 } },
    { center: { x: 15, y: 5, z: 9 }, size: { x: 1, y: 10, z: 12 } },
    // North wall of Command Center (Leaving X: [-3, 3] gap)
    { center: { x: -9, y: 5, z: -15 }, size: { x: 12, y: 10, z: 1 } },
    { center: { x: 9, y: 5, z: -15 }, size: { x: 12, y: 10, z: 1 } },
    // South wall of Command Center (Leaving X: [-3, 3] gap)
    { center: { x: -9, y: 5, z: 15 }, size: { x: 12, y: 10, z: 1 } },
    { center: { x: 9, y: 5, z: 15 }, size: { x: 12, y: 10, z: 1 } },

    // Research Lab (North Room divider walls: centered X: 0, Z: -45, leaving X: [-3, 3] gap at Z: -30)
    { center: { x: -20, y: 5, z: -45 }, size: { x: 1, y: 10, z: 30 } },
    { center: { x: 20, y: 5, z: -45 }, size: { x: 1, y: 10, z: 30 } },
    { center: { x: -11.5, y: 5, z: -30 }, size: { x: 17, y: 10, z: 1 } },
    { center: { x: 11.5, y: 5, z: -30 }, size: { x: 17, y: 10, z: 1 } },

    // Industrial Factory (South Room: centered X: 0, Z: 45, leaving X: [-3, 3] gap at Z: 30)
    { center: { x: -20, y: 5, z: 45 }, size: { x: 1, y: 10, z: 30 } },
    { center: { x: 20, y: 5, z: 45 }, size: { x: 1, y: 10, z: 30 } },
    { center: { x: -11.5, y: 5, z: 30 }, size: { x: 17, y: 10, z: 1 } },
    { center: { x: 11.5, y: 5, z: 30 }, size: { x: 17, y: 10, z: 1 } },

    // Hangar Bay (East Room: centered X: 45, Z: 0, leaving Z: [-3, 3] gap at X: 30)
    { center: { x: 30, y: 5, z: -11.5 }, size: { x: 1, y: 10, z: 17 } },
    { center: { x: 30, y: 5, z: 11.5 }, size: { x: 1, y: 10, z: 17 } },
    { center: { x: 45, y: 5, z: -20 }, size: { x: 30, y: 10, z: 1 } },
    { center: { x: 45, y: 5, z: 20 }, size: { x: 30, y: 10, z: 1 } },

    // Power Core (West Room: centered X: -45, Z: 0, leaving Z: [-3, 3] gap at X: -30)
    { center: { x: -30, y: 5, z: -11.5 }, size: { x: 1, y: 10, z: 17 } },
    { center: { x: -30, y: 5, z: 11.5 }, size: { x: 1, y: 10, z: 17 } },
    { center: { x: -45, y: 5, z: -20 }, size: { x: 30, y: 10, z: 1 } },
    { center: { x: -45, y: 5, z: 20 }, size: { x: 30, y: 10, z: 1 } },

    // Underpass / Bridges (Y: 2.5, bridge roof/tunnel ceiling)
    { center: { x: 0, y: 2.5, z: -22.5 }, size: { x: 8, y: 0.2, z: 15 } }, // North bridge
    { center: { x: 0, y: 2.5, z: 22.5 }, size: { x: 8, y: 0.2, z: 15 } }, // South bridge
    { center: { x: -22.5, y: 2.5, z: 0 }, size: { x: 15, y: 0.2, z: 8 } }, // West bridge
    { center: { x: 22.5, y: 2.5, z: 0 }, size: { x: 15, y: 0.2, z: 8 } }, // East bridge

    // elevated catwalks inside Research Lab (Y: 4)
    { center: { x: 0, y: 4, z: -50 }, size: { x: 38, y: 0.2, z: 6 } },
    // elevated catwalks inside Hangar Bay (Y: 4)
    { center: { x: 45, y: 4, z: 0 }, size: { x: 6, y: 0.2, z: 38 } },
    // elevated catwalks inside Power Core (Y: 4)
    { center: { x: -45, y: 4, z: 0 }, size: { x: 6, y: 0.2, z: 38 } },

    // stairs / steps to reach catwalk in Research Lab (North)
    { center: { x: -16, y: 1, z: -43 }, size: { x: 3, y: 2, z: 3 } },
    { center: { x: -16, y: 2, z: -46 }, size: { x: 3, y: 4, z: 3 } },
    { center: { x: -16, y: 3, z: -49 }, size: { x: 3, y: 6, z: 3 } },

    // stairs / steps to reach catwalk in Hangar Bay (East)
    { center: { x: 35, y: 1, z: 16 }, size: { x: 3, y: 2, z: 3 } },
    { center: { x: 38, y: 2, z: 16 }, size: { x: 3, y: 4, z: 3 } },
    { center: { x: 41, y: 3, z: 16 }, size: { x: 3, y: 6, z: 3 } },
    
    // stairs / steps to reach catwalk in Power Core (West)
    { center: { x: -35, y: 1, z: -16 }, size: { x: 3, y: 2, z: 3 } },
    { center: { x: -38, y: 2, z: -16 }, size: { x: 3, y: 4, z: 3 } },
    { center: { x: -41, y: 3, z: -16 }, size: { x: 3, y: 6, z: 3 } },
  ],
  obstacles: [
    // Command Center central pillar terminal console
    { center: { x: 0, y: 2, z: 0 }, size: { x: 6, y: 4, z: 6 } },

    // Research Lab obstacles
    { center: { x: -8, y: 1, z: -40 }, size: { x: 4, y: 2, z: 4 } },
    { center: { x: 8, y: 1, z: -40 }, size: { x: 4, y: 2, z: 4 } },
    
    // Industrial Factory obstacles (machinery, crates)
    { center: { x: -10, y: 2.5, z: 45 }, size: { x: 6, y: 5, z: 6 } },
    { center: { x: 10, y: 2.5, z: 45 }, size: { x: 6, y: 5, z: 6 } },
    { center: { x: 0, y: 1.5, z: 38 }, size: { x: 8, y: 3, z: 2 } },
    
    // Hangar Bay boxes
    { center: { x: 48, y: 1.5, z: -10 }, size: { x: 4, y: 3, z: 6 } },
    { center: { x: 42, y: 1, z: 10 }, size: { x: 4, y: 2, z: 4 } },
    
    // Power Core central reactors
    { center: { x: -45, y: 3.5, z: 10 }, size: { x: 5, y: 7, z: 5 } },
    { center: { x: -45, y: 3.5, z: -10 }, size: { x: 5, y: 7, z: 5 } },
  ],
  spawnPoints: [
    { x: 0, y: 0, z: 8 }, // Command Center S
    { x: 0, y: 0, z: -8 }, // Command Center N
    { x: -8, y: 0, z: 0 }, // Command Center W
    { x: 8, y: 0, z: 0 }, // Command Center E
    
    { x: 0, y: 0, z: -45 }, // Research Lab floor
    { x: 0, y: 4.1, z: -50 }, // Research Lab catwalk
    { x: -15, y: 0, z: -35 }, // Research Lab corner
    { x: 15, y: 0, z: -35 }, // Research Lab corner
    
    { x: 0, y: 0, z: 45 }, // Industrial Factory floor
    { x: -12, y: 0, z: 40 }, // Industrial Factory floor W
    { x: 12, y: 0, z: 40 }, // Industrial Factory floor E
    
    { x: 45, y: 0, z: 0 }, // Hangar Bay floor
    { x: 45, y: 4.1, z: 10 }, // Hangar Bay catwalk N
    
    { x: -45, y: 0, z: 0 }, // Power Core floor
    { x: -45, y: 4.1, z: -10 }, // Power Core catwalk S
    
    { x: 0, y: 0, z: -22.5 }, // North bridge underpass (Y=0)
  ],
};

export const MAPS: Record<string, MapDefinition> = {
  [ARENA_MAP.id]: ARENA_MAP,
  [SCI_FI_MAP.id]: SCI_FI_MAP,
  [FACILITY_MAP.id]: FACILITY_MAP,
};

export function getMap(id: string): MapDefinition {
  return MAPS[id] ?? FACILITY_MAP; // default to facility map
}
