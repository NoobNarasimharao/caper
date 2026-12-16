# Bayesian Model Validation: Observation Model, Identifiability, and Ideal Target

This document rigorously evaluates Sections 2, 3, and 6 of the research challenge: the statistical validity of the observed variable $y_t^{\text{diff}}$, the forward difficulty model $\hat{D}$, identifiability across canonical scenarios, and the linear ideal difficulty model $D_{\text{ideal}}$.

---

## 1. Conceptual Disambiguation: Difficulty vs. Strain vs. Skill

Draft 2 refers to `y_diff = extract_observed_difficulty(telemetry)` as "observed difficulty." Scientifically, four distinct latent/observable constructs must be separated:

1. **Intrinsic Encounter Difficulty $D_0(E, W)$:** Player-independent structural threat of composition $E$ in context $W$ (enemy HP, DPS, count, terrain synergy).
2. **Combat Strain $y_t^{\text{strain}}$:** Post-hoc physical resource/health/time cost incurred by a specific player in encounter $t$ (`hp_loss_frac`, `res_ratio`, `dur_frac`, `completed`). **This is what `extract_observed_difficulty` actually measures.**
3. **Player Performance $P_t$:** Outcome quality achieved relative to enemy threat (damage efficiency, survival margin, clear speed).
4. **Latent Combat Skill $\theta_c \in [0, 1]$:** Player-intrinsic capability invariant across encounters (holding fatigue/gear constant), which together with $E, W, \mathbf{b}$ generates strain $y_t^{\text{strain}} = f(E, \theta_c, \mathbf{b}, W) + \epsilon_t$.

**Key Finding:** Inverting $\hat{D}(E_t, g_m, \hat{\mathbf{b}}_t, W_t) \approx y_t^{\text{strain}}$ is statistically valid *as a nonlinear inverse regression problem* **only if** $\hat{D}$ predicts expected strain conditioned on $(E, \theta_c, \mathbf{b}, W)$ and the telemetry-to-strain map is defined independently of simulator evaluation circularity.

---

## 2. Circularity Audit of `extract_observed_difficulty` and `MLDifficultyModel`

1. **Formula Identity:** `telemetry_features.py:229-247` (`0.42 * hp_loss_frac + 0.28 * res_ratio + 0.25 * dur_frac + 0.25 * fail`) is character-for-character identical to `outcome_model.py:160-164`.
   - *Sensitivity check:* Perturbing the strain formula to `(0.55, 0.20, 0.15, 0.35)` with `dur_norm = 45.0` shifts `y_diff` by `0.0219` mean (`0.1043` max). Thus mild weight misspecification is tolerable, **provided** $\hat{D}$ is not trained using ground-truth simulator `true_skill` labels!
2. **Real-Game Training Problem:** `train_difficulty.py:67` trains `MLDifficultyModel` using `params.true_capability` (`true_skill`). In a deployed game without a synthetic simulator oracle, `true_skill` is **unobservable**. Therefore, offline pre-training of $\hat{D}$ must instead use **latent-trait estimation (e.g., alternating Expectation–Maximization / IRT calibration over multi-encounter player trajectories)** rather than oracle `true_skill` labels.

---

## 3. Likelihood Justification & Identifiability Analysis

### Student-$t$ Likelihood Form
BRS-EC uses:
$$\ell_m(y_t) = \left(1 + \frac{(y_t - \mu_{t,m})^2}{\nu s_{t,m}^2}\right)^{-(\nu+1)/2} s_{t,m}^{-1}, \qquad s_{t,m}^2 = \sigma_{\hat{D}}^2(E_t, g_m) + \sigma_{\text{obs}}^2.$$
- **Statistical Justification:** Student-$t$ ($\nu=4$) is a valid heavy-tailed scale-mixture-of-Gaussians likelihood that bounds the influence of single noisy encounters (unlike Gaussian likelihoods, whose log-likelihood grows quadratically with outlier error).
- **Flaw 1 (Gaussian-Noise Scale Assumption):** `s_{t,m}` uses heuristic `obs_sigma = 0.09` rather than a variance calibrated from held-out validation residuals (`RMSE = 0.0752` on unseen players, `MAE = 0.0459`), causing closed-loop credible intervals to over-cover at `99.96%` (mean width `0.524`).
- **Flaw 2 (Ignores Discrete Failure Boundary):** When `completed=False`, `y_diff` receives a discontinuous `+0.25` jump (`failure_bump`), violating the smooth unimodal Student-$t$ residual assumption near the win/loss threshold! A **joint Bernoulli-outcome + continuous-strain likelihood** $p(\text{completed}_t, y_t^{\text{strain}} \mid E_t, g_m)$ is strictly more principled.

### Four Diagnostic Identifiability Scenarios (Verified via Probe)

| Scenario | Verified Probe Behavior | Statistical Diagnosis |
|---|---|---|
| **1. Low-skilled (`0.25`) beating trivial `{'scout': 1}`** | `y_diff = 0.088–0.113`, `skill_mean: 0.503 -> 0.473`, **`skill_std = 0.266`** after 6 steps | **Non-identifiable (flat likelihood).** Does *not* falsely inflate to `0.85` (fixing EWMA's bug), **but** fails to localize skill because $\hat{D}$ is flat (`~0.10–0.15`) across all $g_m$. |
| **2. High-skilled (`0.85`) beating hard squad `{'commander':1,'elite':1,'guard':2}`** | `y_diff = 0.477–0.547`, `skill_mean: 0.790 -> 0.839`, `std: 0.129 -> 0.078` | **Identifiable.** Steep gradient $\partial \hat{D}/\partial \theta_c$ concentrates posterior accurately within 3 encounters. |
| **3. Skilled (`0.82`) performing poorly once (`skill_slump` at step 5)** | Step 4: `0.720`; Step 5 (`y_diff=0.273`): drops to `0.674`, `h_c = 0.035` | **Robust to 1-step slump.** Student-$t$ likelihood + `h_0=0.03` prevents catastrophic reset on a single bad encounter. |
| **4. Playstyle shift (`agg -> def`) with fixed skill (`0.80 -> 0.78`)** | Seed 1000–4973 (30 seeds): `style_confidence` drops `0.625 -> 0.362`, `skill_mae` stays `0.058–0.062` | **Well-isolated.** Separate Dirichlet-Multinomial filter absorbs playstyle drift unless strain itself shifts sharply. |

**Does the posterior estimate latent skill or latent performance?**  
In the simulator, because $\theta_c$ is the *only* latent capability parameter driving strain given $\hat{\mathbf{b}}_t, E_t, W_t$, the posterior estimates latent skill modulo $\hat{\mathbf{b}}_t$ error. In real play, however, any unmodeled temporary factor (e.g., player distracted, testing a new weapon without changing action counts) is absorbed into $\theta_c$ — meaning $\theta_c$ is actually **effective encounter-level performance capability** at time $t$, not immutable biological skill.

---

## 4. Critical Assessment of $D_{\text{ideal}}(\theta_c, W) = \operatorname{clip}_{[D_{\min}(G), D_{\max}(G)]}(0.22 + 0.63\,\theta_c)$

1. **Strengths:** Bounded strictly inside $[0.22, 0.85]$ and clamped to regional invariants $[D_{\min}(G), D_{\max}(G)]$; prevents asking a novice (`0.15`) for zero-threat encounters (`0.0`) or asking an expert (`0.95`) for mathematically impossible lethality (`1.0`).
2. **Weaknesses & Alternatives:**
   - **Shared-Constant Bias:** `Continuous DDA` targets a fixed `0.48` strain, whereas BRS-EC's `target_vec` uses the *exact same* `0.22 + 0.63 * g_m` linear map used by `ProbabilisticOutcomeModel` (`outcome_model.py:169`)! Thus, BRS-EC assumes the designer's true flow curve is already known exactly.
   - **Behaviour-Conditioned Target Range:** Aggressive players (`high aggression`) may prefer higher-tempo burst pressure (higher acceptable strain variance), whereas resource-conscious players (`high resource_discipline`) may prefer lower attrition strain. Instead of a single point target $D^*$, a **region- and style-adaptive target band** $[D^*_{\text{low}}(\theta_c, \mathbf{b}, W),\, D^*_{\text{high}}(\theta_c, \mathbf{b}, W)]$ (a *flow corridor*, Zohaib 2018) is both simpler to justify and avoids over-penalizing benign difficulty variance inside the flow channel.
   - **Nonlinear / Sigmoidal Curves:** A logistic/S-curve target offers no empirical advantage over linear scaling without human preference data and adds unnecessary parameters (`+2` slope/inflection parameters). **Recommendation:** Keep a linear skill-to-target mapping as default, generalize to a **flow-band target interval** $[D^* - \epsilon_{\text{flow}}, D^* + \epsilon_{\text{flow}}]$ rather than a razor-thin point target, and treat exact target parameters `(a, b)` as unknown or perturbed in sensitivity experiments.

---

## 5. Random Forest Difficulty Model Validation (`Section 6`)

Verified metrics on 9 unseen test players (`900` total samples, `GroupShuffleSplit` 21 train / 6 val / 9 test):
- **Static Weight Sum:** Test MAE `0.1709`, RMSE `0.1995`, $R^2 = 0.5242$
- **Ridge Linear:** Test MAE `0.0740`, RMSE `0.1014`, $R^2 = 0.8771$
- **Random Forest (Selected):** Val RMSE `0.0563`, Test MAE `0.0459`, Test RMSE `0.0752`, Test $R^2 = 0.9325$
- **Gradient Boosting:** Val RMSE `0.0618`, Test MAE `0.0446`, Test RMSE `0.0740`, Test $R^2 = 0.9346$

### Three Important Findings on Module E1
1. **Selection Rationale Is Valid:** Random Forest beat Gradient Boosting on the *validation* split (`0.0563` vs. `0.0618` RMSE), so selecting RF on validation RMSE without peeking at test metrics is methodologically clean—and RF naturally yields per-tree ensemble variance $\sigma_{\hat{D}}$ (unlike deterministic single-path GBR without quantile/ensemble trees).
2. **Monotonicity Verified:** Across all `92` valid compositions in all 4 regions, RF produced **`0/92`** non-monotonic upward bumps $> 0.01$ as $\theta_c$ rises from `0.05` to `0.95`! However, tree-step plateaus can still create locally flat regions (`dmu/dtheta = 0`), reducing Fisher sensitivity at fine grid resolution.
3. **RF Tree Uncertainty Calibration:** On the 9 unseen test players, RF inter-tree std (`mean = 0.0477`) correlates meaningfully with actual absolute error (`Spearman rho = 0.54`, $p < 10^{-4}$), with **88.89%** empirical 95%-interval coverage (`|y - pred| <= 1.96 * std`). Thus RF tree spread captures relative epistemic uncertainty well, though it slightly under-covers (`88.9%` vs. `95%`) unless scaled by a validation conformal/inflation factor ($\approx 1.25\times$ rather than adding a blind `obs_sigma = 0.09`).
