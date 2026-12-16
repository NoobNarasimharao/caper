# Baseline Verification & Fairness Audit Report (`v3`)

This report documents all baseline algorithms verified and benchmarked in `experiments/baselines/generators.py` and `experiments/v3/baselines_v3.py`, their mathematical equivalence checks, information parity adjustments, and deviations from original published formulations.

---

## 1. Preserved Legacy & Draft Baselines

| Method | Source File & Class | Status | Information Access | Known Limitations / Deviations from Literature |
|---|---|---|---|---|
| **Fixed Baseline** | `experiments/baselines/generators.py:FixedEncounterBaseline` | Preserved verbatim | Fixed static squad per region (`northern_forest`, `rocky_mountains`, `ancient_ruins`, `village_outskirts`) | Ignores player capability, playstyle, and history (`consec_sim` high). |
| **Random Constrained** | `experiments/baselines/generators.py:UniformRandomBaseline` | Preserved verbatim | Uniform random sample from `CandidateGenerator.valid` | Enforces world constraints (`Qc > 0`) without adaptation. |
| **Continuous DDA** | `experiments/baselines/generators.py:ContinuousDDABaseline` | Preserved verbatim | Updates target $d_t$ via proportional control $d_{t+1} = d_t + 0.45(0.48 - y_t^{\text{diff}})$; evaluates candidates with shared difficulty predictor | Uses proportional strain feedback; targets fixed strain `0.48` regardless of latent skill, failing on low-skill players (`D, E, H`) when `0.48` exceeds their ideal challenge. |
| **Shared LinUCB (Cold)** | `experiments/baselines/generators.py:FeatureSharedLinUCB` | Preserved verbatim | Online linear ridge UCB over 18 compositional+player+terrain features (`A = I`) | Cold-start linear model with only 30 online encounters; linear approximation cannot capture non-linear tank/commander synergies. |
| **D-LinUCB (Cold)** | `experiments/baselines/generators.py:DLinUCBBaseline` | Preserved verbatim | Discounted ($\gamma=0.88$) + partial reset (`|err|>0.22`) LinUCB (adapted from Russac et al. 2019 & Wu et al. 2018) | Combines exponential covariance discounting with residual-triggered shrinkage; starts cold (`A = I`) on each player. |
| **FBCA (Cold)** | `experiments/baselines/generators.py:FBCABaseline` | Preserved verbatim | Online RBF Gaussian Process (`lengthscale=1.6`, `noise_var=0.015`, `explore_weight=0.35`) inspired by González-Duque et al. (2021) | Deviation: uses composition+terrain GP features around `prior_mean=0.45` with UCB-style exploration bonus rather than full multi-dimensional MAP-Elites QD archives. Starts cold. |
| **Fixed-Weight MOO** | `experiments/baselines/generators.py:FixedWeightMOOBaseline` | Preserved verbatim | Constant weights `(0.45, 0.20, 0.20, 0.15)` over EWMA capability | Uses uncalibrated EWMA capability (vulnerable to easy-win skill inflation) and shared ML predictor. |
| **Pareto Knee** | `experiments/baselines/generators.py:ParetoKneeBaseline` | Preserved verbatim | Exact non-dominated sorting over $(Q_d, Q_b, Q_n, Q_c)$ + minimum $L_2$ distance to utopia point | Deviation: exact non-dominated enumeration over finite valid regional candidates (`9..57`) rather than evolutionary NSGA-II mutation/crossover. |
| **CC-MOR (Draft 1)** | `algorithm/caper.py:CaperEngine` | Preserved verbatim (`caper-v0.1.0`) | Confidence-gated prior shrinkage + EWMA + adaptive simplex weights + penalty $-\beta\sigma$ | Suffers easy-encounter EWMA skill inflation (`0.2053` MAE) and sub-optimal trade-offs (`0.2956` mismatch). |
| **BRS-EC (Draft 2)** | `algorithm/brs_ec.py:BrsecEngine` | Preserved verbatim (`caper-brsec-v0.2.0`) | Grid Bayes skill inversion + 1-step stay/reset + two-sided symmetric safe gate ($R_{\text{tail}} \le 0.25$) | Relies on offline `true_skill`-trained `MLDifficultyModel`; `50.42%` fallback rate; `99.96%` over-conservative CI width `0.524`. |

---

## 2. Newly Added Control & Warm-Started Baselines (`v3`)

| Method | Source File & Class | Purpose | Offline Information Access |
|---|---|---|---|
| **D-LinUCB (Warm-Obs)** | `experiments/v3/baselines_v3.py:WarmDLinUCBBaseline` | Eliminates Draft 2's cold-start handicap against bandit learning | Pre-initializes ridge matrix `(A_0, b_0)` using the exact `850` `train+val` observable offline observations (`observable_offline_cohort_v3.csv`, **zero oracle `true_skill`**). Preserves online personalization by scaling prior weight (`40 / N_obs`) and resetting partially toward `(A_0, b_0)` on shift spikes (`|err| > 0.24`). |
| **FBCA (Warm-Obs)** | `experiments/v3/baselines_v3.py:WarmFBCABaseline` | Eliminates Draft 2's empty-GP cold-start handicap (`prior_mean=0.45`) | Fits an observable Ridge prior mean function $m(\mathbf{x})$ over compositional+terrain features on the identical offline `train+val` cohort (`zero true_skill`), conditioning the online per-player RBF GP on residuals $y - m(\mathbf{x})$. |
| **BRS-EC-Cal H=1 (Control)** | `algorithm/v3/bh_brs.py:BhBrsEngine(ablation=BhBrsAblationFlags(enable_lookahead=False))` | **Critical Causal Control (Section 11):** Identical surrogate, Bayesian filter, conformal variance, safety gate, and submodular diversity—excluding ONLY $H=2$ sequential lookahead | Identical non-circular `EM-IRT` v3 surrogate (`zero oracle true_skill`) + online belief updates. Isolates exact causal effect of $H=2$ closed-loop Blackwell VoI. |
| **BH-BRS H=2 (Proposed)** | `algorithm/v3/bh_brs.py:BhBrsEngine(ablation=BhBrsAblationFlags(enable_lookahead=True))` | Full Phase 3 candidate adding 3-point Gauss-Hermite closed-loop $H=2$ VoI over top-8 candidates | Identical to `BRS-EC-Cal H=1 Control` in every component except $H=2$ VoI lookahead. |

---

## 3. Fairness Verification

All 14 methods run across identical candidate pools (`CandidateGenerator`), identical hard world constraints (`CompositionConstraintEngine`), identical regional dwell schedules (`dwell_steps=6`), identical synthetic archetypes (`A–H` and unseen cohorts), and paired random seeds (`1000..1029`).
