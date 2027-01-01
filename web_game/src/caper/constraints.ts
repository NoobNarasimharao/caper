import type { ArchetypeLibrary } from './archetypes';
import type { EncounterComposition } from './composition';
import { factionsCompatible } from './regions';
import type { EncounterHistoryEntry, RegionConfig } from '../types';
import { clamp01 } from './math';

export interface WorldContext {
  region: RegionConfig;
  history: EncounterHistoryEntry[];
  spawnZoneId: string | null;
  activeFactions: string[];
}

export interface ConstraintCheckResult {
  isValid: boolean;
  softAffinity: number;
  violations: string[];
}

export function createWorldContext(
  region: RegionConfig,
  history: EncounterHistoryEntry[] = [],
  spawnZoneId: string | null = null
): WorldContext {
  return {
    region,
    history: [...history],
    spawnZoneId,
    activeFactions: [...region.available_factions],
  };
}

/** Exact port of WorldConstraintValidator + CompositionConstraintEngine. */
export class CompositionConstraintEngine {
  private readonly requireSubordinateForCommander = true;
  private readonly maxUniqueArchetypes = 4;

  constructor(private readonly library: ArchetypeLibrary) {}

  validate(comp: EncounterComposition, ctx: WorldContext): ConstraintCheckResult {
    const region = ctx.region;
    const violations: string[] = [];

    const activeItems: Array<[string, number]> = [];
    let totalEnemies = 0;
    for (const [k, v] of Object.entries(comp.counts)) {
      if (v < 0) violations.push(`negative_count:${k}`);
      if (v > 0) {
        activeItems.push([k, v]);
        totalEnemies += v;
      }
    }

    if (totalEnemies < region.min_enemies) {
      violations.push(`below_min_enemies:${totalEnemies}<${region.min_enemies}`);
    }
    if (totalEnemies > region.max_enemies) {
      violations.push(`above_max_enemies:${totalEnemies}>${region.max_enemies}`);
    }
    if (activeItems.length === 0) {
      violations.push('empty_composition');
      return { isValid: false, softAffinity: 0, violations };
    }

    let totalDifficulty = 0;
    const selectedFactions = new Set<string>();
    const hasChosenFactions = Object.keys(comp.factionAssignment).length > 0;

    for (const [archId, count] of activeItems) {
      if (!this.library.has(archId)) {
        violations.push(`unknown_archetype:${archId}`);
        continue;
      }
      const info = this.library.get(archId);
      if (!region.allowed_archetypes.includes(archId)) {
        violations.push(`region_disallows_archetype:${archId}`);
      }
      if (info.allowed_regions.length > 0 && !info.allowed_regions.includes(region.region_id)) {
        violations.push(`archetype_disallows_region:${archId}@${region.region_id}`);
      }
      const cap = region.archetype_caps[archId];
      if (cap !== undefined && count > cap) {
        violations.push(`archetype_cap_exceeded:${archId}:${count}>${cap}`);
      }
      const validFactions = info.factions.filter((f) => ctx.activeFactions.includes(f));
      if (validFactions.length === 0) {
        violations.push(`no_valid_faction_in_region:${archId}`);
      } else if (hasChosenFactions && archId in comp.factionAssignment) {
        const chosen = comp.factionAssignment[archId];
        if (!validFactions.includes(chosen)) {
          violations.push(`invalid_chosen_faction:${archId}:${chosen}`);
        } else {
          selectedFactions.add(chosen);
        }
      } else {
        selectedFactions.add(validFactions[0]);
      }
      totalDifficulty += info.difficulty_weight * count;
    }

    const normDiff = Math.min(1.0, totalDifficulty / Math.max(region.max_enemies * 0.4, 1.0));
    if (normDiff < region.min_difficulty - 1e-9) {
      violations.push(`below_min_difficulty:${normDiff.toFixed(3)}<${region.min_difficulty.toFixed(3)}`);
    }
    if (normDiff > region.max_difficulty + 1e-9) {
      violations.push(`above_max_difficulty:${normDiff.toFixed(3)}>${region.max_difficulty.toFixed(3)}`);
    }

    if (hasChosenFactions) {
      const fl = Array.from(selectedFactions).sort();
      for (let i = 0; i < fl.length; i++) {
        for (let j = i + 1; j < fl.length; j++) {
          if (!factionsCompatible(region, fl[i], fl[j])) {
            violations.push(`incompatible_factions:${fl[i]}+${fl[j]}`);
          }
        }
      }
    } else if (!this.existsCompatibleFactionAssignment(activeItems, ctx)) {
      violations.push('no_compatible_faction_assignment');
    }

    if (
      this.requireSubordinateForCommander &&
      (comp.counts.commander ?? 0) > 0 &&
      comp.totalEnemies <= (comp.counts.commander ?? 0)
    ) {
      violations.push('commander_without_subordinates');
    }
    if (comp.uniqueArchetypes > this.maxUniqueArchetypes) {
      violations.push(`too_many_unique_archetypes:${comp.uniqueArchetypes}>${this.maxUniqueArchetypes}`);
    }

    if (violations.length > 0) {
      return {
        isValid: false,
        softAffinity: 0,
        violations: Array.from(new Set(violations)),
      };
    }

    return {
      isValid: true,
      softAffinity: this.computeSoftAffinity(activeItems, ctx),
      violations: [],
    };
  }

  private existsCompatibleFactionAssignment(
    activeItems: Array<[string, number]>,
    ctx: WorldContext
  ): boolean {
    const sets: string[][] = [];
    for (const [archId] of activeItems) {
      if (!this.library.has(archId)) return false;
      const valid = this.library.get(archId).factions.filter((f) => ctx.activeFactions.includes(f));
      if (valid.length === 0) return false;
      sets.push(valid);
    }
    const common = sets[0].filter((f) => sets.every((s) => s.includes(f)));
    if (common.length > 0) return true;

    const dfs = (idx: number, picked: string[]): boolean => {
      if (idx === sets.length) return true;
      for (const fac of sets[idx]) {
        if (picked.every((p) => factionsCompatible(ctx.region, fac, p))) {
          picked.push(fac);
          if (dfs(idx + 1, picked)) return true;
          picked.pop();
        }
      }
      return false;
    };
    return dfs(0, []);
  }

  private computeSoftAffinity(activeItems: Array<[string, number]>, ctx: WorldContext): number {
    const region = ctx.region;
    const terrain = region.terrain;
    let total = 0;
    let preferredHits = 0;
    let terrainSum = 0;
    let terrainCount = 0;

    for (const [archId, count] of activeItems) {
      total += count;
      if (region.preferred_archetypes.includes(archId)) preferredHits += count;
      const info = this.library.get(archId);
      const role = info.combat_role.toLowerCase();
      let fit = 0.65;
      if (role.includes('flanker') || role.includes('scout') || role.includes('skirmish')) {
        fit = 0.55 * terrain.foliage_density + 0.45 * terrain.cover_density;
      } else if (role.includes('tank') || role.includes('frontline') || role.includes('guard')) {
        fit = 0.55 * terrain.chokepoint_factor + 0.45 * (1.0 - 0.5 * terrain.foliage_density);
      } else if (role.includes('leader') || role.includes('commander')) {
        fit = 0.5 * terrain.visibility + 0.5 * terrain.elevation_variance;
      }
      if (info.preferred_terrain !== 'any' && info.preferred_terrain === region.environment_type) {
        fit = Math.min(1.0, fit + 0.2);
      }
      terrainSum += fit * count;
      terrainCount += count;
    }

    const preferredRatio = preferredHits / Math.max(total, 1);
    const meanTerrainFit = terrainSum / Math.max(terrainCount, 1);
    return clamp01(0.45 * preferredRatio + 0.55 * meanTerrainFit);
  }
}
