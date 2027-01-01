import type { ArchetypeLibrary } from './archetypes';

export class EncounterComposition {
  public readonly counts: Readonly<Record<string, number>>;
  public readonly factionAssignment: Readonly<Record<string, string>>;

  constructor(
    counts: Record<string, number>,
    factionAssignment: Record<string, string> = {}
  ) {
    const cleaned: Record<string, number> = {};
    for (const k of Object.keys(counts).sort()) {
      const v = Math.trunc(counts[k]);
      if (v > 0) cleaned[k] = v;
    }
    this.counts = cleaned;

    const cleanedFac: Record<string, string> = {};
    for (const k of Object.keys(factionAssignment).sort()) {
      if (k in cleaned) cleanedFac[k] = String(factionAssignment[k]);
    }
    this.factionAssignment = cleanedFac;
  }

  get totalEnemies(): number {
    let s = 0;
    for (const v of Object.values(this.counts)) s += v;
    return s;
  }

  get uniqueArchetypes(): number {
    return Object.keys(this.counts).length;
  }

  get signature(): string {
    const keys = Object.keys(this.counts).sort();
    if (keys.length === 0) return 'empty';
    return keys.map((k) => `${k}:${this.counts[k]}`).join('|');
  }

  toCountVector(archetypeOrder: readonly string[]): number[] {
    return archetypeOrder.map((id) => Number(this.counts[id] ?? 0));
  }

  baseDifficultySum(library: ArchetypeLibrary): number {
    let s = 0;
    for (const [id, cnt] of Object.entries(this.counts)) {
      s += library.get(id).difficulty_weight * cnt;
    }
    return s;
  }
}
