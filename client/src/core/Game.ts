import * as THREE from 'three';
import { EYE_HEIGHT, TICK_RATE, getMap, WEAPONS, CHARACTERS } from '@multi-fps/shared';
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
import { Hud } from '../ui/Hud';
import { Scoreboard } from '../ui/Scoreboard';
import { Minimap } from '../ui/Minimap';
import { AbilityHUD } from '../ui/AbilityHUD';
import { SoundManager } from './Sound';

const MAX_DT = 0.1; // clamp to avoid physics spikes after a tab is backgrounded
const BASE_FOV = 75;
const SPRINT_FOV = 82;
const FOV_LERP_RATE = 8; // per second
// Render remote players ~3 snapshot intervals behind "now" (§7.3) -- enough
// buffer to always have two real samples to interpolate between even with
// some jitter, without adding much perceptible lag to *other* players.
const INTERP_DELAY_MS = (1000 / TICK_RATE) * 3;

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
 *
 * M8: kill scoring, the always-on HUD (health bar/hit marker/kill feed),
 * and a Tab-to-show scoreboard. No ammo display (M6 already made firing
 * unlimited-ammo/fire-rate-limited-only) and no ping column (no RTT
 * tracking exists in this prototype).
 *
 * M10: audio synthesis via Web Audio API, camera bobbing, impact spark particles,
 * and deployment notes.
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
  private readonly combatHud: CombatHud;
  private readonly hud: Hud;
  private readonly scoreboard: Scoreboard;
  private readonly minimap: Minimap;
  private readonly abilityHud: AbilityHUD;
  private readonly sound = new SoundManager();
  private readonly fallbackSpawn: { x: number; y: number; z: number };
  
  private predictedPlayer: PredictedPlayer | null = null;
  private lastAppliedSnapshotVersion = -1;
  private lastTime = 0;
  private lastLocalFireTime = -Infinity;
  private footstepTimer = 0;
  private bobTime = 0;
  private currentFov = BASE_FOV;
  private isAlive = true;
  
  // Game evolution variables
  private activeWeaponIndex = 0;
  private loadedMapId = '';
  private mapMesh: THREE.Group | null = null;
  private damageShake = 0;
  private recoilShake = 0;

  constructor(
    container: HTMLElement,
    serverUrl: string,
    name: string,
    characterType: number,
    roomId = 'lobby'
  ) {
    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x060814); // Sci-fi dark space/sky color
    this.scene.fog = new THREE.Fog(0x060814, 25, 75);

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
    
    // Enable Premium Shadow Mapping
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    
    container.appendChild(this.renderer.domElement);

    // Directional light casting dynamic shadows
    const sun = new THREE.DirectionalLight(0xffffff, 2.5);
    sun.position.set(15, 30, 15);
    sun.castShadow = true;
    sun.shadow.mapSize.width = 2048;
    sun.shadow.mapSize.height = 2048;
    sun.shadow.camera.near = 0.5;
    sun.shadow.camera.far = 100;
    const d = 35;
    sun.shadow.camera.left = -d;
    sun.shadow.camera.right = d;
    sun.shadow.camera.top = d;
    sun.shadow.camera.bottom = -d;
    sun.shadow.bias = -0.0005;
    this.scene.add(sun);

    // Subtle blue neon ambient light
    this.scene.add(new THREE.AmbientLight(0x00a8ff, 0.4));
    this.scene.add(new THREE.AmbientLight(0xffffff, 0.6));

    this.remotePlayers = new RemotePlayerManager();
    this.scene.add(this.remotePlayers.root);

    this.tracers = new TracerManager();
    this.scene.add(this.tracers.root);

    this.combatHud = new CombatHud();
    this.hud = new Hud();
    this.scoreboard = new Scoreboard();
    this.minimap = new Minimap();
    this.abilityHud = new AbilityHUD();

    this.keyboard = new KeyboardState();
    const lockHint = document.getElementById('lock-hint');
    this.look = new PointerLookController(this.renderer.domElement, undefined, (locked) => {
      lockHint?.classList.toggle('hidden', locked);
    });
    this.mouse = new MouseState(this.renderer.domElement);

    this.fallbackSpawn = { x: 0, y: 0, z: 0 };
    this.network = new NetworkClient(serverUrl, name, characterType, roomId);

    window.addEventListener('resize', this.onResize);
    this.renderer.setAnimationLoop(this.tick);
  }

  private readonly onResize = (): void => {
    this.camera.aspect = window.innerWidth / window.innerHeight;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(window.innerWidth, window.innerHeight);
  };

  private syncWithServer(time: number): void {
    if (this.network.snapshotVersion === this.lastAppliedSnapshotVersion) return;
    this.lastAppliedSnapshotVersion = this.network.snapshotVersion;

    this.scoreboard.update([...this.network.players.values()]);

    // Update TDM HUD Scores & Timer
    const redScoreEl = document.getElementById('red-score');
    const blueScoreEl = document.getElementById('blue-score');
    const timerEl = document.getElementById('match-timer');
    
    if (redScoreEl) redScoreEl.innerText = String(this.network.redScore);
    if (blueScoreEl) blueScoreEl.innerText = String(this.network.blueScore);
    
    if (timerEl) {
      if (this.network.matchPhase === 'lobby') {
        timerEl.innerText = `LOBBY: ${this.network.matchTimer}s`;
      } else if (this.network.matchPhase === 'playing') {
        const m = Math.floor(this.network.matchTimer / 60);
        const s = this.network.matchTimer % 60;
        timerEl.innerText = `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
      } else if (this.network.matchPhase === 'victory') {
        timerEl.innerText = `VICTORY`;
      }
    }

    // Victory screen overlays
    const victoryOverlay = document.getElementById('victory-overlay');
    const victoryMsg = document.getElementById('victory-message');
    const victorySub = document.getElementById('victory-sub');
    
    if (victoryOverlay && victoryMsg && victorySub) {
      if (this.network.matchPhase === 'victory') {
        victoryOverlay.classList.remove('hidden');
        if (document.pointerLockElement) {
          document.exitPointerLock();
        }
        
        if (this.network.redScore > this.network.blueScore) {
          victoryMsg.innerText = 'RED TEAM WINS!';
          victoryMsg.className = 'red-win';
        } else if (this.network.blueScore > this.network.redScore) {
          victoryMsg.innerText = 'BLUE TEAM WINS!';
          victoryMsg.className = 'blue-win';
        } else {
          victoryMsg.innerText = 'DRAW MATCH';
          victoryMsg.className = 'draw';
        }
        victorySub.innerText = `Next match starts in ${this.network.matchTimer}s`;
      } else {
        victoryOverlay.classList.add('hidden');
      }
    }

    // Dynamic map loading architecture
    if (this.network.mapId && this.loadedMapId !== this.network.mapId) {
      this.loadedMapId = this.network.mapId;
      if (this.mapMesh) {
        this.scene.remove(this.mapMesh);
      }
      this.mapMesh = buildArena(getMap(this.network.mapId));
      this.scene.add(this.mapMesh);
    }

    const killedThisBatch = new Set(
      this.network.latestEvents.filter((e) => e.type === 'death').map((e) => e.victimId),
    );

    for (const event of this.network.latestEvents) {
      if (event.type === 'shot') {
        this.tracers.spawn(event, time);
        // Play weapon specific audio profile
        this.sound.playShoot(event.weaponIndex);

        if (event.targetId === this.network.playerId) {
          this.combatHud.flashDamage();
          this.damageShake = 0.25; // Trigger camera damage shake
        }
        if (event.shooterId === this.network.playerId && event.targetId) {
          this.hud.flashHitMarker(killedThisBatch.has(event.targetId));
          this.sound.playHit();
        }
      } else if (event.type === 'death') {
        const killer = this.network.players.get(event.killerId);
        const victim = this.network.players.get(event.victimId);
        const killerClass = killer ? (CHARACTERS[killer.characterType]?.name ?? 'Assault') : '';
        const victimClass = victim ? (CHARACTERS[victim.characterType]?.name ?? 'Assault') : '';
        
        const killerName = killer ? `${killer.name} [${killerClass}]` : 'Someone';
        const victimName = victim ? `${victim.name} [${victimClass}]` : 'someone';
        
        this.hud.addKillFeedEntry(killerName, victimName);
        this.sound.playDeath();
        if (event.victimId === this.network.playerId) {
          this.combatHud.showDeath(killer ? `${killer.name} [${killerClass}]` : undefined);
        }
      } else if (event.type === 'respawn' && event.playerId === this.network.playerId) {
        this.combatHud.hideDeath();
      }
    }

    const selfState = this.network.playerId ? this.network.players.get(this.network.playerId) : undefined;
    if (!selfState) return;
    this.isAlive = selfState.alive;
    this.hud.updateHealth(selfState.health);
    this.abilityHud.update(selfState);

    const activeMap = getMap(this.network.mapId);

    if (!this.predictedPlayer) {
      this.predictedPlayer = new PredictedPlayer(physicsFromPlayerState(selfState));
    } else {
      this.predictedPlayer.reconcile(selfState, this.network.lastProcessedInputSeq, activeMap);
    }
  }

  private readonly tick = (time: number): void => {
    const dt = this.lastTime === 0 ? 0 : Math.min((time - this.lastTime) / 1000, MAX_DT);
    this.lastTime = time;

    this.syncWithServer(time);

    if (this.keyboard.isKeyDown('Tab')) this.scoreboard.show();
    else this.scoreboard.hide();

    // Weapon Selection inputs (Digit1 = AR, Digit2 = Shotgun, Digit3 = Sniper)
    if (this.keyboard.isKeyDown('Digit1')) this.activeWeaponIndex = 0;
    else if (this.keyboard.isKeyDown('Digit2')) this.activeWeaponIndex = 1;
    else if (this.keyboard.isKeyDown('Digit3')) this.activeWeaponIndex = 2;

    this.weapon.setWeapon(this.activeWeaponIndex);
    const activeWeapon = (WEAPONS[this.activeWeaponIndex] || WEAPONS[0])!;

    // Update Weapon HUD text
    const weaponHud = document.getElementById('weapon-hud');
    if (weaponHud) {
      weaponHud.innerText = activeWeapon.name;
    }

    const input = this.keyboard.getMovementInput();
    const activeMap = getMap(this.network.mapId);
    let position = this.fallbackSpawn;
    
    const canPlay = this.isAlive && this.network.matchPhase === 'playing';
    
    if (this.predictedPlayer) {
      if (canPlay) {
        const command = this.predictedPlayer.predict(
          input,
          this.look.yaw,
          this.look.pitch,
          this.mouse.firing,
          this.activeWeaponIndex,
          this.keyboard.consumeAbilityUse(),
          dt,
          activeMap,
        );
        this.network.sendInput(command);
      }
      position = this.predictedPlayer.physics.position;
    }

    this.weapon.root.visible = canPlay;
    if (canPlay && this.mouse.firing && time - this.lastLocalFireTime >= activeWeapon.fireIntervalMs) {
      this.lastLocalFireTime = time;
      this.weapon.fire(activeWeapon.recoilKick);
      this.recoilShake = activeWeapon.recoilKick * 0.4;
    }
    this.weapon.update(dt);
    this.tracers.update(time, dt);

    const isMoving = input.moveX !== 0 || input.moveZ !== 0;
    const onGround = this.predictedPlayer?.physics.onGround ?? false;

    // Camera bobbing
    let bobY = 0;
    if (this.isAlive && isMoving && onGround) {
      this.bobTime += dt * (input.sprint ? 14 : 10);
      bobY = Math.sin(this.bobTime) * (input.sprint ? 0.08 : 0.04);

      // Footstep sounds
      this.footstepTimer += dt;
      const interval = input.sprint ? 0.3 : 0.45;
      if (this.footstepTimer >= interval) {
        this.footstepTimer = 0;
        this.sound.playFootstep(input.sprint);
      }
    } else {
      this.bobTime = 0;
      this.footstepTimer = 0;
    }

    // Apply camera shakes (decaying over time)
    this.damageShake = Math.max(0, this.damageShake - dt * 4);
    this.recoilShake = Math.max(0, this.recoilShake - dt * 6);
    const totalShake = this.damageShake + this.recoilShake;
    const shakeX = (Math.random() - 0.5) * totalShake;
    const shakeY = (Math.random() - 0.5) * totalShake;
    const shakeZ = (Math.random() - 0.5) * totalShake;

    this.camera.position.set(
      position.x + shakeX,
      position.y + EYE_HEIGHT + bobY + shakeY,
      position.z + shakeZ
    );
    this.camera.rotation.y = this.look.yaw;
    this.camera.rotation.x = this.look.pitch;

    const renderTime = time - INTERP_DELAY_MS;
    const interpolatedPlayers = this.network.snapshotBuffer.sample(renderTime);
    this.remotePlayers.sync(interpolatedPlayers, this.network.playerId, dt);

    // Render Minimap using local state and interpolated remote player states
    const selfState = this.network.playerId ? this.network.players.get(this.network.playerId) : undefined;
    if (selfState) {
      this.minimap.draw(
        selfState.position,
        this.look.yaw,
        selfState.team,
        interpolatedPlayers,
        activeMap
      );
    }

    // Sniper Scoping Zoom check
    const isScoping = this.activeWeaponIndex === 2 && this.mouse.scoping;
    document.getElementById('scope-overlay')?.classList.toggle('hidden', !isScoping);

    const targetFov = isScoping ? activeWeapon.fovZoom : (input.sprint && isMoving ? SPRINT_FOV : BASE_FOV);
    this.currentFov += (targetFov - this.currentFov) * Math.min(1, FOV_LERP_RATE * dt);
    this.camera.fov = this.currentFov;
    this.camera.updateProjectionMatrix();

    this.renderer.render(this.scene, this.camera);
  };
}
