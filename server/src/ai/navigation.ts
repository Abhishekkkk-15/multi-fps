import type { Vector3Like } from '@multi-fps/shared';

export interface NavNode {
  id: string;
  position: Vector3Like;
  connections: string[];
}

export const NAV_NODES: NavNode[] = [
  // Command Center
  { id: 'center', position: { x: 0, y: 0, z: 0 }, connections: ['underpass_n', 'underpass_s', 'underpass_e', 'underpass_w'] },

  // Bridges / Underpasses (Lobby corridor exits)
  { id: 'underpass_n', position: { x: 0, y: 0, z: -22 }, connections: ['center', 'bridge_n_top', 'lab_floor'] },
  { id: 'underpass_s', position: { x: 0, y: 0, z: 22 }, connections: ['center', 'bridge_s_top', 'factory_floor'] },
  { id: 'underpass_e', position: { x: 22, y: 0, z: 0 }, connections: ['center', 'bridge_e_top', 'hangar_floor'] },
  { id: 'underpass_w', position: { x: -22, y: 0, z: 0 }, connections: ['center', 'bridge_w_top', 'power_floor'] },

  // Bridge Tops (Elevated crossover paths)
  { id: 'bridge_n_top', position: { x: 0, y: 2.5, z: -22 }, connections: ['underpass_n'] },
  { id: 'bridge_s_top', position: { x: 0, y: 2.5, z: 22 }, connections: ['underpass_s'] },
  { id: 'bridge_e_top', position: { x: 22, y: 2.5, z: 0 }, connections: ['underpass_e'] },
  { id: 'bridge_w_top', position: { x: -22, y: 2.5, z: 0 }, connections: ['underpass_w'] },

  // Research Lab (North Zone)
  { id: 'lab_floor', position: { x: 0, y: 0, z: -45 }, connections: ['underpass_n', 'lab_stairs_bottom'] },
  { id: 'lab_stairs_bottom', position: { x: -16, y: 0, z: -43 }, connections: ['lab_floor', 'lab_catwalk_w'] },
  { id: 'lab_catwalk_w', position: { x: -16, y: 4, z: -50 }, connections: ['lab_stairs_bottom', 'lab_catwalk_center'] },
  { id: 'lab_catwalk_center', position: { x: 0, y: 4, z: -50 }, connections: ['lab_catwalk_w', 'lab_catwalk_e'] },
  { id: 'lab_catwalk_e', position: { x: 16, y: 4, z: -50 }, connections: ['lab_catwalk_center'] },

  // Industrial Factory (South Zone)
  { id: 'factory_floor', position: { x: 0, y: 0, z: 45 }, connections: ['underpass_s', 'factory_east_floor'] },
  { id: 'factory_east_floor', position: { x: 15, y: 0, z: 45 }, connections: ['factory_floor'] },

  // Hangar Bay (East Zone)
  { id: 'hangar_floor', position: { x: 45, y: 0, z: 0 }, connections: ['underpass_e', 'hangar_stairs_bottom'] },
  { id: 'hangar_stairs_bottom', position: { x: 35, y: 0, z: 16 }, connections: ['hangar_floor', 'hangar_catwalk_s'] },
  { id: 'hangar_catwalk_s', position: { x: 45, y: 4, z: 16 }, connections: ['hangar_stairs_bottom', 'hangar_catwalk_center'] },
  { id: 'hangar_catwalk_center', position: { x: 45, y: 4, z: 0 }, connections: ['hangar_catwalk_s', 'hangar_catwalk_n'] },
  { id: 'hangar_catwalk_n', position: { x: 45, y: 4, z: -16 }, connections: ['hangar_catwalk_center'] },

  // Power Core (West Zone)
  { id: 'power_floor', position: { x: -45, y: 0, z: 0 }, connections: ['underpass_w', 'power_stairs_bottom'] },
  { id: 'power_stairs_bottom', position: { x: -35, y: 0, z: -16 }, connections: ['power_floor', 'power_catwalk_n'] },
  { id: 'power_catwalk_n', position: { x: -45, y: 4, z: -16 }, connections: ['power_stairs_bottom', 'power_catwalk_center'] },
  { id: 'power_catwalk_center', position: { x: -45, y: 4, z: 0 }, connections: ['power_catwalk_n', 'power_catwalk_s'] },
  { id: 'power_catwalk_s', position: { x: -45, y: 4, z: 16 }, connections: ['power_catwalk_center'] },
];

const nodesById = new Map(NAV_NODES.map(node => [node.id, node]));

function distanceSq(a: Vector3Like, b: Vector3Like): number {
  const dx = a.x - b.x;
  const dy = a.y - b.y;
  const dz = a.z - b.z;
  return dx * dx + dy * dy + dz * dz;
}

export function getClosestNode(pos: Vector3Like): NavNode {
  let closest = NAV_NODES[0]!;
  let minDistSq = Infinity;
  for (const node of NAV_NODES) {
    const d = distanceSq(pos, node.position);
    if (d < minDistSq) {
      minDistSq = d;
      closest = node;
    }
  }
  return closest;
}

/** Breadth-First Search (BFS) pathfinder over the navigation graph. */
export function findPath(startPos: Vector3Like, targetPos: Vector3Like): Vector3Like[] {
  const startNode = getClosestNode(startPos);
  const targetNode = getClosestNode(targetPos);

  if (startNode.id === targetNode.id) {
    return [targetPos];
  }

  // BFS Queue: [currentNodeId, pathTakenSoFar]
  const queue: [string, string[]][] = [[startNode.id, [startNode.id]]];
  const visited = new Set<string>([startNode.id]);

  while (queue.length > 0) {
    const item = queue.shift();
    if (!item) break;
    const [currentId, path] = item;

    if (currentId === targetNode.id) {
      // Convert path IDs back to coordinates
      const coords = path.map(id => nodesById.get(id)!.position);
      coords.push(targetPos);
      return coords;
    }

    const node = nodesById.get(currentId)!;
    for (const neighborId of node.connections) {
      if (visited.has(neighborId)) continue;
      visited.add(neighborId);
      queue.push([neighborId, [...path, neighborId]]);
    }
  }

  // Fallback: direct path if pathfinding fails
  return [targetPos];
}
