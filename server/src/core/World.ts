import {
  EYE_HEIGHT,
  MAX_HEALTH,
  RESPAWN_DELAY_MS,
  WEAPONS,
  CHARACTERS,
  getMap,
  computeAimDirection,
  stepPlayerPhysics,
  type GameEvent,
  type InputCommand,
  type PlayerPhysicsState,
  type PlayerState,
  type Vector3Like,
  type MapDefinition,
} from '@multi-fps/shared';
import { resolveHitscan } from '../game/hitscan.js';
import { AbilityManager } from '../game/AbilityManager.js';
import { BotBrain, type Difficulty, type Personality } from '../ai/BotBrain.js';

interface ServerPlayer {
  id: string;
  name: string;
  physics: PlayerPhysicsState;
  pitch: number;
  health: number;
  alive: boolean;
  score: number;
  activeWeapon: number; // index of WEAPONS
  respawnAt: number; // ms, tick-based clock -- only meaningful while dead
  lastFireTime: number; // ms, deterministic tick-based clock (see Room)
  pendingInputs: InputCommand[];
  lastQueuedSeq: number;
  lastProcessedInputSeq: number;
  characterType: number;
  team: number; // 1 = Red, 2 = Blue
}

const NEUTRAL_INPUT = { moveX: 0, moveZ: 0, jump: false, sprint: false, activeWeapon: 0 };
const DEFAULT_SPAWN: Vector3Like = { x: 0, y: 0, z: 0 };

function toPlayerState(player: ServerPlayer, chargeRatio: number, abilityActive: boolean): PlayerState {
  return {
    id: player.id,
    name: player.name,
    position: player.physics.position,
    velocity: player.physics.velocity,
    yaw: player.physics.yaw,
    onGround: player.physics.onGround,
    health: player.health,
    alive: player.alive,
    score: player.score,
    activeWeapon: player.activeWeapon,
    characterType: player.characterType,
    team: player.team,
    abilityChargeRatio: chargeRatio,
    abilityActive,
  };
}

function distance(a: Vector3Like, b: Vector3Like): number {
  return Math.hypot(a.x - b.x, a.y - b.y, a.z - b.z);
}

/**
 * Authoritative game state: every connected player's physics + combat
 * state, driven entirely by shared, framework-free logic (stepPlayerPhysics
 * for movement, resolveHitscan for shooting) -- the same functions the
 * client uses for prediction/cosmetics, so results agree by construction.
 * No networking concerns live here.
 */
export class World {
  private readonly players = new Map<string, ServerPlayer>();
  private nextSpawnIndex = 0;
  readonly map: MapDefinition;
  readonly mapId: string;

  // Match Flow state parameters
  matchPhase: 'lobby' | 'playing' | 'victory' = 'lobby';
  matchTimer = 30; // 30s lobby countdown
  redScore = 0;
  blueScore = 0;
  private accumTimer = 0; // accumulated fractional seconds

  private readonly bots: BotBrain[] = [];
  private readonly abilities = new AbilityManager();

  constructor(mapId: string = 'facility-01') {
    this.mapId = mapId;
    this.map = getMap(mapId);
  }

  addPlayer(id: string, name: string, characterType: number = 0): PlayerState {
    const physics: PlayerPhysicsState = {
      position: { x: 0, y: 0, z: 0 },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: 0,
      onGround: true,
    };

    // Balance teams: assign player to the team with fewer active players
    const redCount = [...this.players.values()].filter((p) => p.team === 1).length;
    const blueCount = [...this.players.values()].filter((p) => p.team === 2).length;
    const team = redCount <= blueCount ? 1 : 2;

    const player: ServerPlayer = {
      id,
      name,
      physics,
      pitch: 0,
      health: MAX_HEALTH,
      alive: true,
      score: 0,
      activeWeapon: 0,
      respawnAt: 0,
      lastFireTime: -Infinity,
      pendingInputs: [],
      lastQueuedSeq: 0,
      lastProcessedInputSeq: 0,
      characterType,
      team,
    };
    physics.position = { ...this.pickSpawnPoint(id) };
    this.players.set(id, player);
    this.abilities.register(id, characterType);

    return toPlayerState(player, 1, false);
  }

  addBot(id: string, name: string, difficulty: Difficulty, personality: Personality, characterType: number): PlayerState {
    const state = this.addPlayer(id, name, characterType);
    this.bots.push(new BotBrain(id, difficulty, personality));
    return state;
  }

  removePlayer(id: string): void {
    this.players.delete(id);
    this.abilities.unregister(id);
    const idx = this.bots.findIndex((b) => b.playerId === id);
    if (idx !== -1) {
      this.bots.splice(idx, 1);
    }
  }

  configureBots(count: number, difficulty: 'easy' | 'medium' | 'hard' | 'nightmare' | 'balanced'): void {
    const targetCount = Math.max(0, Math.min(32, count));
    const currentCount = this.bots.length;

    if (targetCount < currentCount) {
      // Remove excess bots
      const numToRemove = currentCount - targetCount;
      for (let i = 0; i < numToRemove; i++) {
        const bot = this.bots[this.bots.length - 1];
        if (bot) {
          this.removePlayer(bot.playerId);
        }
      }
    } else if (targetCount > currentCount) {
      // Add new bots
      const numToAdd = targetCount - currentCount;
      const difficulties: Difficulty[] = ['easy', 'medium', 'hard', 'nightmare'];
      const personalities: Personality[] = ['aggressive', 'defensive', 'sniper', 'flanker'];

      for (let i = 0; i < numToAdd; i++) {
        const botIndex = currentCount + i + 1;
        const botId = `bot-${botIndex}`;
        const name = `TDM-Bot-${botIndex}`;
        const diff = difficulty === 'balanced' ? difficulties[i % difficulties.length]! : difficulty;
        const pers = personalities[i % personalities.length]!;
        const charType = i % 5;
        this.addBot(botId, name, diff, pers, charType);
      }
    }

    // Reset bot brains if globally overriding difficulty
    if (difficulty !== 'balanced') {
      const oldBots = [...this.bots];
      this.bots.length = 0;
      for (const oldBot of oldBots) {
        this.bots.push(new BotBrain(oldBot.playerId, difficulty, oldBot.personality));
      }
    }
  }

  queueInput(id: string, input: InputCommand): void {
    const player = this.players.get(id);
    if (!player) return;
    if (input.seq <= player.lastQueuedSeq) return; // stale, duplicate, or out-of-order
    player.lastQueuedSeq = input.seq;
    player.pendingInputs.push(input);
  }

  /**
   * Advances every player by one fixed tick, respawns anyone whose timer
   * has elapsed, and resolves any fire inputs. Movement runs first for
   * *all* alive players, then fire is resolved against everyone's
   * now-current position -- so hit results don't depend on player
   * iteration order (no "whoever gets processed first" advantage).
   */
  tick(dt: number, nowMs: number): GameEvent[] {
    // 1. Tick match timer
    this.accumTimer += dt;
    if (this.accumTimer >= 1.0) {
      this.accumTimer -= 1.0;
      this.matchTimer = Math.max(0, this.matchTimer - 1);
    }

    // 2. Match Phase transitions
    if (this.matchPhase === 'lobby') {
      if (this.matchTimer <= 0) {
        this.startMatch();
      }
    } else if (this.matchPhase === 'playing') {
      if (this.matchTimer <= 0 || this.redScore >= 30 || this.blueScore >= 30) {
        this.endMatch();
      }
    } else if (this.matchPhase === 'victory') {
      if (this.matchTimer <= 0) {
        this.returnToLobby();
      }
      // Freeze inputs during victory screens
      for (const player of this.players.values()) {
        player.pendingInputs = [];
      }
      return [];
    }

    // Tick Bot AI inputs before applying physics
    for (const bot of this.bots) {
      const selfState = this.getPlayerState(bot.playerId);
      if (selfState && selfState.alive) {
        const input = bot.update(dt, this, selfState);
        this.queueInput(bot.playerId, input);
      }
    }

    const events: GameEvent[] = [];
    const firing: ServerPlayer[] = [];

    for (const player of this.players.values()) {
      if (!player.alive && nowMs >= player.respawnAt) {
        this.respawn(player);
        events.push({ type: 'respawn', playerId: player.id, position: { ...player.physics.position } });
      }

      if (!player.alive) {
        player.pendingInputs = [];
        continue;
      }

      const input = player.pendingInputs.at(-1);
      player.pendingInputs = [];

      if (input) {
        player.physics.yaw = input.yaw;
        player.pitch = input.pitch;
        player.activeWeapon = Math.max(0, Math.min(WEAPONS.length - 1, input.activeWeapon));
        player.lastProcessedInputSeq = input.seq;
        if (input.fire) firing.push(player);
      }

      // Apply ability for this tick
      const abilityResult = this.abilities.tick(
        player.id,
        dt,
        input?.abilityUse === true,
        player.health,
        MAX_HEALTH,
      );
      if (abilityResult.heal > 0) {
        player.health = Math.min(MAX_HEALTH, player.health + abilityResult.heal);
      }
      if (abilityResult.activated) {
        events.push({ type: 'ability', playerId: player.id, abilityType: CHARACTERS[player.characterType]?.abilityType ?? 'adrenaline' });
      }

      // Speed multiplier applied via movement scale
      const speedMult = abilityResult.effects.speedMultiplier;
      const movement = input
        ? { moveX: input.moveX * speedMult, moveZ: input.moveZ * speedMult, jump: input.jump, sprint: input.sprint }
        : NEUTRAL_INPUT;
      player.physics = stepPlayerPhysics(player.physics, movement, dt, this.map);
    }

    for (const player of firing) {
      const weapon = (WEAPONS[player.activeWeapon] || WEAPONS[0])!;
      if (nowMs - player.lastFireTime < weapon.fireIntervalMs) continue;
      player.lastFireTime = nowMs;
      events.push(...this.resolveFire(player, nowMs));
    }
    return events;
  }

  private startMatch(): void {
    this.matchPhase = 'playing';
    this.matchTimer = 180; // 3-minute match
    this.redScore = 0;
    this.blueScore = 0;
    this.accumTimer = 0;
    for (const player of this.players.values()) {
      player.score = 0;
      this.respawn(player);
    }
  }

  private endMatch(): void {
    this.matchPhase = 'victory';
    this.matchTimer = 10; // 10 seconds post-match victory screen
    this.accumTimer = 0;
  }

  private returnToLobby(): void {
    this.matchPhase = 'lobby';
    this.matchTimer = 20; // 20s lobby countdown
    this.accumTimer = 0;
    for (const player of this.players.values()) {
      player.score = 0;
      this.respawn(player);
    }
  }

  private resolveFire(shooter: ServerPlayer, nowMs: number): GameEvent[] {
    const weapon = (WEAPONS[shooter.activeWeapon] || WEAPONS[0])!;
    const origin = {
      x: shooter.physics.position.x,
      y: shooter.physics.position.y + EYE_HEIGHT,
      z: shooter.physics.position.z,
    };
    const targets = [...this.players.values()]
      .filter((p) => p.id !== shooter.id && p.alive && p.team !== shooter.team) // Block friendly fire
      .map((p) => ({ id: p.id, position: p.physics.position }));

    const events: GameEvent[] = [];

    // Fire correct number of pellets
    for (let pIndex = 0; pIndex < weapon.pellets; pIndex++) {
      // Perturb pitch/yaw by weapon spread
      const pYaw = shooter.physics.yaw + (Math.random() - 0.5) * weapon.spread;
      const pPitch = shooter.pitch + (Math.random() - 0.5) * weapon.spread;
      const dir = computeAimDirection(pYaw, pPitch);

      const result = resolveHitscan(origin, dir, targets, this.map, weapon.range);

      let damage: number | undefined;
      let target: ServerPlayer | undefined;
      if (result.targetId) {
        target = this.players.get(result.targetId);
        if (target) {
          target.health = Math.max(0, target.health - weapon.damage);
          damage = weapon.damage;
        }
      }

      events.push({
        type: 'shot',
        shooterId: shooter.id,
        origin,
        hitPoint: result.hitPoint,
        targetId: result.targetId,
        damage,
        weaponIndex: shooter.activeWeapon,
      });

      if (target && target.health > 0 && this.abilities.isActive(target.id)) {
        const damageMultiplier = 0.3; // Iron Fortress: heavy has 70% damage reduction when ability active
        // Only apply if the target is Heavy (fortress ability)
        const targetCharDef = CHARACTERS[target.characterType];
        if (targetCharDef?.abilityType === 'fortress') {
          target.health = Math.min(MAX_HEALTH, target.health + (weapon.damage * (1 - damageMultiplier)));
        }
      }

      if (target && target.health <= 0) {
        target.alive = false;
        target.respawnAt = nowMs + RESPAWN_DELAY_MS;
        shooter.score += 1;
        
        // Track TDM team score
        if (shooter.team === 1) this.redScore += 1;
        else if (shooter.team === 2) this.blueScore += 1;

        events.push({ type: 'death', victimId: target.id, killerId: shooter.id });
      }
    }

    return events;
  }

  private respawn(player: ServerPlayer): void {
    player.physics = {
      position: { ...this.pickSpawnPoint(player.id) },
      velocity: { x: 0, y: 0, z: 0 },
      yaw: player.physics.yaw,
      onGround: true,
    };
    player.health = MAX_HEALTH;
    player.alive = true;
  }

  private pickSpawnPoint(excludeId: string): Vector3Like {
    const enemies = [...this.players.values()].filter((p) => p.id !== excludeId && p.alive);
    if (enemies.length === 0) {
      const spawn = this.map.spawnPoints[this.nextSpawnIndex % this.map.spawnPoints.length] ?? DEFAULT_SPAWN;
      this.nextSpawnIndex += 1;
      return spawn;
    }

    let best = this.map.spawnPoints[0] ?? DEFAULT_SPAWN;
    let bestMinDistance = -Infinity;
    for (const candidate of this.map.spawnPoints) {
      const minDistance = Math.min(...enemies.map((enemy) => distance(candidate, enemy.physics.position)));
      if (minDistance > bestMinDistance) {
        bestMinDistance = minDistance;
        best = candidate;
      }
    }
    return best;
  }

  getPlayerState(id: string): PlayerState | undefined {
    const player = this.players.get(id);
    if (!player) return undefined;
    return toPlayerState(player, this.abilities.getChargeRatio(id), this.abilities.isActive(id));
  }

  getPlayerStates(): PlayerState[] {
    return [...this.players.values()].map((p) =>
      toPlayerState(p, this.abilities.getChargeRatio(p.id), this.abilities.isActive(p.id))
    );
  }

  getLastProcessedInputSeq(id: string): number {
    return this.players.get(id)?.lastProcessedInputSeq ?? 0;
  }

  get playerCount(): number {
    return this.players.size;
  }
}
