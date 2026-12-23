# 09 — Claim-to-Evidence Traceability

| Manuscript Claim | Authoritative Artifact | Verified Value |
|---|---|---|
| 15 evaluated algorithms, 50 seeds (`2000..2049`), 12,000 steps/method | `experiments/results_v5/independent_50seed_benchmark.json` | Verified (`15` keys, `N=50`) |
| Adaptive vs `H=1` full-session mismatch | `phase5_independent_reanalysis.json` | `0.2004` vs `0.2019`, `diff=-0.00157`, `p=4.69e-4`, Holm `p=7.51e-3` (56-test family; `0.0136` in 126-test family) |
| Adaptive vs `H=1` cold-start (`t<4`) | `phase5_independent_reanalysis.json` | `0.2263` vs `0.2395`, `diff=-0.01327`, `g=-1.40`, `p=5.86e-14`, `48/50` wins |
| Adaptive vs `Always H=2` | `phase5_independent_reanalysis.json` | `0.2004` vs `0.2004`, `p=0.752` (no statistically significant difference detected), `H=2` rate `13.8%` |
| Heuristic DDA lower overload | `independent_50seed_benchmark.json` | `0.0246` vs `0.0396` nominal; lower in `10/12` Phase 6 falsification scenarios |
| 11 generalization scenarios (`2100..2119`) | `generalization_20seed_results.json` | All 11 in Table III & Fig. 3; failure modes disclosed (`Bidirectional Jumps`, `Frostpeak+2Arch`) |
| Preregistered 30-seed falsification (`3000..3029`) | `research/phase6/experiments/falsification_30seed_results.json` | Cold-start `diff=-0.01155`, `p=3.73e-9`, `g=-1.63`; jumps `p=3.90e-5`; `delay_steps=1` inconclusive |
| 10-seed sensitivity (`3100..3109`) | `research/phase6/robustness/sensitivity_10seed_results.json` | `h=0.045` knee; `alpha` monotonic safety dial |
| Controlled algorithm-only latency | `scalability_and_quadrature.json` | Adaptive: `4.28 ms` mean, `2.78 ms` med, `11.97 ms` p95, `13.31 ms` p99, `14.2%` `H=2`; API: `23.68 ms` combined |
| Human validation status | `caper.db` (Phase 6 audit) | `participants=0`; strictly simulation-only |
