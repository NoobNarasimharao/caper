# CAPER Phase 6 — Statistical Validity Audit

**Artifact:** [`phase5_independent_reanalysis.json`](file:///E:/CAPER/research/phase6/statistics/phase5_independent_reanalysis.json)  
**Raw Input:** `experiments/results_v5/independent_50seed_per_seed.csv` (`750` rows, `50` seeds, `15` methods, `0` nulls).

---

## 1. Experimental Unit & Bias Checks

- **Pseudoreplication Check:** **PASS.** All Phase 5 and Phase 6 inferential tests treat each independent **simulation seed** ($N=50$ in Phase 5, $N=30$ in Phase 6) as one paired experimental unit, averaging over 8 players $\times$ 30 encounters per seed rather than treating correlated within-session encounters as independent.
- **Seed-Selection Leakage Check:** **PASS for Phase 5/6; FAIL historically for Phase 4.** Phase 4 selected among 3 horizon finalists on test seeds `1000..1029`. Phase 5 froze the policy prior to running `2000..2049`, and Phase 6 preregistered and committed `10_FROZEN_EXPERIMENTAL_PROTOCOL.md` before running `3000..3029`.
- **Multiple-Comparison Control:** **PASS.** Holm-Bonferroni family-wise correction applied across all comparator $\times$ metric contrasts (`56` exact tests in Phase 6 reanalysis).
- **Reporting Defect Found (P6-03 & P6-06):**
  1. `docs/research_v5/INDEPENDENT_BENCHMARK_RESULTS.md` listed stale SD values (`±0.0080` instead of actual `±0.0120` for Adaptive v0.4; `±0.0079` vs `±0.0116` for H1; `±0.0056` vs `±0.0181` for Fixed; `±0.0110` vs `±0.0140` for Random). Note that LaTeX `table1_benchmark50.tex` in the manuscript **was** accurate (`±0.0120`).
  2. `independent_50seed_benchmark.json` rounded tiny $p$-values to `0.0` (`round(p, 6)`). Exact minimum achievable two-sided Wilcoxon $p$-value for $N=50$ is $2/2^{50} = 1.776 \times 10^{-15}$.

---

## 2. Independent Exact Unrounded Reanalysis (`N = 50` Paired Seeds)

| Contrast (`Adaptive v0.4` vs. Comparator) | Metric | Mean Diff $\Delta$ | 95% Boot CI (`5,000` resamples) | Exact Wilcoxon $p$ | Holm-Adj $p$ | Hedges' $g$ | Cliff's $\delta$ | Adaptive Wins |
|---|---|---|---|---|---|---|---|---|
| `brs_ec_cal_h1` | `diff_mismatch` | `-0.00157` | `[-0.00236, -0.00082]` | `4.692e-04` | `7.508e-03` | `-0.547` | `-0.064` | `34/50` |
| `brs_ec_cal_h1` | `cold_mismatch` ($t{<}4$) | **`-0.01327`** | `[-0.01583, -0.01084]` | **`5.862e-14`** | **`2.286e-12`** | **`-1.405`** | `-0.410` | **`48/50`** |
| `brs_ec_cal_h1` | `steady_mismatch` ($t{\ge}4$) | `+0.00023` | `[-0.00055, +0.00101]` | `6.947e-01` | `1.000e+00` | `+0.080` | `+0.019` | `27/50` |
| `always_h2_bh_brs` | `diff_mismatch` | `-0.00007` | `[-0.00068, +0.00053]` | `7.522e-01` | `1.000e+00` | `-0.033` | `-0.002` | `28/50` |
| `continuous_dda_em_irt` | `diff_mismatch` | **`-0.02369`** | `[-0.02563, -0.02190]` | **`1.776e-15`** | **`9.948e-14`** | **`-3.386`** | `-0.870` | **`50/50`** |
| `continuous_dda_heuristic` | `diff_mismatch` | `-0.00810` | `[-0.01036, -0.00586]` | `3.623e-08` | `7.729e-07` | `-0.956` | `-0.457` | `45/50` |
| `warm_fbca` | `diff_mismatch` | **`-0.03860`** | `[-0.04062, -0.03648]` | **`1.776e-15`** | **`9.948e-14`** | **`-5.142`** | `-0.980` | **`50/50`** |

## 3. Statistical vs. Practical Significance Verdict
- **Full-session `Adaptive` vs. `H=1` (`-0.00157`):** **Statistically significant** (`holm = 7.51e-03`) but **practically small** (below `0.005` MCID, Cliff's $\delta = -0.064$).
- **Cold-start `Adaptive` vs. `H=1` (`-0.01327`):** **Both statistically and practically significant** (`48/50` seeds, `g = -1.405`, $>2.6\times$ MCID).
- **Non-oracle DDA & Bandits:** **Large statistical and practical mismatch reductions** (`50/50` seeds vs EM-IRT DDA and Warm FBCA). Exception: `Continuous DDA (Heuristic)` retains lower raw overload (`0.0246` vs `0.0396`).
