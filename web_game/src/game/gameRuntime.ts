import * as THREE from 'three';
import { EncounterComposition } from '../caper/composition';
import { createWorldContext } from '../caper/constraints';
import type { LoadedModels, UnifiedController } from '../caper/engineFactory';
import { extractObservedDifficulty } from '../caper/telemetryFeatures';
import type {
  ConditionId,
  EncounterHistoryEntry,
  EncounterTelemetry,
  GeneratedEncounterPlan,
  RegionId,
  SessionEncounterRecord,
} from '../types';
import { ThirdPersonCameraController } from './cameraController';
import { CharacterRig } from './characterRig';
import { CombatHud } from './combatHud';
import { separateActors } from './collision';
import { ENCOUNTER_CONSTANTS, FREE_PLAY_ZONES, PLAYER_CONSTANTS, type ZoneDefinition } from './constants';
import { EnemySimulation } from './enemyAI';
import { FloatingTextManager } from './floatingText';
import { PlayerSimulation, type PlayerInputState } from './playerController';
import { buildFreePlayWorld, buildStudyArenaWorld, type BuiltWorld } from './worldBuilder';

export interface ActiveEncounterEndEvent {
  plan: GeneratedEncounterPlan;
  telemetry: EncounterTelemetry;
  record: SessionEncounterRecord;
}

export interface GameRuntimeOptions {
  container: HTMLElement;
  mode: 'free_play' | 'study';
  models: LoadedModels | null;
  controller: UnifiedController;
  playerId: string;
  studySessionId?: string | null;
  studyConditionId?: ConditionId | null;
  studyBlockIndex?: number;
  studyBlockLabel?: string;
  studyProgressLabel?: string;
  onEncounterRecorded?: (record: SessionEncounterRecord) => void;
  onStudyEncounterEnded?: (event: ActiveEncounterEndEvent) => void;
  onExportFreePlay?: () => void;
  onExitToMenu: () => void;
  onWithdrawStudy?: () => void;
}

interface LiveEnemy {
  sim: EnemySimulation;
  rig: CharacterRig;
}

/** Main Three.js game runtime supporting both Free Play exploration and blinded Study Arena blocks. */
export class GameRuntime {
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.PerspectiveCamera;
  private readonly camCtrl: ThirdPersonCameraController;
  private readonly world: BuiltWorld;
  private readonly floatingText: FloatingTextManager;
  private readonly hud: CombatHud;
  private readonly player: PlayerSimulation;
  private readonly playerRig: CharacterRig;
  private readonly keys = new Set<string>();
  private readonly enemies: LiveEnemy[] = [];

  private rafId: number | null = null;
  private lastFrameMs = 0;
  private elapsedSec = 0;
  private disposed = false;
  private paused = false;
  private devStatsVisible = false;
  private mouseAttackQueued = false;
  private mouseBlockHeld = false;
  private blockJustPressed = false;
  private attackKeyJustPressed = false;
  private dodgeKeyJustPressed = false;
  private shakeTimer = 0;
  private shakeIntensity = 0;

  private activeZone: ZoneDefinition | null = null;
  private activePlan: GeneratedEncounterPlan | null = null;
  private lastPlan: GeneratedEncounterPlan | null = null;
  private zoneCooldown = new Map<string, number>();
  private history: EncounterHistoryEntry[] = [];
  private encounterIndexInBlock = 0;
  private skillMean = 0.5;
  private skillStd = 0.26;
  private skillCiLow = 0.05;
  private skillCiHigh = 0.95;
  private skillShiftProb = 0;
  private styleShiftProb = 0;
  private encountersCompleted = 0;
  private currentRegionLabel = 'Outpost Courtyard';
  private bannerTitle: string | null = null;
  private bannerDetail: string | null = null;
  private bannerKind: 'victory' | 'defeat' | 'info' | null = null;
  private bannerTimer = 0;
  private studyCombatFrozen = false;
  private arenaBounds: { x: number; z: number; radius: number } | undefined;

  private readonly onResizeBound = () => this.handleResize();
  private readonly onKeyDownBound = (e: KeyboardEvent) => this.handleKeyDown(e);
  private readonly onKeyUpBound = (e: KeyboardEvent) => this.handleKeyUp(e);
  private readonly onMouseDownBound = (e: MouseEvent) => this.handleMouseDown(e);
  private readonly onMouseUpBound = (e: MouseEvent) => this.handleMouseUp(e);
  private readonly onContextMenuBound = (e: MouseEvent) => e.preventDefault();

  constructor(private readonly opts: GameRuntimeOptions) {
    this.opts.controller.resetPlayer(opts.playerId);

    this.scene = new THREE.Scene();
    this.scene.background = new THREE.Color(0x1f334d);
    this.scene.fog = new THREE.FogExp2(0x475e75, opts.mode === 'study' ? 0.011 : 0.0085);

    const w = Math.max(1, opts.container.clientWidth);
    const h = Math.max(1, opts.container.clientHeight);
    this.camera = new THREE.PerspectiveCamera(62, w / h, 0.2, 320);

    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.setSize(w, h);
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.12;
    this.opts.container.appendChild(this.renderer.domElement);

    this.world = opts.mode === 'study' ? buildStudyArenaWorld() : buildFreePlayWorld();
    this.scene.add(this.world.root);
    this.arenaBounds = opts.mode === 'study' ? { x: 0, z: 0, radius: ENCOUNTER_CONSTANTS.studyArenaRadius } : undefined;

    this.floatingText = new FloatingTextManager(this.scene);

    this.player = new PlayerSimulation({
      onFeedback: (txt, col, scale) => this.floatingText.spawn(txt, this.player.x, 2.35, this.player.z, col, scale ?? 1),
      onDamaged: (taken) => {
        if (taken > 0) {
          this.shakeIntensity = Math.min(0.32, 0.08 + taken * 0.008);
          this.shakeTimer = 0.16;
        }
      },
      onAttackSwing: (ev) => this.resolvePlayerAttack(ev.centerX, ev.centerZ, ev.radius, ev.damage),
    });

    this.playerRig = new CharacterRig({ roleKey: 'player', label: 'Adventurer', showOverheadBar: false });
    this.scene.add(this.playerRig.root);

    this.camCtrl = new ThirdPersonCameraController(this.camera, this.renderer.domElement);
    this.camCtrl.active = true;
    this.camCtrl.attach();
    if (opts.mode === 'free_play') {
      this.player.resetPosition(0, 0, Math.PI * 0.25);
      this.camCtrl.reset(Math.PI * 0.25);
    } else {
      this.player.resetPosition(0, -10, 0);
      this.camCtrl.reset(0);
    }

    this.hud = new CombatHud({
      onResume: () => {
        this.paused = false;
        this.camCtrl.requestPointerLock();
      },
      onExitToMenu: () => this.opts.onExitToMenu(),
      onRestartEncounter: () => this.restartFreePlay(),
      onToggleDevStats: () => {
        if (this.opts.mode === 'free_play') this.devStatsVisible = !this.devStatsVisible;
      },
      onExportSession: () => this.opts.onExportFreePlay?.(),
      onPauseToggle: () => this.togglePause(),
      onWithdrawStudy: () => this.opts.onWithdrawStudy?.(),
    });
    this.opts.container.appendChild(this.hud.element);

    window.addEventListener('resize', this.onResizeBound);
    window.addEventListener('keydown', this.onKeyDownBound);
    window.addEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    this.renderer.domElement.addEventListener('contextmenu', this.onContextMenuBound);

    if (opts.mode === 'free_play') {
      this.showBanner('Explore the Realm', 'Enter any glowing zone ring to trigger an adaptive encounter. Press F3 to inspect CAPER.', 'info', 4.5);
    }

    this.lastFrameMs = performance.now();
    this.loop(this.lastFrameMs);
  }

  public setStudyMeta(blockLabel: string, progressLabel: string): void {
    this.opts.studyBlockLabel = blockLabel;
    this.opts.studyProgressLabel = progressLabel;
  }

  /** Trigger a fresh Study Arena encounter for the current block & region. */
  public startStudyEncounter(regionId: RegionId, encounterLabel?: string): GeneratedEncounterPlan {
    this.clearEnemies();
    this.studyCombatFrozen = false;
    this.paused = false;
    this.player.restoreResources(false);
    this.player.resetPosition(0, -10, 0);
    this.camCtrl.reset(0);

    const plan = this.generatePlanForRegion(regionId, `study_arena_${regionId}`);
    this.activePlan = plan;
    this.lastPlan = plan;
    this.currentRegionLabel = encounterLabel ?? this.displayRegion(regionId);
    this.spawnSquadFromPlan(plan, 0, 8, true);
    this.player.startEncounterTelemetry(plan.encounter_id, plan.total_enemies, plan.predicted_difficulty);
    this.showBanner(encounterLabel ?? 'Encounter Begun', 'Defeat all enemies in the courtyard.', 'info', 2.4);
    return plan;
  }

  public setPaused(val: boolean): void {
    this.paused = val;
    if (val) this.camCtrl.unlockPointer();
  }

  private togglePause(): void {
    this.paused = !this.paused;
    if (this.paused) this.camCtrl.unlockPointer();
  }

  private restartFreePlay(): void {
    this.paused = false;
    this.clearEnemies();
    this.activeZone = null;
    this.activePlan = null;
    this.player.stopEncounterTelemetry();
    this.player.restoreResources(true);
    this.player.resetPosition(0, 0, Math.PI * 0.25);
    this.camCtrl.reset(Math.PI * 0.25);
    this.currentRegionLabel = 'Outpost Courtyard';
    this.zoneCooldown.clear();
  }

  private displayRegion(rid: string): string {
    if (!this.opts.models) return rid.replace(/_/g, ' ');
    try {
      return this.opts.models.regions.get(rid).display_name;
    } catch {
      return rid.replace(/_/g, ' ');
    }
  }

  private showBanner(title: string, detail: string, kind: 'victory' | 'defeat' | 'info', durationSec = 3.2): void {
    this.bannerTitle = title;
    this.bannerDetail = detail;
    this.bannerKind = kind;
    this.bannerTimer = durationSec;
  }

  private generatePlanForRegion(regionId: RegionId, zoneId: string | null): GeneratedEncounterPlan {
    const region = this.opts.models?.regions.get(regionId) ?? {
      region_id: regionId,
      display_name: regionId,
      environment_type: 'temperate_forest',
      terrain: { foliage_density: 0.5, elevation_variance: 0.4, chokepoint_factor: 0.5, visibility: 0.6, cover_density: 0.5 },
      available_factions: ['forest_raiders'],
      allowed_archetypes: ['scout', 'guard'],
      min_enemies: 2,
      max_enemies: 4,
      min_difficulty: 0.15,
      max_difficulty: 0.75,
      spawn_zones: [],
      archetype_caps: {},
      preferred_archetypes: [],
      allow_mixed_factions: false,
      compatible_faction_pairs: [],
      default_prior_difficulty: 0.4,
    };
    const ctx = createWorldContext(region, this.history, zoneId);
    const encId = `${this.opts.mode}_${this.opts.studyBlockIndex ?? 0}_${this.encounterIndexInBlock}_${Math.random().toString(16).slice(2, 7)}`;
    return this.opts.controller.generate(this.opts.playerId, ctx, null, encId);
  }

  private spawnSquadFromPlan(plan: GeneratedEncounterPlan, centerX: number, centerZ: number, facePlayer: boolean): void {
    this.clearEnemies();
    const list: Array<{ archId: string; factionId: string }> = [];
    for (const [archId, count] of Object.entries(plan.composition)) {
      const faction = plan.faction_assignment[archId] ?? 'raiders';
      for (let i = 0; i < count; i++) list.push({ archId, factionId: faction });
    }
    const count = Math.max(1, list.length);
    const spreadR = Math.min(6.5, 2.8 + count * 0.65);

    list.forEach((item, idx) => {
      const angle = facePlayer
        ? (Math.PI * (idx + 0.5)) / count - Math.PI / 2
        : (idx / count) * Math.PI * 2;
      const sx = centerX + Math.sin(angle) * spreadR;
      const sz = centerZ + Math.cos(angle) * (facePlayer ? 2.5 : spreadR);
      const arch = this.opts.models?.library.get(item.archId) ?? {
        archetype_id: item.archId,
        display_name: item.archId,
        difficulty_weight: 0.25,
        combat_role: 'frontline_guard',
        max_health: 100,
        attack_damage: 14,
        movement_speed: 4.0,
        attack_range: 2.3,
        attack_cooldown: 1.4,
        detection_radius: 16,
        allowed_regions: [],
        factions: [item.factionId],
        behaviour_config: { aggression: 0.6, flank_tendency: 0.4, guard_tendency: 0.4, dodge_tendency: 0.3 },
        preferred_terrain: 'temperate_forest',
        mobility: 0.5,
      };
      const sim = new EnemySimulation(
        `${plan.encounter_id}_e${idx}`,
        arch,
        item.factionId,
        sx,
        sz,
        idx,
        {
          onHitPlayer: (dmg) => {
            this.player.receiveDamage(dmg);
          },
          onFeedback: (txt, col, enemy, scale) => {
            this.floatingText.spawn(txt, enemy.x, 2.45, enemy.z, col, scale ?? 0.95);
          },
        }
      );
      const rig = new CharacterRig({
        roleKey: item.archId,
        label: arch.display_name,
        showOverheadBar: true,
      });
      this.scene.add(rig.root);
      this.enemies.push({ sim, rig });
    });
  }

  private resolvePlayerAttack(centerX: number, centerZ: number, radius: number, damage: number): void {
    let hitCount = 0;
    for (const e of this.enemies) {
      if (!e.sim.isAlive) continue;
      const d = Math.hypot(e.sim.x - centerX, e.sim.z - centerZ);
      if (d <= radius + e.sim.radius) {
        if (e.sim.archetype.archetype_id === 'scout' && e.sim.tryEvadeIncomingSwing(Math.random())) {
          continue;
        }
        const res = e.sim.receiveDamage(damage, this.player.x, this.player.z);
        this.player.recordDamageDealt(res.taken);
        if (res.killed) this.player.recordEnemyDefeated();
        hitCount += 1;
      }
    }
    if (hitCount > 0) {
      this.shakeIntensity = 0.1;
      this.shakeTimer = 0.08;
    }
  }

  private finishEncounter(completed: boolean, abandoned: boolean): void {
    const plan = this.activePlan;
    if (!plan) return;
    this.activePlan = null;

    const tel = this.player.finalizeTelemetry(
      completed,
      abandoned,
      this.opts.studySessionId,
      this.opts.studyConditionId
    );
    const skillBefore = this.skillMean;
    const stdBefore = this.skillStd;

    const comp = new EncounterComposition(plan.composition, plan.faction_assignment);
    const region = this.opts.models?.regions.get(plan.region_id);
    const ctx = region ? createWorldContext(region, this.history, plan.spawn_zone_id) : null;

    let upd = {
      skillMean: this.skillMean,
      skillStd: this.skillStd,
      ciLow: this.skillCiLow,
      ciHigh: this.skillCiHigh,
      skillShiftProb: 0,
      styleShiftProb: 0,
      behaviour: plan.behaviour_estimate,
    };
    if (ctx) {
      upd = this.opts.controller.update(this.opts.playerId, comp, ctx, tel);
      this.skillMean = upd.skillMean;
      this.skillStd = upd.skillStd;
      this.skillCiLow = upd.ciLow;
      this.skillCiHigh = upd.ciHigh;
      this.skillShiftProb = upd.skillShiftProb;
      this.styleShiftProb = upd.styleShiftProb;
    }

    const strain = extractObservedDifficulty(tel);
    const overload = !tel.completed || !tel.player_survived || strain >= 0.72;
    this.history.push({
      encounter_id: plan.encounter_id,
      region_id: plan.region_id,
      composition: { ...plan.composition },
      timestamp: new Date().toISOString(),
      predicted_difficulty: plan.predicted_difficulty,
      completed,
      player_survived: tel.player_survived,
      algorithm_version: plan.algorithm_version,
    });

    const record: SessionEncounterRecord = {
      idempotency_key: `enc_${this.opts.playerId}_${this.opts.studyBlockIndex ?? 0}_${this.encounterIndexInBlock}`,
      encounter_id: plan.encounter_id,
      block_index: this.opts.studyBlockIndex ?? 0,
      encounter_index_in_block: this.encounterIndexInBlock,
      condition_id: this.opts.studyConditionId ?? 'free_play',
      algorithm_id: this.opts.controller.algorithmId,
      algorithm_version: plan.algorithm_version,
      region_id: plan.region_id,
      composition: { ...plan.composition },
      composition_signature: plan.composition_signature,
      total_enemies: plan.total_enemies,
      predicted_difficulty: plan.predicted_difficulty,
      target_difficulty: plan.target_difficulty,
      experienced_strain: strain,
      overload_flag: overload,
      difficulty_uncertainty: plan.difficulty_uncertainty,
      tail_risk: plan.tail_risk,
      safe_pool_size: plan.safe_pool_size,
      rejected_unsafe_count: plan.rejected_unsafe_count,
      safety_fallback_triggered: plan.safety_fallback_triggered,
      lookahead_horizon_used: plan.lookahead_horizon_used,
      lookahead_voi: plan.lookahead_voi,
      generation_latency_ms: plan.generation_latency_ms,
      skill_mean_before: skillBefore,
      skill_std_before: stdBefore,
      skill_mean_after: upd.skillMean,
      skill_std_after: upd.skillStd,
      skill_ci_low_after: upd.ciLow,
      skill_ci_high_after: upd.ciHigh,
      skill_shift_prob_after: upd.skillShiftProb,
      style_shift_prob_after: upd.styleShiftProb,
      behaviour_after: upd.behaviour,
      perceived_challenge_rating: null,
      telemetry: tel,
      novelty_score: plan.novelty_score,
      is_fallback: plan.is_fallback,
      recorded_at: new Date().toISOString(),
    };

    this.encounterIndexInBlock += 1;
    this.encountersCompleted += 1;
    this.opts.onEncounterRecorded?.(record);

    if (this.opts.mode === 'study') {
      this.studyCombatFrozen = true;
      this.camCtrl.unlockPointer();
      this.showBanner(
        completed ? 'Encounter Complete' : 'Defeated',
        completed ? 'All enemies cleared. Please answer the brief check.' : 'You fell in combat. Please answer the brief check.',
        completed ? 'victory' : 'defeat',
        2.0
      );
      this.opts.onStudyEncounterEnded?.({ plan, telemetry: tel, record });
      return;
    }

    // Free Play recovery & zone cooldown
    if (this.activeZone) {
      this.zoneCooldown.set(this.activeZone.zoneId, 10.0);
    }
    this.activeZone = null;
    if (completed) {
      this.player.restoreResources(true);
      this.showBanner('Encounter Cleared', `Defeated ${plan.total_enemies} enemies · +100 HP & stamina restored`, 'victory', 3.4);
    } else if (abandoned) {
      this.player.restoreResources(false);
      this.showBanner('Encounter Abandoned', 'Left engagement radius. Adaptation updated.', 'info', 2.8);
    } else {
      this.player.restoreResources(true);
      this.player.resetPosition(0, 0, Math.PI * 0.25);
      this.camCtrl.reset(Math.PI * 0.25);
      this.currentRegionLabel = 'Outpost Courtyard';
      this.showBanner('Defeated — Respawned', 'Returned to Outpost Courtyard with full resources.', 'defeat', 3.5);
    }
    this.clearEnemiesAfterDelay();
  }

  private clearEnemiesAfterDelay(): void {
    window.setTimeout(() => {
      if (!this.activePlan && !this.disposed) this.clearEnemies();
    }, 1100);
  }

  private clearEnemies(): void {
    for (const e of this.enemies) {
      this.scene.remove(e.rig.root);
      e.rig.dispose();
    }
    this.enemies.length = 0;
  }

  private loop = (nowMs: number): void => {
    if (this.disposed) return;
    this.rafId = requestAnimationFrame(this.loop);

    const rawDt = (nowMs - this.lastFrameMs) / 1000;
    this.lastFrameMs = nowMs;
    const dt = Math.max(0.001, Math.min(0.05, rawDt));

    if (!this.paused) {
      this.elapsedSec += dt;
      this.stepSimulation(dt);
    }

    this.renderer.render(this.scene, this.camera);
    this.updateHud();

    this.blockJustPressed = false;
    this.attackKeyJustPressed = false;
    this.dodgeKeyJustPressed = false;
    this.mouseAttackQueued = false;
  };

  private stepSimulation(dt: number): void {
    // Windmill animation & zone ring pulse
    if (this.world.windmillBlade) {
      this.world.windmillBlade.rotation.z -= dt * 0.55;
    }
    for (const zv of this.world.zoneVisuals) {
      const cd = this.zoneCooldown.get(zv.zoneId) ?? 0;
      if (cd > 0) this.zoneCooldown.set(zv.zoneId, Math.max(0, cd - dt));
      const mat = zv.ring.material as THREE.MeshBasicMaterial;
      mat.opacity = cd > 0 ? 0.16 : 0.45 + 0.2 * Math.sin(this.elapsedSec * 2.8);
      const bMat = zv.beacon.material as THREE.MeshBasicMaterial;
      bMat.opacity = cd > 0 ? 0.03 : 0.11 + 0.06 * Math.sin(this.elapsedSec * 2.1);
    }

    if (this.bannerTimer > 0) {
      this.bannerTimer -= dt;
      if (this.bannerTimer <= 0) {
        this.bannerTitle = null;
        this.bannerDetail = null;
        this.bannerKind = null;
      }
    }

    if (!this.studyCombatFrozen) {
      const fwd = this.camCtrl.getForwardXZ();
      const right = this.camCtrl.getRightXZ();
      const moveX = (this.keys.has('KeyD') || this.keys.has('ArrowRight') ? 1 : 0) - (this.keys.has('KeyA') || this.keys.has('ArrowLeft') ? 1 : 0);
      const moveZ = (this.keys.has('KeyW') || this.keys.has('ArrowUp') ? 1 : 0) - (this.keys.has('KeyS') || this.keys.has('ArrowDown') ? 1 : 0);
      const input: PlayerInputState = {
        moveX,
        moveZ,
        attackPressed: this.mouseAttackQueued || this.attackKeyJustPressed,
        blockHeld: this.mouseBlockHeld || this.keys.has('ShiftLeft') || this.keys.has('ShiftRight'),
        blockJustPressed: this.blockJustPressed,
        dodgePressed: this.dodgeKeyJustPressed,
        cameraForwardX: fwd.x,
        cameraForwardZ: fwd.z,
        cameraRightX: right.x,
        cameraRightZ: right.z,
      };
      this.player.update(dt, input, this.world.obstacles, ENCOUNTER_CONSTANTS.worldHalfExtent, this.arenaBounds);

      // Free Play zone detection
      if (this.opts.mode === 'free_play' && !this.activePlan && !this.player.isDead) {
        let nearestLabel = 'Outpost Courtyard';
        for (const z of FREE_PLAY_ZONES) {
          const d = Math.hypot(this.player.x - z.center.x, this.player.z - z.center.z);
          if (d <= z.triggerRadius + 10) nearestLabel = z.label;
          if (d <= z.triggerRadius && (this.zoneCooldown.get(z.zoneId) ?? 0) <= 0) {
            this.activeZone = z;
            const plan = this.generatePlanForRegion(z.regionId, z.zoneId);
            this.activePlan = plan;
            this.lastPlan = plan;
            this.spawnSquadFromPlan(plan, z.center.x, z.center.z, false);
            this.player.startEncounterTelemetry(plan.encounter_id, plan.total_enemies, plan.predicted_difficulty);
            this.currentRegionLabel = z.label;
            this.showBanner(`${z.label}`, `${plan.total_enemies} enemies engaged!`, 'info', 2.4);
            break;
          }
        }
        if (!this.activePlan) this.currentRegionLabel = nearestLabel;
      }

      // Enemy AI & separation
      const sims = this.enemies.map((e) => e.sim);
      for (const e of this.enemies) {
        e.sim.update(
          dt,
          this.player.x,
          this.player.z,
          this.player.isDead,
          sims,
          this.world.obstacles,
          ENCOUNTER_CONSTANTS.worldHalfExtent,
          this.arenaBounds
        );
        if (e.sim.isAlive && !this.player.isDead) {
          separateActors(this.player, e.sim, 0.5);
        }
      }
      for (let i = 0; i < this.enemies.length; i++) {
        for (let j = i + 1; j < this.enemies.length; j++) {
          if (this.enemies[i].sim.isAlive && this.enemies[j].sim.isAlive) {
            separateActors(this.enemies[i].sim, this.enemies[j].sim, 0.5);
          }
        }
      }

      // Encounter completion / defeat / abandon checks
      if (this.activePlan) {
        const alive = this.enemies.filter((e) => e.sim.isAlive).length;
        if (alive === 0) {
          this.finishEncounter(true, false);
        } else if (this.player.isDead) {
          this.finishEncounter(false, false);
        } else if (
          this.opts.mode === 'free_play' &&
          this.activeZone &&
          Math.hypot(this.player.x - this.activeZone.center.x, this.player.z - this.activeZone.center.z) > ENCOUNTER_CONSTANTS.abandonDistance
        ) {
          this.finishEncounter(false, true);
        }
      }
    }

    // Update rigs
    this.playerRig.updatePose({
      x: this.player.x,
      y: this.player.y,
      z: this.player.z,
      yawRad: this.player.yawRad,
      moveSpeed: this.player.moveSpeedCurrent,
      stridePhase: this.player.stridePhase,
      attackTimer: this.player.attackTimer,
      isBlockingOrGuarding: this.player.isBlocking,
      isDodging: this.player.isDodging,
      hitFlashTimer: this.player.hitFlashTimer,
      isDead: this.player.isDead,
      hpRatio: this.player.health / this.player.maxHealth,
      time: this.elapsedSec,
    });

    for (const e of this.enemies) {
      const s = e.sim;
      const tag = s.state === 'windup' ? '!' : s.isGuarding ? 'GUARD' : s.isBuffedByCommander ? 'BUFF' : '';
      e.rig.updatePose({
        x: s.x,
        y: 0,
        z: s.z,
        yawRad: s.yawRad,
        moveSpeed: s.moveSpeedCurrent,
        stridePhase: s.stridePhase,
        attackTimer: s.attackSwingTimer,
        windupActive: s.state === 'windup',
        isBlockingOrGuarding: s.isGuarding,
        isDodging: false,
        hitFlashTimer: s.hitFlashTimer,
        isDead: !s.isAlive,
        deathTimer: s.deathTimer,
        hpRatio: s.health / s.maxHealth,
        isBuffed: s.isBuffedByCommander,
        stateTag: tag,
        time: this.elapsedSec,
      });
    }

    this.floatingText.update(dt);

    const shake = this.shakeTimer > 0 ? ((this.shakeTimer = Math.max(0, this.shakeTimer - dt)), this.shakeIntensity * (this.shakeTimer / 0.16)) : 0;
    this.camCtrl.update(dt, this.player.x, this.player.y, this.player.z, this.world.obstacles, shake);
  }

  private updateHud(): void {
    const alive = this.enemies.filter((e) => e.sim.isAlive).length;
    this.hud.update({
      mode: this.opts.mode,
      hp: this.player.health,
      maxHp: this.player.maxHealth,
      stamina: this.player.stamina,
      maxStamina: this.player.maxStamina,
      regionLabel: this.currentRegionLabel,
      activeEnemies: this.activePlan ? alive : 0,
      totalEnemies: this.activePlan?.total_enemies ?? 0,
      bannerTitle: this.bannerTitle,
      bannerDetail: this.bannerDetail,
      bannerKind: this.bannerKind,
      pointerLocked: this.camCtrl.locked,
      devStatsVisible: this.devStatsVisible,
      lastPlan: this.lastPlan,
      skillMean: this.skillMean,
      skillCiLow: this.skillCiLow,
      skillCiHigh: this.skillCiHigh,
      skillShiftProb: this.skillShiftProb,
      styleShiftProb: this.styleShiftProb,
      encountersCompleted: this.encountersCompleted,
      studyBlockLabel: this.opts.studyBlockLabel,
      studyProgressLabel: this.opts.studyProgressLabel,
      fallbackWarning: this.lastPlan?.is_fallback ?? false,
      paused: this.paused,
    });
  }

  private handleResize(): void {
    const w = Math.max(1, this.opts.container.clientWidth);
    const h = Math.max(1, this.opts.container.clientHeight);
    this.camera.aspect = w / h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h);
  }

  private handleKeyDown(e: KeyboardEvent): void {
    if (e.code === 'Space' || e.code === 'ArrowUp' || e.code === 'ArrowDown') {
      e.preventDefault();
    }
    if (e.code === 'Escape' || e.code === 'AltLeft') {
      if (e.code === 'Escape') this.togglePause();
      else this.camCtrl.unlockPointer();
      return;
    }
    if (e.code === 'F3' && this.opts.mode === 'free_play') {
      e.preventDefault();
      this.devStatsVisible = !this.devStatsVisible;
      return;
    }
    if (!this.keys.has(e.code)) {
      if (e.code === 'KeyJ') this.attackKeyJustPressed = true;
      if (e.code === 'Space') this.dodgeKeyJustPressed = true;
      if (e.code === 'ShiftLeft' || e.code === 'ShiftRight') this.blockJustPressed = true;
    }
    this.keys.add(e.code);
  }

  private handleKeyUp(e: KeyboardEvent): void {
    this.keys.delete(e.code);
  }

  private handleMouseDown(e: MouseEvent): void {
    if (this.paused || this.studyCombatFrozen) return;
    if (e.button === 0) {
      if (!this.camCtrl.locked) this.camCtrl.requestPointerLock();
      this.mouseAttackQueued = true;
    } else if (e.button === 2) {
      this.mouseBlockHeld = true;
      this.blockJustPressed = true;
    }
  }

  private handleMouseUp(e: MouseEvent): void {
    if (e.button === 2) this.mouseBlockHeld = false;
  }

  dispose(): void {
    this.disposed = true;
    if (this.rafId !== null) cancelAnimationFrame(this.rafId);
    window.removeEventListener('resize', this.onResizeBound);
    window.removeEventListener('keydown', this.onKeyDownBound);
    window.removeEventListener('keyup', this.onKeyUpBound);
    this.renderer.domElement.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    this.renderer.domElement.removeEventListener('contextmenu', this.onContextMenuBound);
    this.camCtrl.detach();
    this.clearEnemies();
    this.playerRig.dispose();
    this.floatingText.clear();
    this.world.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.hud.element.remove();
  }
}
