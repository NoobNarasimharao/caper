import { describe, expect, it } from 'vitest';
import { DEFAULT_ARCHETYPES } from '../src/caper/archetypes';
import { clampCameraDistanceForObstacles, resolveWorldCollisions, separateActors } from '../src/game/collision';
import { ENCOUNTER_CONSTANTS, PLAYER_CONSTANTS, type CircleObstacle } from '../src/game/constants';
import { EnemySimulation } from '../src/game/enemyAI';
import { PlayerSimulation, type PlayerInputState } from '../src/game/playerController';

const idleInput: PlayerInputState = {
  moveX: 0,
  moveZ: 0,
  attackPressed: false,
  blockHeld: false,
  blockJustPressed: false,
  dodgePressed: false,
  cameraForwardX: 0,
  cameraForwardZ: 1,
  cameraRightX: -1,
  cameraRightZ: 0,
};

describe('PlayerSimulation & Combat Telemetry', () => {
  it('moves at exact Unity speed (6.0 m/s) and slows to 0.55x while blocking', () => {
    const p = new PlayerSimulation();
    p.update(0.05, { ...idleInput, moveZ: 1 }, [], ENCOUNTER_CONSTANTS.worldHalfExtent);
    expect(p.z).toBeCloseTo(6.0 * 0.05, 5);

    const zBefore = p.z;
    p.update(0.05, { ...idleInput, moveZ: 1, blockHeld: true, blockJustPressed: true }, [], ENCOUNTER_CONSTANTS.worldHalfExtent);
    expect(p.z - zBefore).toBeCloseTo(6.0 * PLAYER_CONSTANTS.blockingMoveMultiplier * 0.05, 5);
    expect(p.isBlocking).toBe(true);
    expect(p.stamina).toBeCloseTo(100 - PLAYER_CONSTANTS.blockStaminaCost, 5);
  });

  it('enforces attack cooldown (0.45s), stamina cost (14), and records telemetry', () => {
    const swings: number[] = [];
    const p = new PlayerSimulation({ onAttackSwing: (ev) => swings.push(ev.damage) });
    p.startEncounterTelemetry('enc_1', 2, 0.45);

    p.update(0.02, { ...idleInput, attackPressed: true }, [], ENCOUNTER_CONSTANTS.worldHalfExtent);
    expect(swings).toEqual([28]);
    expect(p.stamina).toBeCloseTo(100 - 14, 4);

    // Immediate second press should be blocked by cooldown
    p.update(0.1, { ...idleInput, attackPressed: true }, [], ENCOUNTER_CONSTANTS.worldHalfExtent);
    expect(swings.length).toBe(1);

    // After cooldown expires (>= 0.45s total)
    p.update(0.4, { ...idleInput, attackPressed: true }, [], ENCOUNTER_CONSTANTS.worldHalfExtent);
    expect(swings.length).toBe(2);

    const tel = p.finalizeTelemetry(true, false);
    expect(tel.offensive_actions).toBe(2);
    expect(tel.resources_consumed).toBeCloseTo(28, 5);
    expect(tel.resources_available).toBeGreaterThan(100);
  });

  it('grants dodge i-frames for 0.28s and mitigates 72% damage while blocking', () => {
    const p = new PlayerSimulation();
    p.startEncounterTelemetry('enc_2', 1, 0.5);

    p.update(0.02, { ...idleInput, dodgePressed: true }, [], ENCOUNTER_CONSTANTS.worldHalfExtent);
    expect(p.isDodging).toBe(true);
    const dodgeHit = p.receiveDamage(24);
    expect(dodgeHit.dodged).toBe(true);
    expect(dodgeHit.taken).toBe(0);
    expect(dodgeHit.mitigated).toBe(24);
    expect(p.health).toBe(100);

    // Finish dodge
    p.update(0.3, idleInput, [], ENCOUNTER_CONSTANTS.worldHalfExtent);
    expect(p.isDodging).toBe(false);

    // Block mitigates 72%
    p.update(0.02, { ...idleInput, blockHeld: true, blockJustPressed: true }, [], ENCOUNTER_CONSTANTS.worldHalfExtent);
    const blockHit = p.receiveDamage(25);
    expect(blockHit.taken).toBeCloseTo(7, 5);
    expect(blockHit.mitigated).toBeCloseTo(18, 5);
    expect(p.health).toBeCloseTo(93, 5);

    const tel = p.finalizeTelemetry(true, false);
    expect(tel.evasive_actions).toBe(1);
    expect(tel.defensive_actions).toBe(1);
    expect(tel.damage_mitigated).toBeCloseTo(42, 5);
    expect(tel.damage_received).toBeCloseTo(7, 5);
  });
});

describe('EnemySimulation Archetype Differentiation & Aura', () => {
  it('differentiates scout flanking speed, guard shielding, and commander aura buff (+20%)', () => {
    const scout = new EnemySimulation('s1', DEFAULT_ARCHETYPES.scout, 'forest_raiders', 0, 10, 0);
    const guard = new EnemySimulation('g1', DEFAULT_ARCHETYPES.guard, 'iron_clans', 0, 6, 1);
    const commander = new EnemySimulation('c1', DEFAULT_ARCHETYPES.commander, 'iron_clans', 2, 6, 2);

    const allies = [scout, guard, commander];
    scout.update(0.05, 0, 0, false, allies, [], ENCOUNTER_CONSTANTS.worldHalfExtent);
    guard.update(0.05, 0, 0, false, allies, [], ENCOUNTER_CONSTANTS.worldHalfExtent);

    expect(scout.state).toBe('flank');
    expect(guard.state).toBe('guard');
    expect(guard.isGuarding).toBe(true);
    expect(guard.isBuffedByCommander).toBe(true);
    expect(guard.getEffectiveDamage()).toBeCloseTo(DEFAULT_ARCHETYPES.guard.attack_damage * 1.2, 5);

    // Frontal hit against guarding Vanguard Guard mitigates 50%
    guard.yawRad = Math.PI; // facing -Z toward attacker at (0, 0)
    const frontHit = guard.receiveDamage(28, 0, 0);
    expect(frontHit.taken).toBeCloseTo(14, 5);

    // Rear hit bypasses shield mitigation
    const rearHit = guard.receiveDamage(28, 0, 20);
    expect(rearHit.taken).toBeCloseTo(28, 5);

    // Scout reactive sidestep triggers deterministically with low roll
    expect(scout.tryEvadeIncomingSwing(0.05)).toBe(true);
    expect(guard.tryEvadeIncomingSwing(0.05)).toBe(false);
  });

  it('resolves obstacle collisions, arena bounds, actor separation, and camera occlusion', () => {
    const obs: CircleObstacle[] = [{ x: 0, z: 0, radius: 1.5, height: 4.0, kind: 'pillar' }];
    const body = { x: 0.4, z: 0, radius: 0.55 };
    resolveWorldCollisions(body, obs, 50);
    expect(Math.hypot(body.x, body.z)).toBeGreaterThanOrEqual(2.04);

    const edgeBody = { x: 30, z: 0, radius: 0.55 };
    resolveWorldCollisions(edgeBody, [], 50, { x: 0, z: 0, radius: 24 });
    expect(edgeBody.x).toBeLessThanOrEqual(23.46);

    const a = { x: 0, z: 0, radius: 0.6 };
    const b = { x: 0.4, z: 0, radius: 0.6 };
    separateActors(a, b, 0.5);
    expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeCloseTo(1.2, 5);

    const clamped = clampCameraDistanceForObstacles(0, 0, 0, -8, 8, 2.8, [{ x: 0, z: -4, radius: 1.0, height: 4.0, kind: 'pillar' }]);
    expect(clamped).toBeLessThan(8);
    expect(clamped).toBeGreaterThanOrEqual(2.8);
  });
});
