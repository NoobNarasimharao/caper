import type { RegionConfig } from '../types';

/** Exact canonical regions from algorithm/world_model/region.py. */
export const DEFAULT_REGIONS: Record<string, RegionConfig> = {
  northern_forest: {
    region_id: 'northern_forest',
    display_name: 'Northern Forest',
    environment_type: 'temperate_forest',
    terrain: {
      foliage_density: 0.85,
      elevation_variance: 0.35,
      chokepoint_factor: 0.45,
      visibility: 0.45,
      cover_density: 0.8,
    },
    available_factions: ['forest_raiders', 'wild_stalkers'],
    allowed_archetypes: ['scout', 'guard', 'elite'],
    min_enemies: 2,
    max_enemies: 4,
    min_difficulty: 0.15,
    max_difficulty: 0.75,
    spawn_zones: [
      { zone_id: 'nf_trail_north', label: 'North Trail Clearing', center: [20, 0, 20], radius: 14, max_spawn_points: 5 },
      { zone_id: 'nf_grove_east', label: 'Mossy Grove', center: [46, 0, 12], radius: 12, max_spawn_points: 4 },
    ],
    archetype_caps: { scout: 3, guard: 2, elite: 1 },
    preferred_archetypes: ['scout', 'guard'],
    allow_mixed_factions: false,
    compatible_faction_pairs: [],
    default_prior_difficulty: 0.35,
  },
  rocky_mountains: {
    region_id: 'rocky_mountains',
    display_name: 'Rocky Mountains',
    environment_type: 'alpine_highland',
    terrain: {
      foliage_density: 0.2,
      elevation_variance: 0.9,
      chokepoint_factor: 0.75,
      visibility: 0.7,
      cover_density: 0.55,
    },
    available_factions: ['iron_clans', 'mountain_watch'],
    allowed_archetypes: ['scout', 'guard', 'elite', 'commander'],
    min_enemies: 2,
    max_enemies: 5,
    min_difficulty: 0.3,
    max_difficulty: 0.95,
    spawn_zones: [
      { zone_id: 'rm_ridge_pass', label: 'Highland Ridge Pass', center: [60, 0, 40], radius: 15, max_spawn_points: 6 },
      { zone_id: 'rm_crag_ledge', label: 'Crag Outpost', center: [76, 0, 52], radius: 13, max_spawn_points: 5 },
    ],
    archetype_caps: { scout: 3, guard: 3, elite: 2, commander: 1 },
    preferred_archetypes: ['guard', 'elite'],
    allow_mixed_factions: false,
    compatible_faction_pairs: [],
    default_prior_difficulty: 0.55,
  },
  ancient_ruins: {
    region_id: 'ancient_ruins',
    display_name: 'Ancient Ruins',
    environment_type: 'monolithic_ruins',
    terrain: {
      foliage_density: 0.3,
      elevation_variance: 0.5,
      chokepoint_factor: 0.65,
      visibility: 0.6,
      cover_density: 0.75,
    },
    available_factions: ['ruin_sentinels', 'oathbound_order'],
    allowed_archetypes: ['guard', 'elite', 'commander'],
    min_enemies: 2,
    max_enemies: 4,
    min_difficulty: 0.4,
    max_difficulty: 1.0,
    spawn_zones: [
      { zone_id: 'ar_courtyard', label: 'Sunken Courtyard', center: [-40, 0, 45], radius: 16, max_spawn_points: 5 },
      { zone_id: 'ar_colonnade', label: 'Broken Colonnade', center: [-56, 0, 62], radius: 12, max_spawn_points: 4 },
    ],
    archetype_caps: { guard: 3, elite: 2, commander: 1 },
    preferred_archetypes: ['elite', 'commander'],
    allow_mixed_factions: true,
    compatible_faction_pairs: [['ruin_sentinels', 'oathbound_order']],
    default_prior_difficulty: 0.65,
  },
  village_outskirts: {
    region_id: 'village_outskirts',
    display_name: 'Village Outskirts',
    environment_type: 'rural_settlement_border',
    terrain: {
      foliage_density: 0.4,
      elevation_variance: 0.15,
      chokepoint_factor: 0.3,
      visibility: 0.85,
      cover_density: 0.4,
    },
    available_factions: ['forest_raiders', 'militia_deserters'],
    allowed_archetypes: ['scout', 'guard'],
    min_enemies: 1,
    max_enemies: 4,
    min_difficulty: 0.1,
    max_difficulty: 0.55,
    spawn_zones: [
      { zone_id: 'vo_south_road', label: 'South Road Crossing', center: [5, 0, -35], radius: 14, max_spawn_points: 4 },
      { zone_id: 'vo_mill_field', label: 'Old Mill Perimeter', center: [-22, 0, -32], radius: 14, max_spawn_points: 4 },
    ],
    archetype_caps: { scout: 3, guard: 2 },
    preferred_archetypes: ['scout', 'guard'],
    allow_mixed_factions: false,
    compatible_faction_pairs: [],
    default_prior_difficulty: 0.3,
  },
};

export function factionsCompatible(region: RegionConfig, a: string, b: string): boolean {
  if (a === b) return true;
  if (region.allow_mixed_factions) return true;
  return region.compatible_faction_pairs.some(
    ([x, y]) => (x === a && y === b) || (x === b && y === a)
  );
}

export class RegionRegistry {
  private readonly map = new Map<string, RegionConfig>();

  constructor(initial: Record<string, RegionConfig> = DEFAULT_REGIONS) {
    for (const [k, v] of Object.entries(initial)) this.map.set(k, v);
  }

  get(regionId: string): RegionConfig {
    const r = this.map.get(regionId);
    if (!r) throw new Error(`Unknown region_id: ${regionId}`);
    return r;
  }

  listIds(): string[] {
    return Array.from(this.map.keys());
  }

  all(): RegionConfig[] {
    return Array.from(this.map.values());
  }
}
