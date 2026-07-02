import * as THREE from 'three';
import { ARENA_MAP, EYE_HEIGHT, RIFLE, TICK_RATE } from '@multi-fps/shared';
import { buildArena } from '../scene/Arena';
import { RemotePlayerManager } from '../scene/RemotePlayers';
import { Weapon } from '../scene/Weapon';
import { TracerManager } from '../scene/Tracers';
import { KeyboardState } from '../input/KeyboardState';
import { PointerLookController } from '../input/PointerLookController';
import { MouseState } from '../input/MouseState';
import { NetworkClient } from '../network/NetworkClient';
import { PredictedPlayer, physicsFromPlayerState } from '../network/Prediction';
import { CombatHud } from '../ui/CombatHud';

const DEFAULT_SPAWN = { x: 0, y: 0, z: 0 };
const MAX_DT = 0.1; // clamp to avoid physics spikes after a tab is backgrounded
const BASE_FOV = 75;
const SPRINT_FOV = 82;
const FOV_LERP_RATE = 8; // per second
// Render remote players ~3 snapshot intervals behind "now" (§7.3) -- enough
// buffer to always have two real samples to interpolate between even with
// some jitter, without adding much perceptible lag to *other* players.
const INTERP_DELAY_MS = (1000 / TICK_RATE) * 3;

function randomName(): string {
  return `Player${Math.floor(1000 + Math.random() * 9000)}`;
}

/**
 * Top-level client bootstrap. Local movement is predicted instantly and
 * reconciled against the server (M4). Remote players render from
 * SnapshotBuffer's interpolated sample (M5). The rifle (M6) is resolved
 * only by the server, never predicted, though the viewmodel's muzzle
 * flash/recoil *is* predicted locally so firing still feels instant.
 *
 * M7: death is server-authoritative and "non-simulated" -- while dead,
 * this class stops calling predict()/sendInput entirely (so the camera
 * just holds still at the frozen death position reconciliation already
 * snapped it to) until a RespawnEvent for the local player arrives.
 */
export class Game {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly keyboard: KeyboardState;
  private readonly look: PointerLookController;
  private readonly mouse: MouseState;
  private readonly network: NetworkClient;
  private readonly remotePlayers: RemotePlayerManager;
  private readonly weapon: Weapon;
  private readonly tracers: TracerManager;
  private readonly hud: CombatHud;
  private readonly fallbackSpawn: { x: number; y: number; z: number };
  private predictedPlayer: PredictedPlayer | null = null;
  private lastAppliedSnapshotVersion = -1;
  private lastTime = 0;
  private lastLocalFireTime = -Infinity;
  private currentFov = BASE_FOV;
  private isAlive = true;

  constructor(container: HTMLElement, serverUrl: string) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x87ceeb);
    this.scene.fog = new THREE.Fog(0x87ceeb, 20, 55);

    this.camera = new THREE.PerspectiveCamera(
      BASE_FOV,
      window.innerWidth / window.innerHeight,
      0.1,
      1000,
    );
    this.camera.rotation.order = 'YXZ';
    this.weapon = new Weapon(this.camera);

    this.renderer = new THREE.WebGLRenderer({ antialias: true });
    this.renderer.setPixelRatio(window.devicePixelRatio);
    this.renderer.setSize(window.innerWidth, window.innerHeight);
    container.appendChild(this.renderer.domElement);

    const sun = new THREE.DirectionalLight(0xffffff, 2);
    sun.position.set(10, 20, 10);
    this.scene.add(sun);
    this.scene.add(new THREE.AmbientLight(0x606060, 1.5));

    this.scene.add(buildArena(ARENA_MAP));

    this.remotePlayers = new RemotePlayerManager();
    this.scene.add(this.remotePlayers.root);

    this.tracers = new TracerManager();
    this.scene.add(this.tracers.root);

    this.hud = new CombatHud();

    this.keyboard = new KeyboardState();
    const lockHint = document.getElementById('lock-hint');
    this.look = new PointerLookController(this.renderer.domElement, undefined, (locked) => {
      lockHint?.classList.toggle('hidden', locked);
    });
    this.mouse = new MouseState(this.renderer.domElement);

    this.fallbackSpawn = { ...(ARENA_MAP.spawnPoints[0] ?? DEFAULT_SPAWN) };
    this.network = new NetworkClient(serverUrl, randomName());

    window.addEventListener('resize', this.onResize);
    this.renderer.setAnimationLoop(this.tick);
  }

  private readonly onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  /** Creates/reconciles the predicted player and processes events whenever a new authoritative sample has arrived. */
  private syncWithServer(time: number): void {
    if (this.network.snapshotVersion === this.lastAppliedSnapshotVersion) return;
    this.lastAppliedSnapshotVersion = this.network.snapshotVersion;

    for (const event of this.network.latestEvents) {
      if (event.type === 'shot') {
        this.tracers.spawn(event, time);
        if (event.targetId === this.network.playerId) this.hud.flashDamage();
      } else if (event.type === 'death' && event.victimId === this.network.playerId) {
        this.hud.showDeath(this.network.players.get(event.killerId)?.name);
      } else if (event.type === 'respawn' && event.playerId === this.network.playerId) {
        this.hud.hideDeath();
      }
    }

    const selfState = this.network.playerId ? this.network.players.get(this.network.playerId) : undefined;
    if (!selfState) return;
    this.isAlive = selfState.alive;

    if (!this.predictedPlayer) {
      this.predictedPlayer = new PredictedPlayer(physicsFromPlayerState(selfState));
    } else {
      this.predictedPlayer.reconcile(selfState, this.network.lastProcessedInputSeq);
    }
  }

  private readonly tick = (time: number): void => {
    const dt = this.lastTime === 0 ? 0 : Math.min((time - this.lastTime) / 1000, MAX_DT);
    this.lastTime = time;

    this.syncWithServer(time);

    const input = this.keyboard.getMovementInput();
    let position = this.fallbackSpawn;
    if (this.predictedPlayer) {
      if (this.isAlive) {
        const command = this.predictedPlayer.predict(
          input,
          this.look.yaw,
          this.look.pitch,
          this.mouse.firing,
          dt,
        );
        this.network.sendInput(command);
      }
      position = this.predictedPlayer.physics.position;
    }

    this.weapon.root.visible = this.isAlive;
    if (this.isAlive && this.mouse.firing && time - this.lastLocalFireTime >= RIFLE.fireIntervalMs) {
      this.lastLocalFireTime = time;
      this.weapon.fire();
    }
    this.weapon.update(dt);
    this.tracers.update(time);

    this.camera.position.set(position.x, position.y + EYE_HEIGHT, position.z);
    this.camera.rotation.y = this.look.yaw;
    this.camera.rotation.x = this.look.pitch;

    const renderTime = time - INTERP_DELAY_MS;
    this.remotePlayers.sync(this.network.snapshotBuffer.sample(renderTime), this.network.playerId);

    const isMoving = input.moveX !== 0 || input.moveZ !== 0;
    const targetFov = input.sprint && isMoving ? SPRINT_FOV : BASE_FOV;
    this.currentFov += (targetFov - this.currentFov) * Math.min(1, FOV_LERP_RATE * dt);
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();

    this.renderer.render(this.scene, this.camera);
  };
}
