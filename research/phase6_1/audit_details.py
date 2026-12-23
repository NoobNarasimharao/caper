"""Print exact missing rows and Holm p-value family comparison."""
import json
from pathlib import Path

V5 = Path("E:/CAPER/experiments/results_v5")
P6 = Path("E:/CAPER/research/phase6")

d = json.loads((V5 / "independent_50seed_benchmark.json").read_text(encoding="utf-8"))
print("=== MISSING 2 METHODS FOR TABLE I ===")
for k in ["continuous_dda_oracle", "adaptive_bh_brs_no_anchor"]:
    m = d["summaries"][k]["metrics"]
    print(k, f"mm={m['diff_mismatch']['mean']:.4f}±{m['diff_mismatch']['std']:.4f}",
          f"cold={m['cold_mismatch']['mean']:.4f}",
          f"ov={m['overload_violation']['mean']:.4f}",
          f"flow={m['flow_hit']['mean']:.4f}",
          f"uniq={m['unique_per_player']['mean']:.2f}",
          f"mae={m['skill_mae']['mean']:.4f}",
          f"h2={m['h2_rate']['mean']:.4f}")

print("\n=== ADAPTIVE VS H1 (PHASE 5 JSON) ===")
print(json.dumps(d["paired_comparisons_vs_adaptive_frozen"]["brs_ec_cal_h1"]["diff_mismatch"], indent=2))
print("cold_mismatch:", json.dumps(d["paired_comparisons_vs_adaptive_frozen"]["brs_ec_cal_h1"]["cold_mismatch"], indent=2))
print("steady_mismatch:", json.dumps(d["paired_comparisons_vs_adaptive_frozen"]["brs_ec_cal_h1"]["steady_mismatch"], indent=2))

print("\n=== ADAPTIVE VS H1 (PHASE 6 REANALYSIS JSON) ===")
r = json.loads((P6 / "statistics" / "phase5_independent_reanalysis.json").read_text(encoding="utf-8"))
print("n_family_tests:", r["n_family_tests"])
pc = r["paired_comparisons"]
if isinstance(pc, dict):
    print("brs_ec_cal_h1:", json.dumps(pc.get("brs_ec_cal_h1", {}), indent=2)[:1200])
else:
    for item in pc:
        if item.get("comparator") == "brs_ec_cal_h1" and item.get("metric") in ("diff_mismatch", "cold_mismatch", "steady_mismatch"):
            print(item)

print("\n=== ALL 11 GENERALIZATION SCENARIOS ===")
g = json.loads((V5 / "generalization_20seed_results.json").read_text(encoding="utf-8"))
for sname, sdata in g["scenarios"].items():
    summ = sdata.get("summaries", sdata)
    row = []
    for mk in ["continuous_dda_em_irt", "warm_d_linucb", "brs_ec_cal_h1", "adaptive_bh_brs_frozen"]:
        if mk in summ:
            mm = summ[mk].get("diff_mismatch", {})
            ov = summ[mk].get("overload_violation", {})
            if isinstance(mm, dict):
                row.append(f"{mk}={mm.get('mean',0):.4f}/{ov.get('mean',0):.4f}")
    print(f"  {sname:28s} | " + " | ".join(row))
