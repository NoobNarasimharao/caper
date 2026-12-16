# CAPER Draft 1 — Critical Technical and Scientific Review

**Reviewed Artifact:** `docs/paper/CAPER_Conference_Paper.pdf` (7 pages, `caper-v0.1.0`, compiled from `docs/paper/CAPER_Conference_Paper.tex`)  
**Codebase & Data Verified:** `algorithm/`, `simulation/`, `experiments/`, `models/`, `api/`, `caper.db`, `tests/` (`pytest`: 24/24 passing in 3.64 s)

---

## Executive Summary of Audit

Draft 1 presents an impressive integrated engineering prototype (Python AI core, FastAPI/SQLite persistence, Unity `6000.7.0f1` 3D client, React dashboard) and clearly motivates the open-world encounter recomposition problem. However, an independent examination of the PDF, source code, and simulation logs reveals **major scientific, mathematical, and experimental flaws** that prevent Draft 1 from defending an original algorithmic contribution in a peer-reviewed IEEE/ACM venue:

1. **Weak Algorithmic Originality:** CC-MOR combines established components (EWMA, Random Forest, cosine/Jaccard similarity, James-Stein linear shrinkage, heuristic adaptive simplex weights, and a UCB-style variance penalty) using ~20 hand-tuned constants without a unifying probabilistic model or theoretical property.
2. **Moving-Target Metric Bias (`difficulty_mismatch`):** In `simulation/simulator.py`, `difficulty_mismatch` measures `|actual_difficulty - log.target_difficulty|` rather than error against the player's true latent ideal challenge. On `experiments/results/baseline_simulation_logs.csv` (seed 42), **Conventional DDA actually beats CAPER on true difficulty mismatch (`0.3079` vs `0.3421`)** and achieves higher `satisfaction_proxy` (`0.4925` vs `0.4602`). CAPER appeared superior in Table II only because confidence shrinkage lowered its internal `target_difficulty` (`0.6238` vs DDA's `0.6908`).
3. **Circular Evaluation Proxy (`balanced_proxy`):** `experiments/run_all_experiments.py` defines `balanced_proxy` as `0.45 * satisfaction_proxy + 0.30 * Qb + 0.25 * Qn`, injecting 55% of CAPER's own objective definitions into the benchmark evaluation metric.
4. **Incomplete Skill–Behaviour Decoupling:** `CapabilityVector` stores `[C, A, D, R]`, where `A, D, R` duplicate behavioural tendencies (`aggressive`, `defensive`, `resource_conscious`), feeds all 4 into `MLDifficultyModel`, and averages confidence across all 4—causing playstyle shifts to corrupt capability confidence and shrink `C(t)`.
5. **Unfavorable Ablation Results & Unexplained Discrepancies:** Table III shows `w/o Adaptive Weights (Fixed)` beats Full CAPER on both cold-start mismatch (`0.2064` vs `0.2135`, $p = 0.0256$) and full-session mismatch (`0.3058` vs `0.3115`), while `w/o History Novelty` beats Full CAPER on full mismatch (`0.2936` vs `0.3115`). Furthermore, Table II and Table III report different Full CAPER full-session mismatch (`0.3221` vs `0.3115`) due to differing `n_encounters` (`24` vs `20`) and `dwell_steps` (`6` vs `5`).
6. **Inaccurate Latency Claim for Unity Trace:** The paper reports `35.18 ms` as "mean HTTP+inference latency" over 41 encounters for `unity_player_01`. Inspecting `CaperClient.cs` and `caper.db` shows the client does not measure HTTP round-trip latency; `caper.db` stores server-side `generation_latency_ms` (43 rows, mean `33.464 ms`; first 41 rows mean `34.298 ms`), likely recorded before vectorized `tree_.predict` optimization or under Unity Editor CPU load.

---

## A. Research Problem Audit

| Question | Assessment | Evidence & Gaps |
|---|---|---|
| Is the problem sufficiently specific? | **Yes, with scope gaps** | Formally targets ambient non-quest open-world encounters $E = \{n_a\}_{a\in\mathcal{A}} \in \mathcal{E}_{\text{valid}}(W(t))$. However, "active encounters remain unchanged once started" and spatial/navmesh placement details are only in the Unity wrapper, not in the formal problem statement. |
| Is it relevant to open-world games? | **Yes** | Ambient encounter repetition, zone-ecology breaking, and scalar HP/damage scaling are well-known open-world design problems. |
| Is it genuinely different from conventional DDA and procedural encounter generation? | **Partially** | Scalar DDA tunes multipliers; combinatorial encounter generation (e.g., Kozma et al. 2021) optimizes compositions for challenge. Combining regional ecology, sequential non-repetition, and non-stationary playstyle uncertainty is a valid problem, though Draft 1 understates existing encounter-generation work. |
| Does the paper explain why enemy composition generation is important? | **Yes, conceptually** | Section I argues multiplier scaling ignores tactical roles and breaks world invariants. However, the simulator (`outcome_model.py`) models combat mostly via aggregate HP/DPS/count pressure and barely rewards tactical role matching, weakening the empirical demonstration of *composition* vs *power*! |
| Are the research questions and hypotheses testable? | **Partially** | H1–H4 are testable in principle, but **H2** and **H3** are not cleanly tested in Draft 1: H2 is confounded by moving-target `difficulty_mismatch`, and H3 is never evaluated against an external ground-truth tactical suitability model (only CAPER's own `Qb`). |

---

## B. Literature Review Audit

1. **Coverage:** Only 9 references are cited (`[1]`–`[9]`), all foundational/survey works (`Hunicke 2005`, `Booth 2009`, `Li et al. 2010`, `Yannakakis & Togelius 2011`, `Togelius et al. 2011`, `Smith & Mateas 2011`, `Yannakakis et al. 2013`, `Zohaib 2018`, `Gravina et al. 2019`).
2. **Critical Missing Research Areas:**
   - **Combat Encounter Generation:** Completely omits *Kozma, Černý, & Gemrot (2021)* ("Tackling Generation of Combat Encounters in Role-playing Digital Games", ITAT/CEUR-WS).
   - **Bayesian Uncertainty-Aware Game Adaptation:** Completely omits *González-Duque, Palm, & Risi (2020, 2021)* ("Finding Game Levels with the Right Difficulty in a Few Trials through Intelligent Trial-and-Error", IEEE CoG 2020; "Fast Game Content Adaptation Through Bayesian-based Player Modelling" [FBCA], IEEE CoG 2021) and *Herbrich et al. (2007)* (TrueSkill).
   - **Deep/Behavioural DDA:** Omits *Pfau, Smeddinck, & Malaka (2020)* (CHI 2020), *Xue et al. (2017)* (WWW '17), *Zook & Riedl (2012)* (AIIDE-12), and *Silva et al. (2017)* (Entertainment Computing).
   - **Non-Stationary Contextual Bandits:** Cites stationary `LinUCB` (Li et al. 2010) while claiming novelty on non-stationary shifts, ignoring *Wu, Iyer, & Wang (2018)* (`dLinUCB`, SIGIR) and *Russac, Vernade, & Cappé (2019)* (`D-LinUCB`, NeurIPS).
   - **Multi-Objective Optimization & Adaptive Weights / MOPCGRL:** Ignores *Jin et al. (2001)* (Dynamic Weighted Aggregation), *Deb et al. (2002)* (NSGA-II), *Zhang & Li (2007)* (MOEA/D), and *Yuan et al. (2026)* (`MOPCGRL`).
   - **Sequential Diversity & Safe Exploration:** Ignores *Carbonell & Goldstein (1998)* (MMR), *Bradley & Smyth (2001)*, *Kulesza & Taskar (2012)* (DPPs), *Sui et al. (2015)* (`SafeOpt`), and *Bakkes et al. (2009, 2012)*.
3. **Citation Accuracy:** The 9 cited works exist and their titles/years/venues in `references.bib` are accurate (with `Gravina 2019` including `arXiv:1907.04053`), though `Togelius et al. 2011` and `Smith & Mateas 2011` omit volume/pages.
4. **Research Gap Validity:** Gaps 1–4 are plausible problem statements, but the claim that *no* prior work addresses uncertainty-aware fast adaptation (Gap 2) or multi-objective trade-offs under constraints is overstated because FBCA (2021), dLinUCB (2018), and SafeOpt (2015) directly address cold-start uncertainty, non-stationarity, and safe regions in closely related forms.

---

## C. Mathematical Formulation Audit

### Summary of Mathematical Findings

| Component | PDF Eq. / Code Location | Audit Finding | Severity |
|---|---|---|---|
| **Capability Update** | Eq. (1), `capability.py:118-120`, `telemetry_features.py:84-163` | **Difficulty-blind inflation & incomplete decoupling.** `raw_combat` computes a fixed score with only `diff_factor = 0.85 + 0.30 * hint`. Beating easy encounters gives `X_C ~ 0.85` even for low-skill players (`true_skill=0.26`), inflating `C(t)`. Meanwhile `CapabilityVector` embeds `A, D, R` (behavioural dimensions), violating the claimed skill–behaviour decoupling. | **Critical** |
| **Behavioural Balance** | Eq. (2), `telemetry_features.py:201-213` | `max_std = sqrt(2)/3` is mathematically exact for the 3-simplex `[1,0,0]` (`std = sqrt(2/9) = sqrt(2)/3`). Note that OCR of PDF renders `\sqrt{2}/3`, which is correct in `.tex` (`\sqrt{2}/3`), though easily misread visually. However, when `has_actions=False`, `aggressive=defensive=evasive=0` while `balanced=0.5`, creating an inconsistent state. | **Minor** |
| **Epistemic Confidence** | Eqs. (3)–(5), `confidence.py:67-89` | **Code–paper mismatch & weak shift sensitivity.** At `t=1`, `confidence.py` hardcodes `res_ema = 0.0` and `n_eff = 1.0`, ignoring `|X(1) - 0.5|` (omitted in Eq. (3)). Because `X_i in [0,1]`, max residual is ~0.6, so `exp(-0.75 * 0.6) = 0.638`: `n_eff` retains 64% of memory on a maximal shift and recovers within ~4 steps. More fundamentally, `kappa` is not a calibrated posterior precision/credible interval. | **Major** |
| **Confidence-Gated Shrinkage** | Eq. (6), `caper.py:137-143`, `profile.py:76-96` | **Dimensional mismatch & code–paper discrepancy.** `caper.py:141` shrinks `C(t)` (capability) toward `region.default_prior_difficulty` (a *difficulty* scalar in `[0.30, 0.65]`). Plugging `prior_d = 0.30` into `0.22 + 0.63*C` yields `0.409 != 0.30`. Also, `shrunk_behaviour()` shrinks toward `(0.5, 0.5, 0.5, 0.5, 0.5)` regardless of `W(t)` (contradicting Eq. (6)/Alg. 1 line 3), and `(0.5, 0.5, 0.5, 0.5, 0.5)` is internally inconsistent because equal shares imply `balanced = 1.0`. | **Critical** |
| **Adaptive Simplex Weights** | Eqs. (7)–(9), `adaptive_weights.py:103-129` | **Ad-hoc heuristics & ablation bug.** Combines 8 hand-picked constants (`0.25, 0.20, 0.28, 0.22, 0.12, 0.20, 0.18, 0.35`) with no optimality criterion. At cold start, `lambda = (0.291, 0.000, 0.267, 0.442)`. In `caper.py:156-163`, `enable_confidence_gating=False` still lets `lambda_n` vary with `history_count`. | **Major** |
| **Difficulty Suitability ($Q_d$)** | Eq. (10), `difficulty_estimator.py:196-205, 282-290` | **Linear target cap & plug-in certainty equivalence.** `target_difficulty` maps `C in [0,1]` to `[0.22, 0.85]` clamped to region bounds. Evaluating `Qd` at point $\tilde{P}$ ignores nonlinear integration over player uncertainty. | **Major** |
| **Difficulty Uncertainty ($\sigma_{\hat{D}}$)** | `difficulty_estimator.py:123-152` | **Misattributed uncertainty.** $\sigma_{\hat{D}}$ measures Random Forest inter-tree variance on $(E, \tilde{P}, W)$ given fixed training data; it does **not** propagate player-model uncertainty $(1-\kappa_i)$ through $\hat{D}$. Multiplying static RF tree spread by $\beta_{\max}(1-\bar{\kappa}_c)$ imposes at most a `~0.03` penalty. | **Major** |
| **Behavioural Suitability ($Q_b$)** | `behavioural_suitability.py:38-99` | Hardcoded formulas tied to 4 specific role substrings (`scout/flanker`, `guard/frontline`, `tank/heavy`, `commander/leader`). Does not generalize to new roles without rewriting code. | **Minor** |
| **Sequential Novelty ($Q_n$)** | Eq. (11), `novelty.py:44-93` | `config.py` sets `history_window=10`, whereas `novelty.py` defaults to `8` (and PDF leaves $K$ and $\rho=0.72$ unspecified). Clipping `0.65*s_decay + 0.35*s_max + p_seq` at `1.0` flattens gradient above `1.0` (e.g., exact repeat vs near-repeat both hit `Qn=0`). History is global across regions rather than region-aware. | **Minor** |
| **Contextual Affinity ($Q_c$)** | `algorithm/world_model/constraints.py:185-219` | `Qc` is static per `(E, region)` and ignores `spawn_zone_id` or dynamic world events. | **Minor** |
| **Candidate Selection** | Eq. (12), `selector.py:31-62` | Additive scalarization mixes non-commensurate utilities (`Qd`, `Qb`, `Qn`, `Qc`) with a linear std penalty $-\beta \sigma_{\hat{D}}$; lacks explicit probabilistic safety constraints on catastrophic difficulty mismatch. | **Major** |

---

## D. Experimental Methodology Audit

1. **Moving-Target `difficulty_mismatch` (Critical):** `simulator.py:92` logs `abs(actual_difficulty - target_difficulty)` where `target_difficulty` is each method's internal estimate (`0.6238` for CAPER due to prior shrinkage, `0.6908` for Conventional DDA due to `0.25 + 0.60*win_rate`, `0.67-0.68` for others). Evaluating against the ground-truth simulator ideal difficulty `clamp(0.22 + 0.63 * true_skill, 0.15, 0.90)` on `baseline_simulation_logs.csv` reverses the main claim:
   - **Conventional DDA:** `true_mismatch = 0.3079`, `satisfaction_proxy = 0.4925`
   - **CAPER (CC-MOR):** `true_mismatch = 0.3421`, `satisfaction_proxy = 0.4602` (worst of all 5 methods on `satisfaction_proxy`!)
   - On low-skill archetypes `D` and `E`, Fixed Baseline (`0.1138`, `0.1340`) and Random (`0.1638`, `0.2005`) beat CAPER (`0.2927`, `0.2946`) because CAPER's difficulty-blind `C(t)` overestimates skill after easy wins.
2. **Circular Evaluation Metrics:** `balanced_proxy` (`run_all_experiments.py:135-139`) directly sums `0.45 * satisfaction_proxy + 0.30 * Qb + 0.25 * Qn`, where `Qb` and `Qn` are CAPER's own internal objective functions.
3. **Weak / Unfair Baselines:**
   - `ConventionalDDABaseline` uses binary win-rate (`0.25 + 0.60 * win_rate`) over 5 encounters; with ~91% completion, `target_d` stays stuck near `0.73–0.85` even when the player takes heavy damage.
   - `LinUCBBaseline` maintains disjoint 10D linear arms per composition signature (`~9–57` arms) with only 24 encounters per player (`144` total across 6 heterogeneous players per seed), cannot generalize across compositions, and receives CAPER's `target_difficulty` inside its reward calculation.
   - **Missing Baselines:** No Fixed-Weight MOO, Adaptive-Weight MOO, Pareto/NSGA-II, Bayesian GP-DDA (FBCA), or Non-Stationary Bandit (`dLinUCB` / `D-LinUCB`).
4. **Circular Clustering Validation:** `models/behaviour_model/evaluate_clustering.py` samples 120 players around 4 hardcoded Gaussian prototypes and then celebrates that K-Means/GMM peaks at $k=4$ (`Silhouette = 0.6742`).
5. **Simulator Bias Toward Diversity & Low-Difficulty Ceiling:** Because `actual_difficulty` in `outcome_model.py` averages `0.26–0.45` across constrained pools while `true_ideal` averages `0.5718`, high-skill players (`A`, `B`) face a region-cap ceiling where `true_mismatch` is `~0.47–0.56` for all methods. Meanwhile, combat outcome depends mostly on total HP/DPS/count, not tactical role synergy.
6. **Training/Test Separation (Module E1):** `train_difficulty.py` properly uses `GroupShuffleSplit` by `player_id` (21/6/9 players, 900 samples), preventing player leakage. However, `MLDifficultyModel` is trained on **true** capability vectors (`params.true_capability`), whereas at runtime it receives noisy/biased **estimated** capability vectors (`eff_capability`), explaining why test MAE jumps from `0.0345` (Table I) to `0.1056–0.1133` in closed-loop simulation.
7. **Multiple Comparisons:** 32 Wilcoxon tests are reported across Tables II–III without Holm-Bonferroni correction; `balanced_proxy_p = 0.0026` vs LinUCB and `cold_mismatch_p = 0.0256` (where Fixed Weights *beats* Full CAPER) are vulnerable under family-wise error control.

---

## E. Results Consistency Investigation

| Issue | Evidence | Severity | Required Correction |
|---|---|---|---|
| **1. Table II (`0.3221`) vs Table III (`0.3115`) mismatch for Full CAPER** | `run_all_experiments.py:637,641`: `run_multiseed_baselines` runs `n_encounters=24`, `dwell_steps=6` (2,160 encounters); `run_multiseed_ablation` runs `n_encounters=20`, `dwell_steps=5` (1,800 encounters). Different horizons and region dwell times yield different Full CAPER means (`0.3221` vs `0.3115`, `13.622` vs `12.433` unique). | **Moderate** | Standardize `n_encounters` and `dwell_steps` across baseline and ablation suites (or explicitly report both protocols and explain why values differ). |
| **2. 2,160 vs 1,800 encounters** | Same root cause in `run_all_experiments.py:102,308` (`15*6*24=2,160` vs `15*6*20=1,800`). | **Minor** | Harmonize sample budgets across experiments. |
| **3. Zero contextual violations across all constrained methods** | All 5 methods in Table II call `CandidateGenerator.generate()` (or `DEFAULT_PRESETS`), which filters via `CompositionConstraintEngine` before selection (`baselines/generators.py`). Thus `0%` violations proves **the shared constraint filter works**, NOT that CC-MOR outperforms baselines on feasibility. | **Major** | Frame 0% violations as an architectural invariant of Module C/D; compare against an *unconstrained* baseline (or measure constraint-satisfaction overhead) if claiming empirical superiority on validity. |
| **4. `2.189 ms` algorithm latency vs `35.18 ms` Unity trace** | `experiment_summary.json:147` reports `2.189 ms` (uninstrumented Python simulation). `caper.db` contains 43 `unity_player_01` rows with `generation_latency_ms` mean `33.464 ms` (`34.298 ms` on first 41; `rocky_mountains` ~67–74 ms, `northern_forest` ~12 ms). `CaperClient.cs` never measures HTTP latency; `api/routes/encounter.py:165` saves server-side `generation_latency_ms`. | **Major** | Correct the paper text: distinguish server-side DB-logged inference latency (recorded prior to Cython `tree_.predict` optimization or under Editor load) from true client-side HTTP round-trip latency, and measure actual client RTT if reported. |
| **5. Statistical claims vs data** | All `p`-values in `experiment_summary.json` match Table II/III (`6.1035e-5` = $2^{-14}$ for $n=15$). However: (a) `difficulty_mismatch` measures biased internal targets; (b) `w/o Adaptive Weights` significantly *outperforms* Full CAPER on Cold-Start Mismatch (`0.2064` vs `0.2135`, $p=0.0256$); (c) `w/o History Novelty` outperforms Full CAPER on Full Mismatch (`0.2936` vs `0.3115`); (d) no multiple-comparison adjustment is applied. | **Critical** | Evaluate against ground-truth latent targets, fix or replace the adaptive mechanism so ablations support rather than refute it, and apply Holm-Bonferroni correction + Cliff's delta / rank-biserial effect sizes. |
| **6. Epistemic uncertainty claims ($\kappa$, $\sigma_{\hat{D}}$)** | `shift_trace` in `experiment_summary.json` shows `behaviour_confidence` drops from `0.7648` (step 11) to `0.5703` (step 14) on shift at step 12. However, `confidence` is never calibrated against empirical estimation error (ECE/coverage), and $\sigma_{\hat{D}}$ is static RF tree spread rather than propagated player-model uncertainty. | **Major** | Add calibration metrics (95% credible interval coverage, error-uncertainty Spearman correlation, Brier/NLL) and propagate player posterior uncertainty into difficulty prediction. |
