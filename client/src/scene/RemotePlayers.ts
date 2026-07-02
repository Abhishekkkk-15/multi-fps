import * as THREE from 'three';
import { PLAYER_HEIGHT, PLAYER_RADIUS, type PlayerState, CHARACTERS } from '@multi-fps/shared';

export class PlayerAvatar {
  readonly root = new THREE.Group();
  
  // Joints for procedural animation
  private readonly leftLegGroup: THREE.Group;
  private readonly rightLegGroup: THREE.Group;
  private readonly leftArmGroup: THREE.Group;
  private readonly rightArmGroup: THREE.Group;
  private readonly torsoGroup: THREE.Group;
  private readonly headGroup: THREE.Group;
  
  // Base heights
  private readonly baseTorsoY: number;
  private readonly baseHeadY: number;
  
  private walkCycle = 0;
  private idleCycle = 0;

  constructor(characterType: number) {
    this.root.userData.characterType = characterType;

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

    // Base model container
    const modelRoot = new THREE.Group();
    this.root.add(modelRoot);

    // --- Pelvis & Waist ---
    const pelvis = new THREE.Mesh(
      new THREE.BoxGeometry(PLAYER_RADIUS * 0.9 * ss, 0.12 * hs, PLAYER_RADIUS * 0.7),
      undersuitMat
    );
    pelvis.position.y = PLAYER_HEIGHT * 0.35 * hs;
    modelRoot.add(pelvis);

    // --- Legs ---
    const legSpacing = PLAYER_RADIUS * 0.3;
    const legHeight = PLAYER_HEIGHT * 0.35 * hs;

    // Left Leg Group
    this.leftLegGroup = new THREE.Group();
    this.leftLegGroup.position.set(-legSpacing, legHeight, 0);
    modelRoot.add(this.leftLegGroup);

    // Right Leg Group
    this.rightLegGroup = new THREE.Group();
    this.rightLegGroup.position.set(legSpacing, legHeight, 0);
    modelRoot.add(this.rightLegGroup);

    // Populate Legs
    for (const legGroup of [this.leftLegGroup, this.rightLegGroup]) {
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
    }

    // --- Torso / Chest ---
    const torsoHeight = PLAYER_HEIGHT * 0.38 * hs;
    const torsoWidth = PLAYER_RADIUS * 1.15 * ss;
    const torsoDepth = PLAYER_RADIUS * 0.75;

    this.torsoGroup = new THREE.Group();
    this.baseTorsoY = PLAYER_HEIGHT * 0.55 * hs + torsoHeight / 2 - 0.15;
    this.torsoGroup.position.y = this.baseTorsoY;
    modelRoot.add(this.torsoGroup);

    const torsoMesh = new THREE.Mesh(
      new THREE.BoxGeometry(torsoWidth, torsoHeight, torsoDepth),
      armorMat
    );
    this.torsoGroup.add(torsoMesh);

    // Chest details (armor panels)
    const chestPlate = new THREE.Mesh(
      new THREE.BoxGeometry(torsoWidth * 0.8, torsoHeight * 0.6, 0.05),
      undersuitMat
    );
    chestPlate.position.set(0, 0.05, -torsoDepth / 2 - 0.02);
    this.torsoGroup.add(chestPlate);

    // --- Shoulder Armor (Pauldrons) & Arms ---
    const pauldronSize = 0.18 * (ss > 1.2 ? 1.4 : ss < 0.9 ? 0.75 : 1.0);

    // Left Arm Group
    this.leftArmGroup = new THREE.Group();
    this.leftArmGroup.position.set(
      -(torsoWidth / 2 + pauldronSize / 2),
      torsoHeight * 0.3,
      0
    );
    this.torsoGroup.add(this.leftArmGroup);

    // Right Arm Group
    this.rightArmGroup = new THREE.Group();
    this.rightArmGroup.position.set(
      (torsoWidth / 2 + pauldronSize / 2),
      torsoHeight * 0.3,
      0
    );
    this.torsoGroup.add(this.rightArmGroup);

    // Populate Arms
    for (const armGroup of [this.leftArmGroup, this.rightArmGroup]) {
      const pauldron = new THREE.Mesh(
        new THREE.BoxGeometry(pauldronSize, pauldronSize, pauldronSize),
        armorMat
      );
      armGroup.add(pauldron);

      const arm = new THREE.Mesh(
        new THREE.CylinderGeometry(0.06, 0.05, torsoHeight * 0.7, 6),
        undersuitMat
      );
      arm.position.set(0, -torsoHeight * 0.35, -0.02);
      arm.rotation.x = -Math.PI / 12; // base slightly forward
      armGroup.add(arm);
    }

    // --- Neck & Head / Helmet ---
    this.headGroup = new THREE.Group();
    this.baseHeadY = this.baseTorsoY + torsoHeight / 2 + 0.05;
    this.headGroup.position.y = this.baseHeadY;
    modelRoot.add(this.headGroup);

    const neck = new THREE.Mesh(
      new THREE.CylinderGeometry(0.08, 0.09, 0.1 * hs, 8),
      undersuitMat
    );
    neck.position.y = 0;
    this.headGroup.add(neck);

    let helmetGeo: THREE.BufferGeometry;
    const helmetY = 0.18 * hs;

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
    if (char.helmetShape === 'cone') {
      helmet.position.y = helmetY - 0.04;
    }
    this.headGroup.add(helmet);

    // Visor (Glowing Indicator)
    const visor = new THREE.Mesh(
      new THREE.BoxGeometry(0.18 * ss, 0.06 * hs, 0.05),
      visorMat
    );
    visor.position.set(0, helmetY + 0.02 * hs, -0.13);
    this.headGroup.add(visor);

    // --- Gun Placeholder (Attached to Torso, points forward) ---
    const gun = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.08, 0.55),
      gunMat
    );
    gun.position.set(0.15, 0, -0.45);
    this.torsoGroup.add(gun);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.15, 6),
      undersuitMat
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0.15, 0, -0.75);
    this.torsoGroup.add(barrel);
  }

  update(state: PlayerState, dt: number): void {
    // 1. Sync Root Transform
    this.root.position.set(state.position.x, state.position.y, state.position.z);
    this.root.rotation.y = state.yaw;
    this.root.visible = state.alive;

    if (!state.alive) return;

    // 2. Compute motion speed
    const horizontalSpeed = Math.hypot(state.velocity.x, state.velocity.z);

    if (state.onGround) {
      if (horizontalSpeed > 0.2) {
        // --- WALKING/RUNNING CYCLE ---
        this.walkCycle += dt * horizontalSpeed * 2.2;

        // Swing legs like a pendulum
        const legAngle = Math.sin(this.walkCycle) * 0.45;
        this.leftLegGroup.rotation.x = legAngle;
        this.rightLegGroup.rotation.x = -legAngle;

        // Swing arms opposite to legs
        const armAngle = Math.sin(this.walkCycle) * 0.35;
        this.leftArmGroup.rotation.x = -armAngle;
        this.rightArmGroup.rotation.x = armAngle;

        // Reset Z rotation on arms (no flare)
        this.leftArmGroup.rotation.z += (0 - this.leftArmGroup.rotation.z) * dt * 10;
        this.rightArmGroup.rotation.z += (0 - this.rightArmGroup.rotation.z) * dt * 10;

        // Subtle hip bobbing and shoulder rolling
        this.torsoGroup.position.y = this.baseTorsoY + Math.abs(Math.sin(this.walkCycle * 2)) * 0.03;
        this.torsoGroup.rotation.z = Math.sin(this.walkCycle) * 0.03;
        this.headGroup.position.y = this.baseHeadY + Math.abs(Math.sin(this.walkCycle * 2)) * 0.025;
      } else {
        // --- IDLE / BREATHING ---
        this.idleCycle += dt * 2.5;

        // Damp limbs back to neutral rotations
        this.leftLegGroup.rotation.x += (0 - this.leftLegGroup.rotation.x) * dt * 8;
        this.rightLegGroup.rotation.x += (0 - this.rightLegGroup.rotation.x) * dt * 8;
        this.leftArmGroup.rotation.x += (0 - this.leftArmGroup.rotation.x) * dt * 8;
        this.rightArmGroup.rotation.x += (0 - this.rightArmGroup.rotation.x) * dt * 8;
        this.leftArmGroup.rotation.z += (0 - this.leftArmGroup.rotation.z) * dt * 8;
        this.rightArmGroup.rotation.z += (0 - this.rightArmGroup.rotation.z) * dt * 8;

        // breathing bobbing
        const breathingFactor = Math.sin(this.idleCycle) * 0.015;
        this.torsoGroup.position.y = this.baseTorsoY + breathingFactor;
        this.headGroup.position.y = this.baseHeadY + breathingFactor * 1.4;
        this.torsoGroup.rotation.z += (0 - this.torsoGroup.rotation.z) * dt * 8;
      }
    } else {
      // --- IN-AIR / JUMPING ---
      // Spread legs
      this.leftLegGroup.rotation.x += (-0.2 - this.leftLegGroup.rotation.x) * dt * 6;
      this.rightLegGroup.rotation.x += (0.25 - this.rightLegGroup.rotation.x) * dt * 6;

      // Flare arms outward
      this.leftArmGroup.rotation.x += (-Math.PI / 6 - this.leftArmGroup.rotation.x) * dt * 6;
      this.rightArmGroup.rotation.x += (-Math.PI / 6 - this.rightArmGroup.rotation.x) * dt * 6;
      this.leftArmGroup.rotation.z += (-0.2 - this.leftArmGroup.rotation.z) * dt * 6;
      this.rightArmGroup.rotation.z += (0.2 - this.rightArmGroup.rotation.z) * dt * 6;

      // Smooth torso positions
      this.torsoGroup.position.y += (this.baseTorsoY - this.torsoGroup.position.y) * dt * 6;
      this.headGroup.position.y += (this.baseHeadY - this.headGroup.position.y) * dt * 6;
      this.torsoGroup.rotation.z += (0 - this.torsoGroup.rotation.z) * dt * 6;
    }
  }
}

/**
 * Owns one avatar mesh per remote player, syncing to whatever player states
 * are handed in each call -- as of M5 that's an interpolated sample from
 * SnapshotBuffer (rendered ~100ms behind "now"), not the raw latest snapshot.
 */
export class RemotePlayerManager {
  readonly root = new THREE.Group();
  private readonly avatars = new Map<string, PlayerAvatar>();

  sync(players: readonly PlayerState[], selfId: string | null, dt: number = 0.016): void {
    const currentIds = new Set(players.filter((p) => p.id !== selfId).map((p) => p.id));
    for (const id of [...this.avatars.keys()]) {
      if (currentIds.has(id)) continue;
      const avatar = this.avatars.get(id);
      if (avatar) this.root.remove(avatar.root);
      this.avatars.delete(id);
    }

    for (const state of players) {
      if (state.id === selfId) continue;
      let avatar = this.avatars.get(state.id);
      const characterType = state.characterType ?? 0;

      if (!avatar || avatar.root.userData.characterType !== characterType) {
        if (avatar) this.root.remove(avatar.root);
        avatar = new PlayerAvatar(characterType);
        this.avatars.set(state.id, avatar);
        this.root.add(avatar.root);
      }
      
      avatar.update(state, dt);
    }
  }
}
