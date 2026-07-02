import * as THREE from 'three';

/**
 * Top-level bootstrap for the client. For M0 this only proves the render
 * pipeline works (a spinning cube). Milestone 1 replaces the cube with the
 * arena map and a first-person camera rig.
 */
export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly cube: THREE.Mesh;

  constructor(container: HTMLElement) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x111318);

    this.camera = new THREE.PerspectiveCamera(
      70,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );
    this.camera.position.z = 4;

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(this.renderer.domElement);

    const light = new THREE.DirectionalLight(0xffffff, 2);
    light.position.set(3, 5, 2);
    this.scene.add(light);
    this.scene.add(new THREE.AmbientLight(0x404040, 2));

    this.cube = new THREE.Mesh(
      new THREE.BoxGeometry(1, 1, 1),
      new THREE.MeshStandardMaterial({ color: 0x4c8bf5 }),
    );
    this.scene.add(this.cube);

    window.addEventListener('resize', this.onResize);

    this.renderer.setAnimationLoop(this.tick);
  }

  private readonly onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private readonly tick = (): void => {
    this.cube.rotation.x += 0.01;
    this.cube.rotation.y += 0.015;
    this.renderer.render(this.scene, this.camera);
  };
}
