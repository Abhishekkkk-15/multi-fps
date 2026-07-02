import type { Vector3Like } from './index.js';

/** Axis-aligned box, defined by center and full (not half) extents. */
export interface BoxRegion {
  center: Vector3Like;
  size: Vector3Like;
}

export interface MapDefinition {
  id: string;
  floor: { width: number; depth: number };
  wallHeight: number;
  walls: BoxRegion[];
  obstacles: BoxRegion[];
  spawnPoints: Vector3Like[];
}

/**
 * Single prototype arena: a walled square room with a few cover obstacles.
 * 8 spawn points laid out around the perimeter/corners for the eventual
 * 8-player room (M9). Wall/obstacle collision is added in M2 — for M1 these
 * are render-only geometry.
 */
export const ARENA_MAP: MapDefinition = {
  id: 'arena-01',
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
