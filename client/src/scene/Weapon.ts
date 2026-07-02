import * as THREE from 'three';

const REST_POSITION = new THREE.Vector3(0.28, -0.22, -0.5);
const RECOIL_RECOVERY_RATE = 12; // per second, how fast it eases back to rest
const MUZZLE_FLASH_DURATION = 0.06; // seconds

export class Weapon {
  readonly root = new THREE.Group();
  private readonly muzzleFlashMesh: THREE.Mesh;
  private readonly muzzleFlashLight: THREE.PointLight;
  private readonly weaponGroups: THREE.Group[] = [];
  
  private recoil = 0; // 0..1, decays toward 0 after firing
  private recoilMultiplier = 0.05;
  private muzzleFlashTimer = 0;
  private currentWeaponIndex = 0;

  constructor(camera: THREE.Object3D) {
    // 1. Create Assault Rifle Model
    const arGroup = new THREE.Group();
    const arBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.06, 0.08, 0.4),
      new THREE.MeshStandardMaterial({ color: 0x2b2b2b, roughness: 0.5, metalness: 0.8 })
    );
    arGroup.add(arBody);
    const arBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.015, 0.015, 0.25, 8),
      new THREE.MeshStandardMaterial({ color: 0x1a1a1a, roughness: 0.3, metalness: 0.9 })
    );
    arBarrel.rotation.x = Math.PI / 2;
    arBarrel.position.set(0, 0.01, -0.3);
    arGroup.add(arBarrel);
    this.weaponGroups.push(arGroup);
    this.root.add(arGroup);

    // 2. Create Shotgun Model (Double Barrel)
    const shotgunGroup = new THREE.Group();
    const sgBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.07, 0.09, 0.3),
      new THREE.MeshStandardMaterial({ color: 0x4a3225, roughness: 0.7 }) // wooden stock look
    );
    shotgunGroup.add(sgBody);
    const sgBarrel1 = new THREE.Mesh(
      new THREE.CylinderGeometry(0.014, 0.014, 0.2, 8),
      new THREE.MeshStandardMaterial({ color: 0x222222, roughness: 0.4, metalness: 0.8 })
    );
    sgBarrel1.rotation.x = Math.PI / 2;
    sgBarrel1.position.set(-0.012, 0.01, -0.22);
    shotgunGroup.add(sgBarrel1);
    const sgBarrel2 = sgBarrel1.clone();
    sgBarrel2.position.x = 0.012;
    shotgunGroup.add(sgBarrel2);
    this.weaponGroups.push(shotgunGroup);
    shotgunGroup.visible = false;
    this.root.add(shotgunGroup);

    // 3. Create Sniper Model (Long barrel + Scope)
    const sniperGroup = new THREE.Group();
    const snBody = new THREE.Mesh(
      new THREE.BoxGeometry(0.05, 0.07, 0.45),
      new THREE.MeshStandardMaterial({ color: 0x1c221e, roughness: 0.6, metalness: 0.7 }) // olive drab look
    );
    sniperGroup.add(snBody);
    const snBarrel = new THREE.Mesh(
      new THREE.CylinderGeometry(0.012, 0.012, 0.45, 8),
      new THREE.MeshStandardMaterial({ color: 0x0a0a0a, roughness: 0.2, metalness: 0.9 })
    );
    snBarrel.rotation.x = Math.PI / 2;
    snBarrel.position.set(0, 0.01, -0.42);
    sniperGroup.add(snBarrel);
    const snScope = new THREE.Mesh(
      new THREE.CylinderGeometry(0.016, 0.016, 0.16, 8),
      new THREE.MeshStandardMaterial({ color: 0x111111, roughness: 0.3, metalness: 0.8 })
    );
    snScope.rotation.x = Math.PI / 2;
    snScope.position.set(0, 0.06, -0.1);
    sniperGroup.add(snScope);
    this.weaponGroups.push(sniperGroup);
    sniperGroup.visible = false;
    this.root.add(sniperGroup);

    // Muzzle Flash Effect (Shared)
    this.muzzleFlashMesh = new THREE.Mesh(
      new THREE.SphereGeometry(0.06, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffdd66 })
    );
    this.muzzleFlashMesh.visible = false;
    this.root.add(this.muzzleFlashMesh);

    this.muzzleFlashLight = new THREE.PointLight(0xffcc55, 0, 4);
    this.root.add(this.muzzleFlashLight);

    this.root.position.copy(REST_POSITION);
    camera.add(this.root);
  }

  setWeapon(index: number): void {
    if (index === this.currentWeaponIndex) return;
    this.currentWeaponIndex = index;
    
    // Toggle model visibility
    this.weaponGroups.forEach((g, i) => {
      g.visible = i === index;
    });

    // Position muzzle flash based on barrel length
    let barrelZ = -0.42;
    if (index === 0) barrelZ = -0.425; // AR
    else if (index === 1) barrelZ = -0.32; // Shotgun
    else if (index === 2) barrelZ = -0.645; // Sniper

    this.muzzleFlashMesh.position.set(0, 0.01, barrelZ);
    this.muzzleFlashLight.position.copy(this.muzzleFlashMesh.position);
  }

  fire(recoilKick: number): void {
    this.recoil = 1;
    this.recoilMultiplier = recoilKick;
    this.muzzleFlashTimer = MUZZLE_FLASH_DURATION;
  }

  update(dt: number): void {
    // Recoil recovery
    this.recoil = Math.max(0, this.recoil - RECOIL_RECOVERY_RATE * dt);
    
    // Backward Kick & upward tilt rotation
    this.root.position.z = REST_POSITION.z + this.recoil * this.recoilMultiplier;
    this.root.rotation.x = -this.recoil * (this.recoilMultiplier * 0.8);

    // Muzzle flash visibility
    this.muzzleFlashTimer = Math.max(0, this.muzzleFlashTimer - dt);
    const visible = this.muzzleFlashTimer > 0;
    this.muzzleFlashMesh.visible = visible;
    this.muzzleFlashLight.intensity = visible ? 5 : 0;
  }
}
