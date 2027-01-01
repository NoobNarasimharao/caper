import type { ArchetypeLibrary } from './archetypes';
import { EncounterComposition } from './composition';
import { CompositionConstraintEngine, type WorldContext } from './constraints';
import { factionsCompatible } from './regions';
import { mulberry32 } from './math';

export interface CandidatePool {
  valid: EncounterComposition[];
  rejected: Array<{ composition: EncounterComposition; reasons: string[] }>;
}

/** Exact deterministic combinatorial generator matching algorithm/generation/candidate_generator.py. */
export class CandidateGenerator {
  public readonly constraintEngine: CompositionConstraintEngine;

  constructor(
    private readonly library: ArchetypeLibrary,
    constraintEngine?: CompositionConstraintEngine
  ) {
    this.constraintEngine = constraintEngine ?? new CompositionConstraintEngine(library);
  }

  generate(ctx: WorldContext, seed: number | null = null): CandidatePool {
    const region = ctx.region;
    const archIds = region.allowed_archetypes.filter((id) => this.library.has(id)).sort();
    const raw: Array<Record<string, number>> = [];

    const enumerate = (idx: number, current: Record<string, number>, remMax: number): void => {
      if (idx === archIds.length) {
        let total = 0;
        for (const v of Object.values(current)) total += v;
        if (total >= region.min_enemies && total <= region.max_enemies) {
          raw.push({ ...current });
        }
        return;
      }
      const id = archIds[idx];
      const cap = region.archetype_caps[id] ?? region.max_enemies;
      const upper = Math.min(remMax, cap);
      for (let cnt = 0; cnt <= upper; cnt++) {
        if (cnt > 0) current[id] = cnt;
        else delete current[id];
        enumerate(idx + 1, current, remMax - cnt);
      }
      delete current[id];
    };

    enumerate(0, {}, region.max_enemies);

    const valid: EncounterComposition[] = [];
    const rejected: Array<{ composition: EncounterComposition; reasons: string[] }> = [];

    for (const counts of raw) {
      const factions = this.assignCompatibleFactions(counts, ctx);
      const comp = new EncounterComposition(counts, factions);
      const check = this.constraintEngine.validate(comp, ctx);
      if (check.isValid) valid.push(comp);
      else rejected.push({ composition: comp, reasons: check.violations });
    }

    if (seed !== null && valid.length > 1) {
      const rng = mulberry32(seed);
      for (let i = valid.length - 1; i > 0; i--) {
        const j = Math.floor(rng() * (i + 1));
        [valid[i], valid[j]] = [valid[j], valid[i]];
      }
    }

    return { valid, rejected };
  }

  assignCompatibleFactions(counts: Record<string, number>, ctx: WorldContext): Record<string, string> {
    const active = Object.keys(counts)
      .filter((k) => counts[k] > 0 && this.library.has(k))
      .sort();
    if (active.length === 0) return {};

    const validPerArch: Record<string, string[]> = {};
    for (const archId of active) {
      const facs = this.library.get(archId).factions.filter((f) => ctx.activeFactions.includes(f));
      if (facs.length === 0) return {};
      validPerArch[archId] = facs;
    }

    const common = validPerArch[active[0]]
      .filter((f) => active.every((a) => validPerArch[a].includes(f)))
      .sort();
    if (common.length > 0) {
      const out: Record<string, string> = {};
      for (const a of active) out[a] = common[0];
      return out;
    }

    const picked: Record<string, string> = {};
    const dfs = (pos: number): boolean => {
      if (pos === active.length) return true;
      const a = active[pos];
      for (const fac of validPerArch[a]) {
        const ok = Object.values(picked).every((pf) => factionsCompatible(ctx.region, fac, pf));
        if (ok) {
          picked[a] = fac;
          if (dfs(pos + 1)) return true;
          delete picked[a];
        }
      }
      return false;
    };
    return dfs(0) ? picked : {};
  }
}
