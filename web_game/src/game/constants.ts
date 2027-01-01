import type { RegionId } from '../types';

/** Authoritative constants extracted directly from unity_game/CAPERGame/Assets/Scripts/. */
export const PLAYER_CONSTANTS = {
  moveSpeed: 6.0,
  blockingMoveMultiplier: 0.55,
  dodgeSpeed: 12.0,
  dodgeDuration: 0.28,
  gravity: -18.0,
  maxHealth: 100.0,
  maxStamina: 100.0,
  staminaRegenRate: 18.0,
  attackDamage: 28.0,
  attackRange: 2.6,
  attackCenterForwardOffset: 1.1,
  attackCooldown: 0.45,
  attackStaminaCost: 14.0,
  blockMitigationRatio: 0.72,
  blockStaminaCost: 8.0,
  dodgeStaminaCost: 16.0,
  radius: 0.55,
  height: 1.78,
  spawnPosition: { x: 0, y: 0, z: 0 },
} as const;

export const CAMERA_CONSTANTS = {
  defaultDistance: 5.5,
  minDistance: 2.8,
  maxDistance: 12.0,
  defaultPitchDeg: 18.0,
  minPitchDeg: -15.0,
  maxPitchDeg: 65.0,
  sensitivity: 0.16,
  followSmooth: 16.0,
  targetHeightOffset: 1.4,
  zoomStep: 0.65,
} as const;

export const ENCOUNTER_CONSTANTS = {
  zoneTriggerRadius: 7.0,
  abandonDistance: 42.0,
  worldHalfExtent: 96.0,
  studyArenaRadius: 24.0,
  studyBlockEncounters: 6,
  studyRestBreakSeconds: 30,
  studyBlockRegions: ['northern_forest', 'ancient_ruins', 'rocky_mountains'] as const,
  commanderAuraRadius: 11.0,
  commanderDamageBuff: 0.2,
  enemyRadius: 0.6,
  separationStrength: 5.0,
} as const;

export interface ZoneDefinition {
  zoneId: string;
  regionId: RegionId;
  label: string;
  center: { x: number; z: number };
  triggerRadius: number;
  accentHex: number;
}

/** Exact Unity CaperPrototypeBuilder.cs zone coordinates. */
export const FREE_PLAY_ZONES: ZoneDefinition[] = [
  {
    zoneId: 'Zone_NorthernForest',
    regionId: 'northern_forest',
    label: 'Northern Forest',
    center: { x: 20, z: 20 },
    triggerRadius: 7.0,
    accentHex: 0x34d399,
  },
  {
    zoneId: 'Zone_RockyMountains',
    regionId: 'rocky_mountains',
    label: 'Rocky Mountains',
    center: { x: 60, z: 40 },
    triggerRadius: 7.0,
    accentHex: 0x94a3b8,
  },
  {
    zoneId: 'Zone_AncientRuins',
    regionId: 'ancient_ruins',
    label: 'Ancient Ruins',
    center: { x: -40, z: 45 },
    triggerRadius: 7.0,
    accentHex: 0xa78bfa,
  },
  {
    zoneId: 'Zone_VillageOutskirts',
    regionId: 'village_outskirts',
    label: 'Village Outskirts',
    center: { x: 5, z: -35 },
    triggerRadius: 7.0,
    accentHex: 0xfbbf24,
  },
];

/** Accent colors extracted directly from LowPolyCharacterStyler.cs. */
export const CHARACTER_ACCENTS: Record<string, { hex: number; css: string; modelFile: string; overheadY: number; scale: number }> = {
  player: { hex: 0x21d4ed, css: '#21d4ed', modelFile: 'Player_Adventurer.obj', overheadY: 2.15, scale: 1.0 },
  scout: { hex: 0xfacc14, css: '#facc14', modelFile: 'Enemy_Scout.obj', overheadY: 2.3, scale: 1.0 },
  guard: { hex: 0x3b82f5, css: '#3b82f5', modelFile: 'Enemy_Guard.obj', overheadY: 2.3, scale: 1.0 },
  elite: { hex: 0xfa591f, css: '#fa591f', modelFile: 'Enemy_Elite.obj', overheadY: 2.55, scale: 1.0 },
  commander: { hex: 0xd945f0, css: '#d945f0', modelFile: 'Enemy_Commander.obj', overheadY: 2.85, scale: 1.0 },
};

export interface CircleObstacle {
  x: number;
  z: number;
  radius: number;
  height: number;
  kind: 'tree' | 'rock' | 'pillar' | 'wall' | 'cottage' | 'lantern';
}

export interface Vec2 {
  x: number;
  z: number;
}
