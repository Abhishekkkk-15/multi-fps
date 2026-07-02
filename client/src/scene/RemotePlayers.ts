import * as THREE from 'three';
import { PLAYER_HEIGHT, PLAYER_RADIUS, type PlayerState, CHARACTERS } from '@multi-fps/shared';

function createAvatar(characterType: number): THREE.Group {
  const group = new THREE.Group();
  group.userData.characterType = characterType;

  const char = CHARACTERS[characterType] || CHARACTERS[0]!;
  const hs = char.heightScale;
  const ss = char.shoulderScale;

  // Material Palette
  const armorMat = new THREE.MeshStandardMaterial({
    color: char.color,
    roughness: 0.4,
    metalness: 0.8,
  });

  const undersuitMat = new THREE.MeshStandardMaterial({
    color: 0x1c1c1f,
    roughness: 0.9,
    metalness: 0.1,
  });

  const visorMat = new THREE.MeshStandardMaterial({
    color: 0x00ffff,
    emissive: 0x00ffff,
    emissiveIntensity: 1.2,
    roughness: 0.1,
  });

  const gunMat = new THREE.MeshStandardMaterial({
    color: 0x2e2e30,
    roughness: 0.6,
    metalness: 0.7,
  });

  // Base Root for scaling
  const modelRoot = new THREE.Group();
  group.add(modelRoot);

  // --- Pelvis & Waist ---
  const pelvis = new THREE.Mesh(
    new THREE.BoxGeometry(PLAYER_RADIUS * 0.9 * ss, 0.15 * hs, PLAYER_RADIUS * 0.7),
    undersuitMat
  );
  pelvis.position.y = PLAYER_HEIGHT * 0.35 * hs;
  modelRoot.add(pelvis);

  // --- Legs ---
  const legSpacing = PLAYER_RADIUS * 0.3;
  const legHeight = PLAYER_HEIGHT * 0.35 * hs;

  for (const side of [-1, 1]) {
    const legGroup = new THREE.Group();
    legGroup.position.set(side * legSpacing, legHeight, 0);

    // Thigh (undersuit)
    const thigh = new THREE.Mesh(
      new THREE.CylinderGeometry(0.07, 0.06, legHeight * 0.5, 6),
      undersuitMat
    );
    thigh.position.y = -legHeight * 0.25;
    legGroup.add(thigh);

    // Shin + Boot (Armor color)
    const shin = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08 * ss, 0.09 * ss, legHeight * 0.5, 6),
      armorMat
    );
    shin.position.y = -legHeight * 0.75;
    legGroup.add(shin);

    const boot = new THREE.Mesh(
      new THREE.BoxGeometry(0.12 * ss, 0.08 * hs, 0.18),
      undersuitMat
    );
    boot.position.set(0, -legHeight + 0.04, -0.03);
    legGroup.add(boot);

    modelRoot.add(legGroup);
  }

  // --- Torso / Chest ---
  const torsoHeight = PLAYER_HEIGHT * 0.38 * hs;
  const torsoWidth = PLAYER_RADIUS * 1.15 * ss;
  const torsoDepth = PLAYER_RADIUS * 0.75;

  const torso = new THREE.Mesh(
    new THREE.BoxGeometry(torsoWidth, torsoHeight, torsoDepth),
    armorMat
  );
  torso.position.y = PLAYER_HEIGHT * 0.55 * hs + torsoHeight / 2 - 0.15;
  modelRoot.add(torso);

  // Chest details (armor panels)
  const chestPlate = new THREE.Mesh(
    new THREE.BoxGeometry(torsoWidth * 0.8, torsoHeight * 0.6, 0.05),
    undersuitMat
  );
  chestPlate.position.set(0, torso.position.y + 0.05, -torsoDepth / 2 - 0.02);
  modelRoot.add(chestPlate);

  // --- Shoulder Armor (Pauldrons) ---
  const pauldronSize = 0.18 * (ss > 1.2 ? 1.4 : ss < 0.9 ? 0.75 : 1.0);
  for (const side of [-1, 1]) {
    const pauldron = new THREE.Mesh(
      new THREE.BoxGeometry(pauldronSize, pauldronSize, pauldronSize),
      armorMat
    );
    pauldron.position.set(
      side * (torsoWidth / 2 + pauldronSize / 2),
      torso.position.y + torsoHeight * 0.3,
      0
    );
    modelRoot.add(pauldron);

    // Arm (Upper + Lower)
    const arm = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.05, torsoHeight * 0.7, 6),
      undersuitMat
    );
    arm.position.set(pauldron.position.x, pauldron.position.y - torsoHeight * 0.4, -0.05);
    arm.rotation.x = -Math.PI / 6; // slightly forward
    modelRoot.add(arm);
  }

  // --- Neck & Head / Helmet ---
  const neck = new THREE.Mesh(
    new THREE.CylinderGeometry(0.08, 0.09, 0.1 * hs, 8),
    undersuitMat
  );
  neck.position.y = torso.position.y + torsoHeight / 2 + 0.05;
  modelRoot.add(neck);

  let helmetGeo: THREE.BufferGeometry;
  const helmetY = neck.position.y + 0.18 * hs;

  switch (char.helmetShape) {
    case 'box':
      helmetGeo = new THREE.BoxGeometry(0.28 * ss, 0.28 * hs, 0.28);
      break;
    case 'sphere':
      helmetGeo = new THREE.SphereGeometry(0.15, 12, 12);
      break;
    case 'cylinder':
      helmetGeo = new THREE.CylinderGeometry(0.14 * ss, 0.14 * ss, 0.28 * hs, 10);
      break;
    case 'cone':
      helmetGeo = new THREE.ConeGeometry(0.15 * ss, 0.32 * hs, 10);
      break;
    default:
      helmetGeo = new THREE.SphereGeometry(0.15, 12, 12);
  }

  const helmet = new THREE.Mesh(helmetGeo, armorMat);
  helmet.position.y = helmetY;
  // Cone needs a slight offset to center visual mass
  if (char.helmetShape === 'cone') {
    helmet.position.y = helmetY - 0.04;
  }
  modelRoot.add(helmet);

  // Visor (Facing indicator / Sci-fi HUD visor)
  const visor = new THREE.Mesh(
    new THREE.BoxGeometry(0.18 * ss, 0.06 * hs, 0.05),
    visorMat
  );
  visor.position.set(0, helmetY + 0.02 * hs, -0.13);
  modelRoot.add(visor);

  // --- Gun Placeholder ---
  const gun = new THREE.Mesh(
    new THREE.BoxGeometry(0.08, 0.08, 0.55),
    gunMat
  );
  // Positioned as if held by the player pointing forward (-Z)
  gun.position.set(0.15, PLAYER_HEIGHT * 0.55 * hs, -0.3);
  modelRoot.add(gun);

  const barrel = new THREE.Mesh(
    new THREE.CylinderGeometry(0.02, 0.02, 0.15, 6),
    undersuitMat
  );
  barrel.rotation.x = Math.PI / 2;
  barrel.position.set(0.15, PLAYER_HEIGHT * 0.55 * hs, -0.6);
  modelRoot.add(barrel);

  return group;
}

function updateAvatar(group: THREE.Group, state: PlayerState): void {
  group.position.set(state.position.x, state.position.y, state.position.z);
  group.rotation.y = state.yaw;
}

/**
 * Owns one avatar mesh per remote player, syncing to whatever player states
 * are handed in each call -- as of M5 that's an interpolated sample from
 * SnapshotBuffer (rendered ~100ms behind "now"), not the raw latest snapshot.
 */
export class RemotePlayerManager {
  readonly root = new THREE.Group();
  private readonly avatars = new Map<string, THREE.Group>();

  sync(players: readonly PlayerState[], selfId: string | null): void {
    const currentIds = new Set(players.filter((p) => p.id !== selfId).map((p) => p.id));
    for (const id of [...this.avatars.keys()]) {
      if (currentIds.has(id)) continue;
      const avatar = this.avatars.get(id);
      if (avatar) this.root.remove(avatar);
      this.avatars.delete(id);
    }

    for (const state of players) {
      if (state.id === selfId) continue;
      let avatar = this.avatars.get(state.id);
      const characterType = state.characterType ?? 0;

      if (!avatar || avatar.userData.characterType !== characterType) {
        if (avatar) this.root.remove(avatar);
        avatar = createAvatar(characterType);
        this.avatars.set(state.id, avatar);
        this.root.add(avatar);
      }
      // Dead players are hidden rather than left standing there ignoring
      // bullets -- they're already excluded server-side as valid hitscan
      // targets, but visually leaving a corpse standing looks buggy.
      avatar.visible = state.alive;
      if (state.alive) updateAvatar(avatar, state);
    }
  }
}
