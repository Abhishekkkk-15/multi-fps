import * as THREE from 'three';

const REST_POSITION = new THREE.Vector3(0.28, -0.22, -0.5);
const RECOIL_KICK = 0.06; // meters, backward kick on fire
const RECOIL_RECOVERY_RATE = 14; // per second, how fast it eases back to rest
const MUZZLE_FLASH_DURATION = 0.06; // seconds

/** First-person rifle view-model, attached to the camera so it stays fixed in view-space. */
export class Weapon {
  readonly root = new THREE.Group();
  private readonly muzzleFlashMesh: THREE.Mesh;
  private readonly muzzleFlashLight: THREE.PointLight;
  private recoil = 0; // 0..1, decays toward 0 after firing
  private muzzleFlashTimer = 0;

  constructor(camera: THREE.Object3D) {
    const body = new THREE.Mesh(
      new THREE.BoxGeometry(0.08, 0.1, 0.5),
      new THREE.MeshStandardMaterial({ color: 0x2b2b2b }),
    );
    this.root.add(body);

    const barrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.02, 0.02, 0.35, 8),
      new THREE.MeshStandardMaterial({ color: 0x1a1a1a }),
    );
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.02, -0.4);
    this.root.add(barrel);

    this.muzzleFlashMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffdd66 }),
    );
    this.muzzleFlashMesh.position.set(0, 0.02, -0.6);
    this.muzzleFlashMesh.visible = false;
    this.root.add(this.muzzleFlashMesh);

    this.muzzleFlashLight = new THREE.PointLight(0xffcc55, 0, 3);
    this.muzzleFlashLight.position.copy(this.muzzleFlashMesh.position);
    this.root.add(this.muzzleFlashLight);

    this.root.position.copy(REST_POSITION);
    camera.add(this.root);
  }

  /** Cosmetic only -- call when a shot is actually accepted (rate-limited client-side to match RIFLE.fireIntervalMs). */
  fire(): void {
    this.recoil = 1;
    this.muzzleFlashTimer = MUZZLE_FLASH_DURATION;
  }

  update(dt: number): void {
    this.recoil = Math.max(0, this.recoil - RECOIL_RECOVERY_RATE * dt);
    this.root.position.z = REST_POSITION.z + this.recoil * RECOIL_KICK;
    this.root.rotation.x = -this.recoil * 0.05;

    this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    const visible = this.muzzleFlashTimer > 0;
    this.muzzleFlashMesh.visible = visible;
    this.muzzleFlashLight.intensity = visible ? 4 : 0;
  }
}
