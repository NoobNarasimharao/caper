import { PLAYER_CONSTANTS, type CircleObstacle } from './constants';
import { angleDiff, normalize2D, resolveWorldCollisions } from './collision';
import type { EncounterTelemetry } from '../types';

export interface PlayerInputState {
  moveX: number; // -1 left .. +1 right
  moveZ: number; // -1 back .. +1 forward
  attackPressed: boolean;
  blockHeld: boolean;
  blockJustPressed: boolean;
  dodgePressed: boolean;
  cameraForwardX: number;
  cameraForwardZ: number;
  cameraRightX: number;
  cameraRightZ: number;
}

export interface PlayerTelemetryAccumulator {
  encounterId: string;
  combatDurationSec: number;
  damageDealt: number;
  damageReceived: number;
  damageMitigated: number;
  offensiveActions: number;
  defensiveActions: number;
  evasiveActions: number;
  resourcesConsumed: number;
  resourcesAvailable: number;
  enemiesDefeated: number;
  totalEnemies: number;
  difficultyHint: number;
}

export interface AttackEvent {
  centerX: number;
  centerZ: number;
  radius: number;
  damage: number;
  forwardX: number;
  forwardZ: number;
}

export interface PlayerCombatCallback {
  onFeedback?: (text: string, color: string, scale?: number) => void;
  onDamaged?: (amount: number, mitigated: number, dodged: boolean) => void;
  onAttackSwing?: (event: AttackEvent) => void;
}

/** Pure simulation port of PlayerController.cs + PlayerTelemetry.cs. */
export class PlayerSimulation {
  public x: number = PLAYER_CONSTANTS.spawnPosition.x;
  public y = 0;
  public z: number = PLAYER_CONSTANTS.spawnPosition.z;
  public yawRad = 0;
  public readonly radius = PLAYER_CONSTANTS.radius;

  public health: number = PLAYER_CONSTANTS.maxHealth;
  public readonly maxHealth: number = PLAYER_CONSTANTS.maxHealth;
  public stamina: number = PLAYER_CONSTANTS.maxStamina;
  public readonly maxStamina: number = PLAYER_CONSTANTS.maxStamina;

  public isBlocking = false;
  public isDodging = false;
  public isDead = false;

  public attackTimer = 0;
  public attackCooldownRemaining = 0;
  public dodgeTimer = 0;
  public hitFlashTimer = 0;
  public moveSpeedCurrent = 0;
  public stridePhase = 0;

  private dodgeDirX = 0;
  private dodgeDirZ = 1;
  private encounterActive = false;
  private telemetry: PlayerTelemetryAccumulator;

  constructor(private readonly callbacks: PlayerCombatCallback = {}) {
    this.telemetry = this.makeBlankTelemetry('', 0, 0.5);
  }

  private makeBlankTelemetry(encounterId: string, totalEnemies: number, difficultyHint: number): PlayerTelemetryAccumulator {
    return {
      encounterId,
      combatDurationSec: 0,
      damageDealt: 0,
      damageReceived: 0,
      damageMitigated: 0,
      offensiveActions: 0,
      defensiveActions: 0,
      evasiveActions: 0,
      resourcesConsumed: 0,
      resourcesAvailable: this.maxStamina,
      enemiesDefeated: 0,
      totalEnemies,
      difficultyHint,
    };
  }

  startEncounterTelemetry(encounterId: string, totalEnemies: number, difficultyHint: number): void {
    this.encounterActive = true;
    this.telemetry = this.makeBlankTelemetry(encounterId, totalEnemies, difficultyHint);
  }

  stopEncounterTelemetry(): void {
    this.encounterActive = false;
  }

  getActiveTelemetry(): Readonly<PlayerTelemetryAccumulator> {
    return this.telemetry;
  }

  recordEnemyDefeated(): void {
    if (this.encounterActive) this.telemetry.enemiesDefeated += 1;
  }

  recordDamageDealt(amount: number): void {
    if (this.encounterActive && amount > 0) this.telemetry.damageDealt += amount;
  }

  finalizeTelemetry(completed: boolean, abandoned: boolean, studySessionId?: string | null, conditionLabel?: string | null): EncounterTelemetry {
    this.encounterActive = false;
    return {
      encounter_id: this.telemetry.encounterId,
      completed,
      abandoned,
      player_survived: !this.isDead && this.health > 0,
      combat_duration_sec: Math.max(0.5, this.telemetry.combatDurationSec),
      damage_dealt: this.telemetry.damageDealt,
      damage_received: this.telemetry.damageReceived,
      damage_mitigated: this.telemetry.damageMitigated,
      offensive_actions: this.telemetry.offensiveActions,
      defensive_actions: this.telemetry.defensiveActions,
      evasive_actions: this.telemetry.evasiveActions,
      resources_consumed: this.telemetry.resourcesConsumed,
      resources_available: Math.max(this.maxStamina, this.telemetry.resourcesAvailable),
      player_max_health: this.maxHealth,
      enemies_defeated: this.telemetry.enemiesDefeated,
      total_enemies: Math.max(1, this.telemetry.totalEnemies),
      encounter_difficulty_hint: this.telemetry.difficultyHint,
      study_session_id: studySessionId ?? null,
      condition_label: conditionLabel ?? null,
    };
  }

  restoreResources(showFeedback = true): void {
    this.health = this.maxHealth;
    this.stamina = this.maxStamina;
    this.isDead = false;
    this.isBlocking = false;
    this.isDodging = false;
    this.dodgeTimer = 0;
    this.attackTimer = 0;
    this.attackCooldownRemaining = 0;
    this.hitFlashTimer = 0;
    if (showFeedback) {
      this.callbacks.onFeedback?.('+100 HP RESTORED', '#4ade80', 1.05);
    }
  }

  resetPosition(x = 0, z = 0, yawRad = 0): void {
    this.x = x;
    this.y = 0;
    this.z = z;
    this.yawRad = yawRad;
  }

  update(
    dt: number,
    input: PlayerInputState,
    obstacles: CircleObstacle[],
    worldHalfExtent: number,
    arenaCenter?: { x: number; z: number; radius: number }
  ): void {
    if (this.hitFlashTimer > 0) this.hitFlashTimer = Math.max(0, this.hitFlashTimer - dt);
    if (this.attackTimer > 0) this.attackTimer = Math.max(0, this.attackTimer - dt);
    if (this.attackCooldownRemaining > 0) this.attackCooldownRemaining = Math.max(0, this.attackCooldownRemaining - dt);

    if (this.encounterActive && !this.isDead) {
      this.telemetry.combatDurationSec += dt;
    }

    if (this.isDead) {
      this.moveSpeedCurrent = 0;
      this.isBlocking = false;
      this.isDodging = false;
      return;
    }

    // Compute world-space desired move direction relative to camera
    const moveDirRawX = input.cameraForwardX * input.moveZ + input.cameraRightX * input.moveX;
    const moveDirRawZ = input.cameraForwardZ * input.moveZ + input.cameraRightZ * input.moveX;
    const moveDir = normalize2D(moveDirRawX, moveDirRawZ);

    // Dodge (i-frames)
    if (input.dodgePressed && !this.isDodging && this.stamina >= PLAYER_CONSTANTS.dodgeStaminaCost) {
      this.isDodging = true;
      this.isBlocking = false;
      this.dodgeTimer = PLAYER_CONSTANTS.dodgeDuration;
      if (moveDir.len > 0.1) {
        this.dodgeDirX = moveDir.x;
        this.dodgeDirZ = moveDir.z;
      } else {
        this.dodgeDirX = Math.sin(this.yawRad);
        this.dodgeDirZ = Math.cos(this.yawRad);
      }
      this.yawRad = Math.atan2(this.dodgeDirX, this.dodgeDirZ);
      this.consumeStamina(PLAYER_CONSTANTS.dodgeStaminaCost);
      if (this.encounterActive) this.telemetry.evasiveActions += 1;
    }

    if (this.isDodging) {
      this.dodgeTimer -= dt;
      this.x += this.dodgeDirX * PLAYER_CONSTANTS.dodgeSpeed * dt;
      this.z += this.dodgeDirZ * PLAYER_CONSTANTS.dodgeSpeed * dt;
      this.moveSpeedCurrent = PLAYER_CONSTANTS.dodgeSpeed;
      if (this.dodgeTimer <= 0) {
        this.isDodging = false;
        this.dodgeTimer = 0;
      }
      resolveWorldCollisions(this, obstacles, worldHalfExtent, arenaCenter);
      return;
    }

    // Blocking (exact Unity PlayerController semantics: press costs stamina, holding keeps guard up)
    if (input.blockHeld && this.stamina >= 1.0) {
      if (!this.isBlocking && input.blockJustPressed && this.stamina >= PLAYER_CONSTANTS.blockStaminaCost) {
        this.consumeStamina(PLAYER_CONSTANTS.blockStaminaCost);
        if (this.encounterActive) this.telemetry.defensiveActions += 1;
      } else if (!this.isBlocking && this.encounterActive) {
        this.telemetry.defensiveActions += 1;
      }
      this.isBlocking = true;
    } else {
      this.isBlocking = false;
    }

    // Stamina regeneration (matches PlayerController.cs: only when neither blocking nor dodging)
    if (!this.isBlocking && this.stamina < this.maxStamina) {
      const prev = this.stamina;
      this.stamina = Math.min(this.maxStamina, this.stamina + PLAYER_CONSTANTS.staminaRegenRate * dt);
      const gain = this.stamina - prev;
      if (this.encounterActive && gain > 0) {
        this.telemetry.resourcesAvailable += gain;
      }
    }

    // Movement
    const speed = PLAYER_CONSTANTS.moveSpeed * (this.isBlocking ? PLAYER_CONSTANTS.blockingMoveMultiplier : 1.0);
    if (moveDir.len > 0.05) {
      this.x += moveDir.x * speed * dt;
      this.z += moveDir.z * speed * dt;
      this.moveSpeedCurrent = speed;
      this.stridePhase += dt * speed * 1.9;
      if (!input.attackPressed) {
        const targetYaw = Math.atan2(moveDir.x, moveDir.z);
        this.yawRad += angleDiff(targetYaw, this.yawRad) * Math.min(1, dt * 14);
      }
    } else {
      this.moveSpeedCurrent = 0;
    }

    // Attack (faces camera forward, exact PlayerController.cs sphere hitbox)
    if (input.attackPressed && this.attackCooldownRemaining <= 0 && this.stamina >= PLAYER_CONSTANTS.attackStaminaCost) {
      const camFwd = normalize2D(input.cameraForwardX, input.cameraForwardZ);
      const fx = camFwd.len > 0.01 ? camFwd.x : Math.sin(this.yawRad);
      const fz = camFwd.len > 0.01 ? camFwd.z : Math.cos(this.yawRad);
      this.yawRad = Math.atan2(fx, fz);
      this.consumeStamina(PLAYER_CONSTANTS.attackStaminaCost);
      this.attackCooldownRemaining = PLAYER_CONSTANTS.attackCooldown;
      this.attackTimer = 0.24;
      if (this.encounterActive) this.telemetry.offensiveActions += 1;

      this.callbacks.onAttackSwing?.({
        centerX: this.x + fx * PLAYER_CONSTANTS.attackCenterForwardOffset,
        centerZ: this.z + fz * PLAYER_CONSTANTS.attackCenterForwardOffset,
        radius: PLAYER_CONSTANTS.attackRange,
        damage: PLAYER_CONSTANTS.attackDamage,
        forwardX: fx,
        forwardZ: fz,
      });
    }

    resolveWorldCollisions(this, obstacles, worldHalfExtent, arenaCenter);
  }

  receiveDamage(rawDamage: number): { taken: number; mitigated: number; dodged: boolean } {
    if (this.isDead || rawDamage <= 0) return { taken: 0, mitigated: 0, dodged: false };

    if (this.isDodging) {
      if (this.encounterActive) this.telemetry.damageMitigated += rawDamage;
      this.callbacks.onFeedback?.('DODGED!', '#38bdf8', 1.0);
      this.callbacks.onDamaged?.(0, rawDamage, true);
      return { taken: 0, mitigated: rawDamage, dodged: true };
    }

    let taken = rawDamage;
    let mitigated = 0;
    if (this.isBlocking) {
      mitigated = rawDamage * PLAYER_CONSTANTS.blockMitigationRatio;
      taken = rawDamage - mitigated;
      this.callbacks.onFeedback?.(`BLOCK -${Math.round(taken)}`, '#93c5fd', 0.95);
    } else {
      this.callbacks.onFeedback?.(`-${Math.round(taken)}`, '#f87171', 1.0);
    }

    this.health = Math.max(0, this.health - taken);
    this.hitFlashTimer = 0.16;
    if (this.encounterActive) {
      this.telemetry.damageReceived += taken;
      this.telemetry.damageMitigated += mitigated;
    }
    this.callbacks.onDamaged?.(taken, mitigated, false);

    if (this.health <= 0) {
      this.isDead = true;
    }
    return { taken, mitigated, dodged: false };
  }

  private consumeStamina(cost: number): void {
    this.stamina = Math.max(0, this.stamina - cost);
    if (this.encounterActive) this.telemetry.resourcesConsumed += cost;
  }
}
