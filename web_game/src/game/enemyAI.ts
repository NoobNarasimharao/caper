import { ENCOUNTER_CONSTANTS, type CircleObstacle } from './constants';
import { angleDiff, normalize2D, resolveWorldCollisions } from './collision';
import type { EnemyArchetype } from '../types';

export type EnemyState =
  | 'idle'
  | 'patrol'
  | 'chase'
  | 'flank'
  | 'guard'
  | 'windup'
  | 'attack'
  | 'stagger'
  | 'defeated';

export interface EnemyAttackCallback {
  onHitPlayer?: (damage: number, enemy: EnemySimulation) => void;
  onFeedback?: (text: string, color: string, enemy: EnemySimulation, scale?: number) => void;
}

/**
 * Archetype-differentiated Enemy AI state machine grounded in Unity EnemyController.cs
 * plus canonical archetype behaviour_config from algorithm/generation/archetypes.py &
 * commander aura buff (+0.20) from simulation/outcome_model.py.
 */
export class EnemySimulation {
  public readonly id: string;
  public readonly archetype: EnemyArchetype;
  public readonly factionId: string;
  public readonly radius = ENCOUNTER_CONSTANTS.enemyRadius;

  public x: number;
  public z: number;
  public homeX: number;
  public homeZ: number;
  public yawRad = 0;

  public health: number;
  public readonly maxHealth: number;
  public state: EnemyState = 'chase';
  public isAlive = true;
  public isGuarding = false;
  public isBuffedByCommander = false;

  public attackTimer = 0;
  public windupTimer = 0;
  public staggerTimer = 0;
  public evadeCooldown = 0;
  public guardTimer = 0;
  public hitFlashTimer = 0;
  public attackSwingTimer = 0;
  public deathTimer = 0;
  public stridePhase = 0;
  public moveSpeedCurrent = 0;

  private readonly flankPhase: number;
  private readonly strafeSign: number;
  private elapsedTime = 0;
  private sidestepTimer = 0;
  private sidestepDir = 1;
  private patrolAngle = 0;

  constructor(
    id: string,
    archetype: EnemyArchetype,
    factionId: string,
    spawnX: number,
    spawnZ: number,
    indexSeed: number,
    private readonly callbacks: EnemyAttackCallback = {}
  ) {
    this.id = id;
    this.archetype = archetype;
    this.factionId = factionId;
    this.x = spawnX;
    this.z = spawnZ;
    this.homeX = spawnX;
    this.homeZ = spawnZ;
    this.maxHealth = archetype.max_health;
    this.health = archetype.max_health;
    this.flankPhase = indexSeed * 1.87;
    this.strafeSign = indexSeed % 2 === 0 ? 1 : -1;
    this.patrolAngle = indexSeed * 1.25;
  }

  private windupDuration(): number {
    if (this.archetype.archetype_id === 'elite') return 0.56;
    if (this.archetype.archetype_id === 'commander') return 0.44;
    if (this.archetype.archetype_id === 'guard') return 0.36;
    return 0.22; // scout strikes briskly
  }

  private effectiveAttackCooldown(): number {
    const base = this.archetype.attack_cooldown;
    if (this.archetype.archetype_id === 'scout') return base * 0.85;
    if (this.archetype.archetype_id === 'elite') return base * 1.2;
    return base;
  }

  public getEffectiveDamage(): number {
    const mult = this.isBuffedByCommander && this.archetype.archetype_id !== 'commander'
      ? 1.0 + ENCOUNTER_CONSTANTS.commanderDamageBuff
      : 1.0;
    return this.archetype.attack_damage * mult;
  }

  update(
    dt: number,
    playerX: number,
    playerZ: number,
    playerDead: boolean,
    allies: EnemySimulation[],
    obstacles: CircleObstacle[],
    worldHalfExtent: number,
    arenaCenter?: { x: number; z: number; radius: number }
  ): void {
    this.elapsedTime += dt;
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    if (this.attackSwingTimer > 0) this.attackSwingTimer = Math.max(0, this.attackSwingTimer - dt);
    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
    if (this.evadeCooldown > 0) this.evadeCooldown = Math.max(0, this.evadeCooldown - dt);

    if (!this.isAlive) {
      this.deathTimer += dt;
      this.moveSpeedCurrent = 0;
      this.state = 'defeated';
      return;
    }

    // Commander aura check
    this.isBuffedByCommander = false;
    if (this.archetype.archetype_id !== 'commander') {
      for (const ally of allies) {
        if (ally.isAlive && ally.archetype.archetype_id === 'commander') {
          const d = Math.hypot(this.x - ally.x, this.z - ally.z);
          if (d <= ENCOUNTER_CONSTANTS.commanderAuraRadius) {
            this.isBuffedByCommander = true;
            break;
          }
        }
      }
    }

    if (this.staggerTimer > 0) {
      this.staggerTimer -= dt;
      this.state = 'stagger';
      this.moveSpeedCurrent = 0;
      this.isGuarding = false;
      return;
    }

    const dx = playerX - this.x;
    const dz = playerZ - this.z;
    const dist = Math.hypot(dx, dz);
    const toPlayer = normalize2D(dx, dz);

    if (playerDead) {
      this.state = 'idle';
      this.isGuarding = false;
      this.moveSpeedCurrent = 0;
      return;
    }

    // Windup -> strike
    if (this.state === 'windup') {
      this.windupTimer -= dt;
      this.yawRad += angleDiff(Math.atan2(toPlayer.x, toPlayer.z), this.yawRad) * Math.min(1, dt * 10);
      this.moveSpeedCurrent = 0;
      if (this.windupTimer <= 0) {
        this.state = 'attack';
        this.attackSwingTimer = 0.28;
        this.attackTimer = this.effectiveAttackCooldown();
        const reachBonus = this.archetype.archetype_id === 'elite' ? 0.55 : 0.35;
        if (dist <= this.archetype.attack_range + reachBonus) {
          this.callbacks.onHitPlayer?.(this.getEffectiveDamage(), this);
        }
        this.state = 'chase';
      }
      return;
    }

    // Scout evasive sidestep impulse
    if (this.sidestepTimer > 0) {
      this.sidestepTimer -= dt;
      const rightX = -toPlayer.z * this.sidestepDir;
      const rightZ = toPlayer.x * this.sidestepDir;
      const evadeSpd = this.archetype.movement_speed * 1.35;
      this.x += rightX * evadeSpd * dt;
      this.z += rightZ * evadeSpd * dt;
      this.moveSpeedCurrent = evadeSpd;
      this.stridePhase += dt * evadeSpd * 2.0;
      this.yawRad = Math.atan2(toPlayer.x, toPlayer.z);
      resolveWorldCollisions(this, obstacles, worldHalfExtent, arenaCenter);
      return;
    }

    // Patrol if far outside detection radius
    if (dist > this.archetype.detection_radius * 1.35) {
      this.state = 'patrol';
      this.isGuarding = false;
      this.patrolAngle += dt * 0.45;
      const targetX = this.homeX + Math.cos(this.patrolAngle) * 3.5;
      const targetZ = this.homeZ + Math.sin(this.patrolAngle) * 3.5;
      const pDir = normalize2D(targetX - this.x, targetZ - this.z);
      const spd = this.archetype.movement_speed * 0.42;
      this.x += pDir.x * spd * dt;
      this.z += pDir.z * spd * dt;
      this.yawRad += angleDiff(Math.atan2(pDir.x, pDir.z), this.yawRad) * Math.min(1, dt * 8);
      this.moveSpeedCurrent = spd;
      this.stridePhase += dt * spd * 1.6;
      resolveWorldCollisions(this, obstacles, worldHalfExtent, arenaCenter);
      return;
    }

    // Engage: initiate attack when inside attack range and off cooldown
    if (dist <= this.archetype.attack_range && this.attackTimer <= 0) {
      this.isGuarding = false;
      this.state = 'windup';
      this.windupTimer = this.windupDuration();
      this.moveSpeedCurrent = 0;
      if (this.archetype.archetype_id === 'elite') {
        this.callbacks.onFeedback?.('HEAVY!', '#fb923c', this, 0.9);
      }
      return;
    }

    // Archetype-specific steering & guard posture
    const beh = this.archetype.behaviour_config;
    let steerX = toPlayer.x;
    let steerZ = toPlayer.z;
    let speed = this.archetype.movement_speed;
    this.isGuarding = false;

    if (this.archetype.archetype_id === 'scout') {
      // Skirmisher flanker: weaves laterally via sin(t*1.3 + phase) * 1.5 (exact Unity EnemyController formula)
      const rightX = -toPlayer.z;
      const rightZ = toPlayer.x;
      const weave = Math.sin(this.elapsedTime * 1.3 + this.flankPhase) * 1.5 * beh.flank_tendency;
      if (dist < 4.8 && this.attackTimer > 0.25) {
        // Circle & dart when recovering
        steerX = rightX * this.strafeSign * 0.95 - toPlayer.x * 0.35;
        steerZ = rightZ * this.strafeSign * 0.95 - toPlayer.z * 0.35;
        this.state = 'flank';
      } else {
        steerX = toPlayer.x + rightX * weave * 0.55;
        steerZ = toPlayer.z + rightZ * weave * 0.55;
        this.state = 'flank';
      }
    } else if (this.archetype.archetype_id === 'guard') {
      // Frontline guard: raises shield steadily when approaching or cooling down
      const wantsGuard = dist < 7.5 && (this.attackTimer > 0 || dist > this.archetype.attack_range * 1.05);
      if (wantsGuard && beh.guard_tendency >= 0.6) {
        this.isGuarding = true;
        this.guardTimer += dt;
        speed *= 0.68;
        this.state = 'guard';
      } else {
        this.state = 'chase';
      }
    } else if (this.archetype.archetype_id === 'elite') {
      // Heavy tank: slow implacable advance, intermittent guard stance while recovering
      if (this.attackTimer > 0.45 && dist < 5.5) {
        this.isGuarding = true;
        speed *= 0.55;
        this.state = 'guard';
      } else {
        this.state = 'chase';
      }
    } else if (this.archetype.archetype_id === 'commander') {
      // Tactical commander: prefers mid-range spacing when allies remain alive so aura covers squad
      const aliveAllies = allies.filter((a) => a.isAlive && a.id !== this.id);
      if (aliveAllies.length > 0 && dist < 4.6 && this.attackTimer > 0.2) {
        const rightX = -toPlayer.z;
        const rightZ = toPlayer.x;
        steerX = -toPlayer.x * 0.55 + rightX * this.strafeSign * 0.65;
        steerZ = -toPlayer.z * 0.55 + rightZ * this.strafeSign * 0.65;
        this.state = 'flank';
        speed *= 0.85;
      } else {
        this.state = 'chase';
      }
    }

    // Soft ally repulsion
    for (const ally of allies) {
      if (!ally.isAlive || ally.id === this.id) continue;
      const adx = this.x - ally.x;
      const adz = this.z - ally.z;
      const ad = Math.hypot(adx, adz);
      if (ad > 0.01 && ad < 2.2) {
        const push = (2.2 - ad) * 0.6;
        steerX += (adx / ad) * push;
        steerZ += (adz / ad) * push;
      }
    }

    const sNorm = normalize2D(steerX, steerZ);
    if (dist > this.archetype.attack_range * 0.88 || this.state === 'flank') {
      this.x += sNorm.x * speed * dt;
      this.z += sNorm.z * speed * dt;
      this.moveSpeedCurrent = speed;
      this.stridePhase += dt * speed * 1.7;
    } else {
      this.moveSpeedCurrent = 0;
    }

    if (toPlayer.len > 0.01) {
      this.yawRad += angleDiff(Math.atan2(toPlayer.x, toPlayer.z), this.yawRad) * Math.min(1, dt * 11);
    }
    resolveWorldCollisions(this, obstacles, worldHalfExtent, arenaCenter);
  }

  /** Trigger scout reactive sidestep when player swings nearby (deterministic probability helper for testing). */
  tryEvadeIncomingSwing(roll01: number): boolean {
    if (!this.isAlive || this.evadeCooldown > 0 || this.state === 'windup') return false;
    if (this.archetype.behaviour_config.dodge_tendency < 0.5) return false;
    if (roll01 < this.archetype.behaviour_config.dodge_tendency * 0.45) {
      this.sidestepTimer = 0.24;
      this.sidestepDir = roll01 < 0.2 ? -1 : 1;
      this.evadeCooldown = 2.6;
      this.callbacks.onFeedback?.('EVADE!', '#facc15', this, 0.88);
      return true;
    }
    return false;
  }

  receiveDamage(rawDamage: number, attackerX: number, attackerZ: number): { taken: number; killed: boolean } {
    if (!this.isAlive || rawDamage <= 0) return { taken: 0, killed: false };

    let dmg = rawDamage;
    let label = `-${Math.round(dmg)}`;
    let color = '#fef08a';

    // Frontal guard mitigation for guards & shielded elites/commanders
    if (this.isGuarding) {
      const toAtk = normalize2D(attackerX - this.x, attackerZ - this.z);
      const fwdDot = Math.sin(this.yawRad) * toAtk.x + Math.cos(this.yawRad) * toAtk.z;
      if (fwdDot > 0.1) {
        const shieldMit = this.archetype.archetype_id === 'guard' ? 0.5 : 0.35;
        dmg = rawDamage * (1 - shieldMit);
        label = `GUARD -${Math.round(dmg)}`;
        color = '#93c5fd';
      }
    }

    this.health = Math.max(0, this.health - dmg);
    this.hitFlashTimer = 0.14;
    if (this.archetype.archetype_id !== 'elite' && !this.isGuarding) {
      this.staggerTimer = 0.12;
    }

    const kb = normalize2D(this.x - attackerX, this.z - attackerZ);
    const kbAmt = this.archetype.archetype_id === 'elite' ? 0.22 : 0.45;
    this.x += kb.x * kbAmt;
    this.z += kb.z * kbAmt;

    this.callbacks.onFeedback?.(label, color, this, 0.95);

    if (this.health <= 0) {
      this.isAlive = false;
      this.state = 'defeated';
      this.deathTimer = 0;
      this.callbacks.onFeedback?.('DEFEATED', '#cbd5e1', this, 1.0);
      return { taken: dmg, killed: true };
    }
    return { taken: dmg, killed: false };
  }
}
