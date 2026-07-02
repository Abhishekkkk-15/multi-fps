import * as THREE from 'three';
import { ARENA_MAP, EYE_HEIGHT, stepPlayerPhysics, type PlayerPhysicsState } from '@multi-fps/shared';
import { buildArena } from '../scene/Arena';
import { KeyboardState } from '../input/KeyboardState';
import { PointerLookController } from '../input/PointerLookController';

const DEFAULT_SPAWN = { x: 0, y: 0, z: 0 };
const MAX_DT = 0.1; // clamp to avoid physics spikes after a tab is backgrounded

/**
 * Top-level client bootstrap. M1: static arena + first-person camera +
 * client-only WASD movement (gravity, flat ground clamp — wall/obstacle
 * collision arrives in M2; networking arrives in M3).
 */
export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly keyboard: KeyboardState;
  private readonly look: PointerLookController;
  private physics: PlayerPhysicsState;
  private lastTime = 0;

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb);
    this.scene.fog = new THREE.Fog(0x87ceeb, 20, 55);

    this.camera = new THREE.PerspectiveCamera(
      75,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );
    this.camera.rotation.order = 'YXZ';

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(this.renderer.domElement);

    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(10, 20, 10);
    this.scene.add(sun);
    this.scene.add(new THREE.AmbientLight(0x606060, 1.5));

    this.scene.add(buildArena(ARENA_MAP));

    this.keyboard = new KeyboardState();
    const lockHint = document.getElementById('lock-hint');
    this.look = new PointerLookController(this.renderer.domElement, undefined, (locked) => {
      lockHint?.classList.toggle('hidden', locked);
    });

    const spawn = ARENA_MAP.spawnPoints[0] ?? DEFAULT_SPAWN;
    this.physics = {
      position: { ...spawn },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: 0,
    };

    window.addEventListener('resize', this.onResize);
    this.renderer.setAnimationLoop(this.tick);
  }

  private readonly onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private readonly tick = (time: number): void => {
    const dt = this.lastTime === 0 ? 0 : Math.min((time - this.lastTime) / 1000, MAX_DT);
    this.lastTime = time;

    this.physics.yaw = this.look.yaw;
    this.physics = stepPlayerPhysics(this.physics, this.keyboard.getMovementInput(), dt);

    this.camera.position.set(
      this.physics.position.x,
      this.physics.position.y + EYE_HEIGHT,
      this.physics.position.z,
    );
    this.camera.rotation.y = this.look.yaw;
    this.camera.rotation.x = this.look.pitch;

    this.renderer.render(this.scene, this.camera);
  };
}
