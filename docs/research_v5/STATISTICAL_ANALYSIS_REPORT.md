# Statistical Analysis Report (CAPER Phase 5)

**Artifact:** [`experiments/results_v5/independent_50seed_benchmark.json`](file:///E:/CAPER/experiments/results_v5/independent_50seed_benchmark.json)  
**Statistical Unit:** Independent simulation seed ($N = 50$ paired observations across seeds `2000..2049`, each summarizing 240 encounters across 8 diverse synthetic archetypes).  
**Multiplicity Control:** **Holm-Bonferroni** adjusted $p$-values across the full family of 8 comparators $\times$ 9 metrics.  
**Effect Sizes:** Paired **bootstrap 95% CIs** (`3,000` resamples), **Cliff's $\delta$**, and paired-differences **Hedges' $g$**.

---

## 1. Paired Inferential Comparisons Against `Adaptive BH-BRS v0.4 (Frozen)`

### 1.1 Difficulty Mismatch (`diff_mismatch`, Negative $\Delta$ Favors Adaptive v0.4)

| Comparator | Mean Diff $\Delta$ | Paired 95% Boot CI | Holm-Adj $p$ | Cliff's $\delta$ | Hedges' $g$ | Interpretation |
|---|---|---|---|---|---|---|
| `brs_ec_cal_h1` (Matched Ctrl) | **`-0.00157`** | `[-0.00236, -0.00082]` | `0.0136` | `-0.064` | `-0.547` | Statistically reliable but small absolute 30-step effect; practically concentrated in cold start |
| `always_h2_bh_brs` | `-0.00007` | `[-0.00068, +0.00053]` | `1.0000` | `-0.002` | `-0.033` | Complete tracking equivalence at 13.8% vs 100% H=2 cost |
| `continuous_dda_em_irt` | **`-0.02369`** | `[-0.02563, -0.02190]` | `< 1e-6` | `-0.870` | `-3.387` | Large practical & statistical superiority given same surrogate |
| `continuous_dda_heuristic` | **`-0.00810`** | `[-0.01036, -0.00586]` | `1e-6` | `-0.457` | `-0.956` | Moderate-large mismatch gain over heuristic DDA |
| `warm_fbca` | **`-0.03860`** | `[-0.04062, -0.03648]` | `< 1e-6` | `-0.980` | `-5.142` | Large improvement over GP-UCB contextual bandit |
| `warm_d_linucb` | **`-0.06430`** | `[-0.06709, -0.06154]` | `< 1e-6` | `-1.000` | `-6.139` | Large superiority across all 50 seeds |
| `warm_thompson_sampling` | **`-0.07187`** | `[-0.07522, -0.06847]` | `< 1e-6` | `-1.000` | `-5.899` | Large superiority across all 50 seeds |
| `adaptive_bh_brs_no_anchor` | `0.00000` | `[0.00000, 0.00000]` | `1.0000` | `0.000` | `0.000` | Identical under standard cohort (differs under transient outliers; see Generalization report) |

### 1.2 Cold-Start (`t < 4`) vs. Steady-State (`t >= 4`) Decomposition vs. `BRS-EC-Cal H=1`

| Metric | Mean Diff (`Adaptive - H1`) | 95% Boot CI | Holm-Adj $p$ | Hedges' $g$ | Practical Significance |
|---|---|---|---|---|---|
| `cold_mismatch` ($t < 4$) | **`-0.01327`** | `[-0.01583, -0.01084]` | **`< 1e-6`** | **`-1.405`** | Large cold-start error reduction (`0.2395 -> 0.2263`) |
| `steady_mismatch` ($t \ge 4$) | `+0.00023` | `[-0.00055, +0.00101]` | `1.0000` | `+0.080` | No penalty (and no gain) when gated to $H=1$ |
| `flow_hit` | `+0.00642` | `[+0.00292, +0.00992]` | `0.0501` | `+0.493` | Marginal `+0.64` percentage-point flow increase |
| `overload_violation` | `+0.00025` | `[-0.00150, +0.00200]` | `1.0000` | `+0.037` | Identical safety compliance (~`3.95%` vs `20%` bound) |

### 1.3 Overload Safety Comparisons

- Adaptive BH-BRS achieves **major reductions in empirical overload violations** compared to `Warm D-LinUCB` (`-0.1455`, $g=-6.24$), `Warm Thompson Sampling` (`-0.1294`, $g=-5.11$), `Warm FBCA` (`-0.0987`, $g=-5.45$), and forward-matched `Continuous DDA (EM-IRT)` (`-0.0253`, $g=-1.82$), all at Holm $p < 10^{-6}$.
- **Negative Result Note:** Relative to `Continuous DDA (Heuristic)`, Adaptive BH-BRS incurs **`+0.01500` higher overload rate** (`0.0396` vs `0.0246`, Holm $p = 3 \times 10^{-6}$, $g = +1.06$) because heuristic baseline estimates run systematically below target.
