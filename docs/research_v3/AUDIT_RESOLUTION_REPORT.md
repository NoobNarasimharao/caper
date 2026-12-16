# Audit Resolution & Direction Report

This report resolves potential tensions across `docs/audit_v2/` before code implementation begins.

---

## 1. Algorithmic Direction Selection (Section 3)

Consistent with `FINAL_ALGORITHM_DECISION.md`, the audits support **Direction B: Extend BRS-EC with a mathematically distinct, calibrated closed-loop control mechanism**, provisional name **`BH-BRS` (Calibrated Asymmetric-Safe Belief-Horizon Forward-Inverse Control, `caper-bhbrs-v0.3.0`)**.

Critically, per User Section 11 and Section 17 (*"prefer the simpler algorithm if a simpler algorithm performs equally well"*):
- We implement **both**:
  1. **`BRS-EC-Cal` (`caper-brsec-cal-v0.3.0`):** Single-step ($H=1$) calibrated version containing *every* P0/P1 foundation fix (unsupervised EM-IRT calibration, conformal predictive variance, $K$-hypothesis BOCPD, asymmetric overload safety, and submodular diversity) **without** $H=2$ closed-loop lookahead.
  2. **`BH-BRS` (`caper-bhbrs-v0.3.0`):** Adds **$H=2$ closed-loop Gauss-Hermite belief lookahead** over the identical calibrated components.
- Only if `BH-BRS` demonstrates statistically verified causal improvements over the matched `BRS-EC-Cal` ($H=1$) control in `EXPERIMENT_RESULTS.md` / `ABLATION_ANALYSIS.md` will $H=2$ lookahead be claimed as the primary algorithmic contribution; otherwise, we honestly report the null result and retain the cleaner $H=1$ mechanism.

---

## 2. Explicit Resolutions of Audit Contradictions

### Resolution 1: Observation Likelihood Discontinuity (`BAYESIAN_MODEL_VALIDATION.md`) vs. Zero Double-Counting (Section 5)
- **Potential Contradiction:** `BAYESIAN_MODEL_VALIDATION.md` notes that `+0.25 * (1 - completed)` causes a discontinuity in `y_diff` and mentions adding a joint Bernoulli-outcome + continuous-strain likelihood, while User Section 5 warns against **counting observations twice**.
- **Resolution:** We must **not** put `completed` inside *both* `y_strain` AND a separate Bernoulli outcome term. Instead, we cleanly separate physical strain into a **continuous physical resource/HP/time strain** variable $y_{\text{cont}} \in [0, 1]$ (excluding `completed`) OR use a **clean composite continuous target calibrated by EM-IRT**. Better yet: decompose raw encounter outcomes cleanly into:
  1. **Continuous physical combat strain** $y_{\text{cont}} = \text{clip}(w_{\text{hp}} \cdot \text{hp\_loss} + w_{\text{res}} \cdot \text{res\_ratio} + w_{\text{dur}} \cdot \text{dur\_frac}, 0, 1)$, paired with a calibrated Student-$t$ likelihood on $y_{\text{cont}} \mid E, \theta_c, W$, **AND**
  2. **Conditionally independent Bernoulli survival/completion likelihood** $P(\text{completed}_t \mid E_t, \theta_c, W_t) = \hat{p}_{\text{win}}(E_t, \theta_c, \hat{\mathbf{b}}_t, W_t)$ estimated from a calibrated classifier/logistic link trained strictly on observable EM-IRT traits!
  Wait: let's check both properties carefully! Does `hp_loss` correlate with `completed`? Yes—when a player dies (`completed=False`), `damage_received == max_health`, so `hp_loss == 1.0`. Under conditional independence assumptions, $\mathbb{P}(y_{\text{cont}}, \text{completed} \mid E, \theta_c)$ splits naturally as $p(\text{completed} \mid E, \theta_c) \cdot p(y_{\text{cont}} \mid E, \theta_c, \text{completed})$ OR simply using single unified calibrated continuous/composite `y_strain` under conformal Student-$t$ avoids conditioning complexity while avoiding double counting. **Wait:** in EM-IRT training, what happens if we test whether a decoupled weighted strain OR outcome-conditional strain works cleanly? Look at `y_cont` + weighted likelihood: **single unified strain $y_t^{\text{strain}}$ without double-counting guarantees zero correlation leakage between two likelihood factors**, provided `y_t^{\text{strain}}` is mapped *directly* to an unsupervised latent-trait EM estimator that uses *only* observable encounter stats (HP loss, resources, duration, defeat), never ground-truth `true_skill`. Let's verify exact identifiability in Stage 5 unit tests!

### Resolution 2: Credible Interval Calibration (`99.96%`) vs. RF Coverage (`88.89%`)
- **Potential Contradiction:** Why does RF test coverage sit at `88.89%` (under-covering) while BRS-EC closed-loop `ci95_coverage` is `99.96%` (under-confident / over-covering)?
- **Resolution:** `MLDifficultyModel` tree spread under-covers single predictions (`88.89%`), so Draft 2 compensated by adding heuristic `obs_sigma = 0.09` *plus* `skill_shift_hazard = 0.03` *plus* `skill_diffusion = 0.02` uniform injection at every encounter. The `5%` per-step uniform flattening prevented posterior contraction even after 20+ encounters (`mean skill_std = 0.1337`, CI width `0.524`), producing `99.96%` CI coverage. Removing the constant `5%` uniform floor via **$K$-hypothesis truncated BOCPD** and calibrating predictive observation noise $\sigma_{\text{obs,cal}}$ + RF scaling $c_{\text{cal}}$ on held-out validation splits directly fixes both numbers simultaneously.

### Resolution 3: Target Difficulty Curve Linearity vs. Flow-Corridor Flexibility
- **Potential Contradiction:** `BAYESIAN_MODEL_VALIDATION.md` notes linear `0.22 + 0.63 * theta` shares exact constants with `ProbabilisticOutcomeModel`, while rejecting nonlinear S-curves inside the generator.
- **Resolution:** Keep the interpretable linear reference center `D_target(theta) = clip(0.22 + 0.63 * theta)` inside the generator alongside a **flow-corridor tolerance**, AND test against an **independent decoupled simulator** whose true player preference curves use **perturbed slope/intercept AND non-linear sigmoidal targets** unknown to CAPER (`Exp F`).

### Resolution 4: Safety Gate Fallback vs. `safe_pool_size`
- **Resolution:** Draft 2's `safe_pool_size` returned `len(safe_records)` *after* truncating to `fallback_top_k = 3`, masking empty safe sets as `safe_pool_size = 3`. In `v0.3.0`, report `safe_candidates_count` **before** fallback (`0` if empty!), `rejected_unsafe_count`, and `safety_fallback_triggered: bool` separately. Never label fallback selections as constraint-satisfying.

### Resolution 5: Multi-Slot Persona Memory (`P3`) vs. Simplicity
- **Resolution:** Defer explicit sticky persona banks (`P3`) unless `K=4` truncated BOCPD exhibits unacceptable re-learning lag in alternating-build stress tests (`Exp C`). Keep latent dimensionality minimal (`skill` 1D grid run-lengths + `playstyle` Dirichlet run-lengths).
