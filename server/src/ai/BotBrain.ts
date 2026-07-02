import {
  type InputCommand,
  type PlayerState,
  type Vector3Like
} from '@multi-fps/shared';
import { World } from '../core/World.js';
import { findPath, NAV_NODES } from './navigation.js';

export type Difficulty = 'easy' | 'medium' | 'hard' | 'nightmare';
export type Personality = 'aggressive' | 'defensive' | 'sniper' | 'flanker';

interface AIDifficultyConfig {
  accuracySpread: number;
  aimSpeed: number; // radians per second
  reactionDelay: number; // seconds
  decisionInterval: number; // seconds
}

const DIFFICULTY_CONFIGS: Record<Difficulty, AIDifficultyConfig> = {
  easy: { accuracySpread: 0.08, aimSpeed: 1.8, reactionDelay: 0.6, decisionInterval: 0.5 },
  medium: { accuracySpread: 0.04, aimSpeed: 3.5, reactionDelay: 0.4, decisionInterval: 0.3 },
  hard: { accuracySpread: 0.015, aimSpeed: 7.0, reactionDelay: 0.2, decisionInterval: 0.15 },
  nightmare: { accuracySpread: 0.003, aimSpeed: 13.0, reactionDelay: 0.05, decisionInterval: 0.05 },
};

export class BotBrain {
  readonly playerId: string;
  readonly difficulty: Difficulty;
  readonly personality: Personality;
  
  private path: Vector3Like[] = [];
  private currentPathIndex = 0;
  private targetPlayerId: string | null = null;
  
  private reactionTimer = 0;
  private decisionTimer = 0;
  private aimYaw = 0;
  private aimPitch = 0;
  private weaponSelectTimer = 0;

  constructor(playerId: string, difficulty: Difficulty, personality: Personality) {
    this.playerId = playerId;
    this.difficulty = difficulty;
    this.personality = personality;
    this.decisionTimer = Math.random() * 0.5; // Stagger AI decision frames
  }

  update(dt: number, world: World, selfState: PlayerState): InputCommand {
    const config = DIFFICULTY_CONFIGS[this.difficulty];
    this.decisionTimer -= dt;
    this.weaponSelectTimer -= dt;

    // 1. Periodic AI Decision Tree Ticks
    if (this.decisionTimer <= 0) {
      this.decisionTimer = config.decisionInterval;
      this.tickAI(world, selfState);
    }

    // 2. Aiming & Attack Generation
    let fire = false;
    let targetYaw = selfState.yaw;
    let targetPitch = 0;

    if (this.targetPlayerId) {
      const target = world.getPlayerState(this.targetPlayerId);
      if (target && target.alive) {
        // Look towards target's chest/eye height
        const dx = target.position.x - selfState.position.x;
        const dy = (target.position.y + 1.4) - (selfState.position.y + 1.7);
        const dz = target.position.z - selfState.position.z;
        const distXZ = Math.hypot(dx, dz);

        targetYaw = Math.atan2(-dx, -dz);
        targetPitch = Math.atan2(dy, distXZ);

        // Advance reaction time
        if (this.reactionTimer > 0) {
          this.reactionTimer -= dt;
        } else {
          // Fire!
          fire = true;
        }
      } else {
        this.targetPlayerId = null;
      }
    }

    // Smoothly rotate aim direction towards target look angles
    let yawDiff = targetYaw - this.aimYaw;
    // Angle wrap to find shortest rotational path
    yawDiff = Math.atan2(Math.sin(yawDiff), Math.cos(yawDiff));
    this.aimYaw += Math.sign(yawDiff) * Math.min(Math.abs(yawDiff), config.aimSpeed * dt);

    const pitchDiff = targetPitch - this.aimPitch;
    this.aimPitch += Math.sign(pitchDiff) * Math.min(Math.abs(pitchDiff), config.aimSpeed * dt);

    // Apply aim jitter based on difficulty
    const jitter = config.accuracySpread * 0.3;
    const finalYaw = this.aimYaw + (Math.random() - 0.5) * jitter;
    const finalPitch = this.aimPitch + (Math.random() - 0.5) * jitter;

    // 3. Movement Generation (following path nodes)
    let moveX = 0;
    let moveZ = 0;
    let jump = false;

    if (this.path.length > 0 && this.currentPathIndex < this.path.length) {
      const nextNode = this.path[this.currentPathIndex]!;
      const dx = nextNode.x - selfState.position.x;
      const dy = nextNode.y - selfState.position.y;
      const dz = nextNode.z - selfState.position.z;
      const dist = Math.hypot(dx, dz);

      if (dist < 1.2) {
        // Move to next path node
        this.currentPathIndex++;
      } else {
        // Move forward along the direction of path node
        const moveYaw = Math.atan2(-dx, -dz);
        // Translate world movement vector relative to bot look yaw
        const relativeYaw = moveYaw - finalYaw;
        moveX = -Math.sin(relativeYaw);
        moveZ = -Math.cos(relativeYaw);

        // Normalize inputs
        const len = Math.hypot(moveX, moveZ);
        if (len > 0.1) {
          moveX /= len;
          moveZ /= len;
        }

        // Auto-jump if path node is elevated (stairs/catwalks) or blocked
        if (dy > 0.4 && selfState.onGround) {
          jump = true;
        }
      }
    }

    // 4. Weapon selection preferences based on personality
    let activeWeapon = selfState.activeWeapon;
    if (this.weaponSelectTimer <= 0) {
      this.weaponSelectTimer = 5.0; // Check weapon selection every 5 seconds
      if (this.personality === 'sniper') {
        activeWeapon = 2; // Sniper Rifle
      } else if (this.personality === 'aggressive') {
        activeWeapon = Math.random() < 0.6 ? 0 : 1; // AR or Shotgun
      } else {
        activeWeapon = Math.random() < 0.7 ? 0 : 2; // Balanced AR/Sniper
      }
    }

    return {
      seq: Math.floor(performance.now()),
      moveX,
      moveZ,
      yaw: finalYaw,
      pitch: finalPitch,
      jump,
      sprint: !fire && moveZ > 0.5, // Sprint when moving forward and not shooting
      fire,
      activeWeapon,
      abilityUse: Math.random() < 0.002, // Bots randomly trigger ability (~0.2% chance per tick ≈ every ~16s at 30hz)
    };
  }

  private tickAI(world: World, selfState: PlayerState): void {
    // 1. Scan for closest enemy player
    let closestEnemy: PlayerState | null = null;
    let minDist = Infinity;

    for (const player of world.getPlayerStates()) {
      if (!player.alive || player.id === this.playerId || player.team === selfState.team) continue;
      
      const dist = Math.hypot(player.position.x - selfState.position.x, player.position.z - selfState.position.z);
      if (dist < minDist) {
        minDist = dist;
        closestEnemy = player;
      }
    }

    // Line of sight check: if target is within weapon range (aggressive seeks closer combat, sniper stays far)
    if (closestEnemy) {
      const maxDetectionRange = this.personality === 'sniper' ? 100 : 45;
      if (minDist <= maxDetectionRange) {
        if (this.targetPlayerId !== closestEnemy.id) {
          this.targetPlayerId = closestEnemy.id;
          // Set reaction lag based on difficulty
          this.reactionTimer = DIFFICULTY_CONFIGS[this.difficulty].reactionDelay;
        }
      } else {
        this.targetPlayerId = null;
      }
    } else {
      this.targetPlayerId = null;
    }

    // 2. Pathfinding Logic
    if (this.targetPlayerId) {
      const target = world.getPlayerState(this.targetPlayerId);
      if (target) {
        // If aggressive, path directly to target
        if (this.personality === 'aggressive' || Math.random() < 0.4) {
          this.path = findPath(selfState.position, target.position);
          this.currentPathIndex = 0;
        }
      }
    } else {
      // Idle patrol: if path is finished, pick a random nav node on map
      if (this.path.length === 0 || this.currentPathIndex >= this.path.length) {
        const randomNode = NAV_NODES[Math.floor(Math.random() * NAV_NODES.length)]!;
        this.path = findPath(selfState.position, randomNode.position);
        this.currentPathIndex = 0;
      }
    }
  }
}
