# Final Research Verdict (`CAPER Phase 3`)

This document directly answers all eleven scientific evaluation questions specified in Section 20 based solely on verified implementation, statistical tests, and executed experiments (`experiments/results_v3/experiment_summary_v3.json`, `models/difficulty_model_v3/em_irt_metrics_v3.json`, `pytest`).

---

## 1. What mathematical problems were discovered?
Auditing Draft 2 (`BRS-EC v0.2.0`) uncovered five mathematical and experimental flaws:
1. **Oracle training circularity:** Offline RF training (`difficulty_regressor.pkl`) relied on simulator ground-truth `true_capability` labels (`true_skill`), while `extract_observed_difficulty` mirrored simulator strain weights identically.
2. **Safe-set collapse (`50.42%` fallback rate):** Two-sided tail-risk gating $|D - D^*| > 0.25$ treated benign under-challenge in low-tier zones (`village_outskirts` `9` compositions, `northern_forest` `11`) as safety violations, causing empty safe sets on `50.42%` of encounters (`65.62%` cold start) and silent fallback violations up to `96.2%` risk.
3. **Closed-loop posterior under-confidence (`99.96%` coverage, width `0.524`):** Heuristic `obs_sigma=0.09` plus `5%`/step uniform diffusion (`0.03 + 0.02`) prevented posterior contraction, while raw RF variance under-covered validation residuals (`88.89%`).
4. **Irreversible 1-step reset memory loss & flat-likelihood non-identifiability:** Single-step stay/reset mixing erased prior regimes under noise streaks or repeated build switches, and myopic selection stalled on trivial `low_easy` starter encounters (`std=0.266` after 6 encounters).
5. **Myopic flow-vs.-diversity trade-off & unfair baseline priors:** Linear step-level `Qn` degraded flow alignment (`0.1817` vs `0.1729` w/o novelty, $p_{\text{Holm}} < 10^{-4}$), and cold-start baselines (`FBCA`, `D-LinUCB`) lacked offline training data given to `BRS-EC`.

---

## 2. Which audit recommendations were implemented?
All **`P0`**, **`P1`**, and **`P2`** findings in `AUDIT_IMPLEMENTATION_MATRIX.md` were implemented on branch `research/phase3-bhbrs`:
- **P0 (`A1`):** Replaced oracle-trained regression with **5-fold cross-fitted unsupervised EM-IRT calibration** (`zero true_skill access`) and added `DecoupledOutcomeModelV3` with perturbed strain weights and unknown non-linear targets.
- **P0 (`A2`):** Implemented held-out player **split-conformal variance calibration** (`rf_scale=1.36`, `obs_noise_sigma=0.035`) and eliminated the `5%`/step global uniform floor via a reflective local tridiagonal neighbor kernel.
- **P0 (`A3`):** Replaced symmetric tail risk with an **asymmetric overload chance constraint** ($\mathbb{P}(D > D^* + 0.25) \le 0.20$) and deterministic minimax fallback with explicit `safety_fallback_triggered` and pre-fallback `safe_pool_size` provenance.
- **P0 (`A4`):** Added **`Warm FBCA`** and **`Warm D-LinUCB`** initialized from the exact `850` observable offline records.
- **P1 (`A5–A7`):** Enforced single strain observation likelihood (zero double counting), **log-space $K=4$ Truncated BOCPD**, **submodular square-root window coverage**, and **3-point Gauss-Hermite $H=2$ closed-loop Blackwell VoI lookahead** paired with exact matched $H=1$ control (`BRS-EC-Cal`).
- **P2 (`A8–A9`):** Evaluated unknown `shifted_linear` and `sigmoid` simulator target curves (`Exp F`), integrated multi-version engine selection (`caper-bhbrs-v0.3.0`, `caper-brsec-cal-v0.3.0`, `caper-brsec-v0.2.0`, `caper-v0.1.0`) into FastAPI, SQLite, and the React dashboard.

---

## 3. Which recommendations were rejected and why?
- **Replacing the framework with RL (DQN/PPO) or deep POMCP (`R1`):** Rejected because fixed-action RL fails zero-shot when world catalogs change (`Exp F`) and deep MCTS trees exceed CPU real-time game frame budgets (`>100 ms`).
- **Fitting free-parameter nonlinear S-curves inside the generator (`R2`):** Rejected to avoid overfitting unobservable human preference curves; tested strictly as an *external* decoupled simulator regime instead.
- **Explicit multi-slot persona memory banks (`R3`):** Deferred (`P3`) because $K=4$ Truncated BOCPD already achieved `0.1586` alternating-build style MAE (outperforming Draft 2 `0.1752` and No-Switch `0.2639`) without adding unidentifiable discrete persona state variables.

---

## 4. What is the final algorithm?
**Calibrated Asymmetric-Safe Belief-Horizon Forward-Inverse Control (`BH-BRS`, `caper-bhbrs-v0.3.0`)**: a closed-loop Bayesian encounter controller uniting unsupervised cross-fitted `EM-IRT` forward difficulty calibration, split-conformal residual variance, log-space `K=4` Truncated BOCPD over latent skill and playstyle, asymmetric overload chance constraints with minimax fallback transparency, submodular sliding-window archetype coverage, and 3-point Gauss-Hermite $H=2$ Blackwell Value-of-Information lookahead.

---

## 5. What is its strongest scientifically supported contribution?
Two tightly coupled, experimentally isolated mechanisms:
1. **Non-circular `EM-IRT` latent calibration + asymmetric overload safety**, which eliminates oracle ground-truth dependency (`audit_latent_r = 0.9117`), cuts empty-safe-set fallbacks from `50.42%` to **`0.60%`**, holds overload violations at **`2.99%`** (`ECE = 0.0274`), and *beats* oracle-trained Draft 2 on unseen decoupled cohorts (`0.2326` vs `0.2338` mismatch; `0.0702` vs `0.0904` skill MAE).
2. **Closed-loop $H=2$ Blackwell Value-of-Information (`BH-BRS` vs. exact matched $H=1$ control `BRS-EC-Cal`)**, which causally reduces cold-start mismatch (`0.2221` vs `0.2352`, $p_{\text{Holm}}=3.54\times 10^{-7}$), lowers `skill_mae` (`0.0711` vs `0.0744`, $p_{\text{Holm}}=2.13\times 10^{-4}$), resolves starter-zone identifiability stalls (`-60%` Step 3 error in `Exp J`), and pairs with submodular diversity without hurting overall flow ($p_{\text{Holm}}=1.0$).

---

## 6. How does it differ from the closest existing research?
- Unlike **FBCA** (González-Duque et al., 2021), which fits a black-box GP per player (`0.2394` warm mismatch), `BH-BRS` inverts an unsupervised compositional `EM-IRT` forward surface into factored skill/playstyle posteriors (`0.2012` mismatch, $\delta=-1.0$).
- Unlike **SafeOpt** (Sui et al., 2015), `BH-BRS` constrains one-sided overload exceedance rather than symmetric GP bounds (`0.60%` fallback vs `>50%`).
- Unlike **BALD / Greedy InfoRatio** (`Safe-IDER`), which failed to improve Draft 2 (`p_holm=0.458`), `BH-BRS` computes exact **task-utility Bellman VoI** over step-$t+1$ safe continuation value in `< 7 ms` on CPU.

---

## 7. Which experimental improvements were demonstrated?
- **`34 / 34` pytest unit, math, property, and API integration tests pass (`2.65 s`),** React dashboard production build passes (`1.72 s`), and `caper.db` migration preserves all `43` legacy Unity rows.
- **`BH-BRS` outperforms all `11` non-oracle baselines** (including warm-started `FBCA-Warm` and `D-LinUCB-Warm`) across `30` seeds (`p_holm <= 1.45e-7`, Cliff's $\delta = -1.0$).
- **Statistically validated causal gain over Matched $H=1$ Control (`BRS-EC-Cal`)** in cold-start alignment (`-0.0131`, $p_{\text{Holm}}=3.54\times 10^{-7}$), latent `skill_mae` (`0.0711` vs `0.0744`, $p_{\text{Holm}}=2.13\times 10^{-4}$), CI coverage (`90.83%` vs `89.25%`), and starter-zone identifiability (`0.0417` vs `0.1048` Step 3 MAE).
- **Submodular diversity eliminates Draft 2's mismatch-vs-diversity trade-off** (`0.2012` vs `0.2026` w/o diversity, $p_{\text{Holm}}=1.0$).
- **Verified overload safety (`2.99%` violations, `0.60%` fallback, `ECE=0.0274`)** and **unseen-cohort superiority over oracle Draft 2 (`skill_mae 0.0702` vs `0.0904`)**.

---

## 8. Which experiments failed or showed honest regressions?
1. **Aggregate Mismatch vs. Oracle-Trained `BRS-EC Draft 2` on Seen Cohorts (`Exp D`):** Unsupervised `BH-BRS` scores `0.2012` vs oracle-trained `BRS-EC v0.2`'s `0.1830` ($p_{\text{Holm}}=1.45\times 10^{-7}$), an honest consequence of removing ground-truth `true_skill` training labels (which reverses when evaluated on unseen cohorts in `Exp F`).
2. **Stationary Cost of Regime Switching (`Exp E`):** Disabling BOCPD achieves slightly lower stationary mismatch (`0.1988` vs `0.2012`, $p_{\text{Holm}}=4.69\times 10^{-4}$) at the cost of under-coverage (`87.32%`) and catastrophic failure on abrupt shifts (`0.4350` MAE in `Exp C`).
3. **2-Step Consecutive Noise Streaks (`Exp C`):** `BH-BRS v0.3` experiences `0.1007` transient MAE vs `No Switch`'s `0.0700` when two extreme consecutive glitches occur back-to-back.
4. **Heuristic Fallback on Unseen Archetypes (`Exp F`):** Without EM-IRT retraining on brand-new enemy archetypes (`pyromancer`, `warden`), `BH-BRS` incurs `10.83%` overload and `66.17%` CI coverage vs Draft 2 heuristic `5.17%`.

---

## 9. What limitations remain?
Synthetic combat simulation proxies (no live human playtest yet), heuristic-mode variance under-coverage on completely untrained enemy archetypes, minor stationary hazard cost of BOCPD, and lack of live Unity runtime re-profiling during Phase 3.

---

## 10. Is the algorithm sufficiently supported for a conference submission?
**YES — as a principled, non-circular, causally isolated system-and-algorithm paper (`EM-IRT + Asymmetric-Safe H=2 Blackwell VoI`), provided Draft 3 states all limitations and oracle-vs.-unsupervised trade-offs transparently.** Because every foundational bug identified in Audit v2 (oracle leakage, `50.42%` fallback, `99.96%` coverage, greedy `InfoRatio` null result, and myopic diversity loss) has been mathematically corrected and causally verified against a matched $H=1$ control across 30 seeds, the contribution now rests on solid scientific evidence.

---

## 11. Is additional research necessary before Draft 3?
- **Simulation & Algorithmic Validation:** **Complete** for conference submission (Experiments A–J executed and statistically verified).
- **Recommended Optional Strengthening Before Final Camera-Ready:** Run a lightweight **human playtest evaluation** (comparing perceived challenge/variety against synthetic proxies) and inspect whether Bayesian shrinkage of heuristic variance on unseen enemy catalogs reduces `Exp F`'s `10.83%` heuristic overload rate.
