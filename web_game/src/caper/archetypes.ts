import type { EnemyArchetype } from '../types';

/** Exact canonical enemy archetypes from algorithm/generation/archetypes.py & Unity ScriptableObjects. */
export const DEFAULT_ARCHETYPES: Record<string, EnemyArchetype> = {
  scout: {
    archetype_id: 'scout',
    display_name: 'Outrider Scout',
    difficulty_weight: 0.18,
    combat_role: 'skirmisher_flanker',
    max_health: 70.0,
    attack_damage: 11.0,
    movement_speed: 5.4,
    attack_range: 2.2,
    attack_cooldown: 1.4,
    detection_radius: 16.0,
    allowed_regions: ['northern_forest', 'rocky_mountains', 'village_outskirts'],
    factions: ['forest_raiders', 'wild_stalkers', 'iron_clans', 'militia_deserters'],
    behaviour_config: {
      aggression: 0.72,
      flank_tendency: 0.85,
      guard_tendency: 0.15,
      dodge_tendency: 0.65,
    },
    preferred_terrain: 'temperate_forest',
    mobility: 0.9,
  },
  guard: {
    archetype_id: 'guard',
    display_name: 'Vanguard Guard',
    difficulty_weight: 0.28,
    combat_role: 'frontline_guard',
    max_health: 115.0,
    attack_damage: 15.0,
    movement_speed: 3.8,
    attack_range: 2.4,
    attack_cooldown: 1.4,
    detection_radius: 16.0,
    allowed_regions: ['northern_forest', 'rocky_mountains', 'ancient_ruins', 'village_outskirts'],
    factions: ['forest_raiders', 'iron_clans', 'mountain_watch', 'ruin_sentinels', 'militia_deserters'],
    behaviour_config: {
      aggression: 0.45,
      flank_tendency: 0.25,
      guard_tendency: 0.8,
      dodge_tendency: 0.2,
    },
    preferred_terrain: 'alpine_highland',
    mobility: 0.5,
  },
  elite: {
    archetype_id: 'elite',
    display_name: 'Oathbreaker Elite',
    difficulty_weight: 0.42,
    combat_role: 'heavy_tank',
    max_health: 185.0,
    attack_damage: 24.0,
    movement_speed: 3.5,
    attack_range: 2.8,
    attack_cooldown: 1.4,
    detection_radius: 16.0,
    allowed_regions: ['northern_forest', 'rocky_mountains', 'ancient_ruins'],
    factions: ['wild_stalkers', 'iron_clans', 'ruin_sentinels', 'oathbound_order'],
    behaviour_config: {
      aggression: 0.7,
      flank_tendency: 0.3,
      guard_tendency: 0.6,
      dodge_tendency: 0.35,
    },
    preferred_terrain: 'monolithic_ruins',
    mobility: 0.45,
  },
  commander: {
    archetype_id: 'commander',
    display_name: 'Warband Commander',
    difficulty_weight: 0.56,
    combat_role: 'tactical_commander',
    max_health: 240.0,
    attack_damage: 28.0,
    movement_speed: 4.1,
    attack_range: 3.0,
    attack_cooldown: 1.4,
    detection_radius: 16.0,
    allowed_regions: ['rocky_mountains', 'ancient_ruins'],
    factions: ['iron_clans', 'oathbound_order'],
    behaviour_config: {
      aggression: 0.62,
      flank_tendency: 0.4,
      guard_tendency: 0.65,
      dodge_tendency: 0.45,
      command_aura: 0.85,
    },
    preferred_terrain: 'alpine_highland',
    mobility: 0.55,
  },
};

export class ArchetypeLibrary {
  private readonly map: Map<string, EnemyArchetype>;

  constructor(initial: Record<string, EnemyArchetype> = DEFAULT_ARCHETYPES) {
    this.map = new Map(Object.entries(initial));
  }

  register(arch: EnemyArchetype): void {
    this.map.set(arch.archetype_id, arch);
  }

  has(id: string): boolean {
    return this.map.has(id);
  }

  get(id: string): EnemyArchetype {
    const found = this.map.get(id);
    if (!found) throw new Error(`Unknown archetype_id: ${id}`);
    return found;
  }

  listIds(): string[] {
    return Array.from(this.map.keys()).sort();
  }
}
