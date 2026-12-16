# Development Roadmap: From Audit to Validated Research Submission

This roadmap defines the strictly ordered stages to implement, verify, benchmark, and publish **BRS-EC** while preserving all existing Draft 1 artifacts and keeping **CC-MOR** intact as Baseline H.

---

## Stage 1 — Audit Sign-Off & Baseline Preservation (Completed by Current Package)
- Freeze `caper-v0.1.0` (`CaperEngine` / CC-MOR) and Draft 1 logs under `experiments/results/` (or versioned tag) so CC-MOR remains 100% reproducible.
- Confirm all 11 audit documents in `docs/audit/` are reviewed and approved before touching production code.

## Stage 2 — Simulator & Evaluation Integrity Fixes (`simulation/`, `models/`)
1. **Fix Metrics (`simulation/simulator.py`):** Add ground-truth `true_ideal_difficulty` and `true_difficulty_mismatch`; remove `Qb`/`Qn` from any aggregate proxy metric (`balanced_proxy`); add `flow_hit_rate` and `catastrophic_mismatch_rate`.
2. **Enhance Physical Role Dynamics (`simulation/outcome_model.py`):** Add realistic archetype–playstyle combat mechanics (shield/frontline mitigation vs flanking, scout dodge pressure) and expand regional/archetype difficulty span so high-skill archetypes are not ceiling-clamped.
3. **Retrain Forward Model (`models/difficulty_model/train_difficulty.py`):** Train $\hat{D}(E, \theta_c, \mathbf{b}, W)$ strictly on decoupled `[\theta_c, \mathbf{b}]` (no duplicated `A, D, R` capability leakage) across 50+ grouped training players; log calibration (MAE, RMSE, $R^2$, empirical residual coverage).
4. **Update Clustering Check (`models/behaviour_model/`):** Remove circular 4-prototype clustering claim or evaluate clustering strictly on exploratory trajectory logs.

## Stage 3 — Implement BRS-EC Core (`algorithm/`)
1. Implement `extract_observed_difficulty(telemetry)` in `algorithm/player_model/telemetry_features.py`.
2. Implement `BayesianPlayerBelief` (21-point Student-$t$ skill grid filter + Bayes-factor shift hazard + independent Dirichlet-Multinomial/Beta playstyle filter) in `algorithm/player_model/bayesian_belief.py`.
3. Implement smooth exponential `NoveltyEvaluator` option in `algorithm/generation/novelty.py`.
4. Implement `PosteriorSafeSelector` ($\bar{Q}_d$, $R_{\text{tail}}$, $\mathcal{E}_{\text{safe}}$, fallback, $(1-u_b)Q_b$) in `algorithm/generation/posterior_selector.py`.
5. Assemble `BrsecEngine` in `algorithm/brs_ec.py` matching `EncounterGeneratorProtocol`.
6. Write exhaustive unit tests (`tests/test_brs_ec_belief.py`, `tests/test_posterior_selector.py`) verifying: zero easy-win skill inflation, zero playstyle-to-skill shift bleed, log-space numerical stability, fallback safety, and $< 5\,\text{ms}$ latency.

## Stage 4 — Implement Strong Literature Baselines (`experiments/baselines/`)
1. Upgrade `ConventionalDDABaseline` to continuous PI strain control (`ContinuousDDABaseline`).
2. Implement `FeatureSharedLinUCB` (20D) and `DLinUCBBaseline` (Russac et al. 2019 discounted + Wu et al. 2018 residual reset).
3. Implement `FBCABaseline` (González-Duque et al. 2021 GP-Bayesian DDA over $\mathcal{E}_{\text{valid}}$).
4. Implement `FixedWeightMOOBaseline` and `ParetoKneeBaseline` (exact non-dominated front + utopia knee).
5. Implement `SafeIDERVariant` (Candidate 3) for Experiment 6 head-to-head comparison.
6. Retain `CaperEngine` (CC-MOR) unchanged as Baseline H.

## Stage 5 — Run 30-Seed Experimental Suite & Statistical Verification (`experiments/`)
1. Execute Experiments 1–9 across $N = 30$ independent seeds ($7{,}200$ encounters per method/ablation) using identical `n_encounters = 30` and `dwell_steps = 6`.
2. Compute Mean $\pm$ SD, 95% bootstrap CIs, paired Wilcoxon $p$-values, Holm–Bonferroni adjusted $p$-values, and Cliff's $\delta$ effect sizes.
3. Verify empirically whether BRS-EC beats CC-MOR, Continuous DDA, D-LinUCB, FBCA, Fixed-MOO, and Pareto Knee across H1–H5; if any sub-mechanism (e.g., $R_{\text{tail}}$ threshold or $h_{0,c}$) fails ablations, refine on a separate validation seed set before final test runs.

## Stage 6 — System Integration & Latency Verification (`api/`, `unity_game/`, `dashboard/`)
1. Wire `BrsecEngine` into `api/state.py` (configurable default, keeping `ccmor` selectable).
2. Add client-side RTT timing in `CaperClient.cs` so Unity integration logs *both* server inference time and true HTTP round-trip latency separately.
3. Verify `pytest`, `vite build`, and live Unity + FastAPI + React closed-loop run.

## Stage 7 — Paper Authoring & Human Study Preparation (`docs/paper/`)
1. Draft the revised IEEE/ACM paper strictly from `REVISED_PAPER_BLUEPRINT.md` and Stage 5 outputs.
2. Generate high-resolution publication figures (calibration plots, true mismatch by skill tier, decoupled shift traces, Pareto front, latency scaling).
3. Design IRB-exempt/approved counterbalanced human playtest protocol ($N \ge 30$: Fixed vs Continuous DDA vs BRS-EC) for journal/full-conference follow-up.
