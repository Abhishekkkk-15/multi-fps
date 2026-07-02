import * as THREE from 'three';
import type { MapDefinition } from '@multi-fps/shared';

/** Builds render-only geometry for a MapDefinition. Collision is added in M2. */
export function buildArena(map: MapDefinition): THREE.Group {
  const group = new THREE.Group();
  group.name = `map:${map.id}`;

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(map.floor.width, map.floor.depth),
    new THREE.MeshStandardMaterial({ color: 0x2a2d34 }),
  );
  floor.rotation.x = -Math.PI / 2;
  group.add(floor);

  const wallMaterial = new THREE.MeshStandardMaterial({ color: 0x50545c });
  for (const wall of map.walls) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(wall.size.x, wall.size.y, wall.size.z),
      wallMaterial,
    );
    mesh.position.set(wall.center.x, wall.center.y, wall.center.z);
    group.add(mesh);
  }

  const obstacleMaterial = new THREE.MeshStandardMaterial({ color: 0x7a4b3a });
  for (const obstacle of map.obstacles) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(obstacle.size.x, obstacle.size.y, obstacle.size.z),
      obstacleMaterial,
    );
    mesh.position.set(obstacle.center.x, obstacle.center.y, obstacle.center.z);
    group.add(mesh);
  }

  return group;
}
