import * as THREE from 'three';
import type { MapDefinition } from '@multi-fps/shared';
import {
  createSciFiFloorTexture,
  createSciFiWallTexture,
  createSciFiObstacleTexture
} from './Textures';

/** Builds render-only PBR geometry for a MapDefinition, enabling casting/receiving shadows. */
export function buildArena(map: MapDefinition): THREE.Group {
  const group = new THREE.Group();
  group.name = `map:${map.id}`;

  // 1. Floor
  const floorTex = createSciFiFloorTexture();
  const floorMaterial = new THREE.MeshStandardMaterial({
    map: floorTex,
    roughness: 0.2,
    metalness: 0.8,
  });

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(map.floor.width, map.floor.depth),
    floorMaterial,
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  group.add(floor);

  // 2. Walls
  const wallTex = createSciFiWallTexture();
  const wallMaterial = new THREE.MeshStandardMaterial({
    map: wallTex,
    roughness: 0.6,
    metalness: 0.4,
  });

  for (const wall of map.walls) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(wall.size.x, wall.size.y, wall.size.z),
      wallMaterial,
    );
    mesh.position.set(wall.center.x, wall.center.y, wall.center.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  // 3. Obstacles (Hazard Cover boxes)
  const obstacleTex = createSciFiObstacleTexture();
  const obstacleMaterial = new THREE.MeshStandardMaterial({
    map: obstacleTex,
    roughness: 0.4,
    metalness: 0.6,
  });

  for (const obstacle of map.obstacles) {
    const mesh = new THREE.Mesh(
      new THREE.BoxGeometry(obstacle.size.x, obstacle.size.y, obstacle.size.z),
      obstacleMaterial,
    );
    mesh.position.set(obstacle.center.x, obstacle.center.y, obstacle.center.z);
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    group.add(mesh);
  }

  return group;
}
