"""Audit numerical consistency between authoritative JSON results and manuscript claims."""
import json
from pathlib import Path

ROOT = Path("E:/CAPER")
V5 = ROOT / "experiments" / "results_v5"
P6 = ROOT / "research" / "phase6"

print("=== 1. INDEPENDENT 50-SEED BENCHMARK ===")
d = json.loads((V5 / "independent_50seed_benchmark.json").read_text(encoding="utf-8"))
summaries = d["summaries"]
print(f"Total algorithms in JSON: {len(summaries)}")
for k, v in summaries.items():
    print(f"  {k:30s} | mm={v.get('mismatch_mean', v.get('mean_mismatch'))} std={v.get('mismatch_std', v.get('std_mismatch'))} "
          f"| cold={v.get('cold_mismatch_mean', v.get('mean_cold_mismatch'))} "
          f"| ov={v.get('overload_mean', v.get('mean_overload'))} "
          f"| flow={v.get('flow_hit_mean', v.get('mean_flow_hit'))} "
          f"| uniq={v.get('unique_mean', v.get('mean_unique'))} "
          f"| mae={v.get('skill_mae_mean', v.get('mean_skill_mae'))} "
          f"| h2={v.get('h2_rate_mean', v.get('mean_h2_rate'))}")

print("\n=== Sample keys in first summary ===")
first_k = next(iter(summaries))
print(list(summaries[first_k].keys()))
print(summaries[first_k])

print("\n=== 2. PAIRED COMPARISONS (Phase 5 JSON) ===")
for k, v in d["paired_comparisons_vs_adaptive_frozen"].items():
    if any(t in k.lower() for t in ["h1", "always", "dda", "fbca", "linucb", "thompson"]):
        print(f"  {k}: {v}")

print("\n=== 3. GENERALIZATION 20-SEED SCENARIOS ===")
g = json.loads((V5 / "generalization_20seed_results.json").read_text(encoding="utf-8"))
print("Gen top keys:", list(g.keys()))
sc = g.get("scenarios", g.get("results", g))
if isinstance(sc, dict):
    print(f"Total scenarios: {len(sc)}")
    for k in sc:
        print(f"  - {k}")

print("\n=== 4. PHASE 6 REANALYSIS (Holm family check) ===")
r = json.loads((P6 / "statistics" / "phase5_independent_reanalysis.json").read_text(encoding="utf-8"))
print("Reanalysis top keys:", list(r.keys()))
print("n_tests / family:", r.get("n_tests"), r.get("holm_family_size"), r.get("family"))
for key in ["comparisons", "paired_comparisons", "results"]:
    if key in r and isinstance(r[key], list):
        print(f"  List '{key}' length={len(r[key])}")
        for item in r[key]:
            s = json.dumps(item)
            if "brs_ec_cal_h1" in s or "always_h2" in s:
                print("   ", s[:350])

print("\n=== 5. LATENCY BENCHMARK ===")
lat = json.loads((V5 / "scalability_and_quadrature.json").read_text(encoding="utf-8"))
print("Latency top keys:", list(lat.keys()))
for k in ["controlled_latency", "interleaved_latency", "api_latency"]:
    if k in lat:
        print(f"  {k}:", json.dumps(lat[k])[:400])
