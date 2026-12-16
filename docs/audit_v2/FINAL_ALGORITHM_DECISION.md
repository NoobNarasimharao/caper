# Final Research Decision: Fate of BRS-EC

**Evaluated Candidate:** `BRS-EC` (`CAPER: Bayesian Regime-Switching Forward-Inverse Control for Dynamic Open-World Combat Encounter Recomposition`, `caper-brsec-v0.2.0`)  
**Decision Options:**
- **Option A:** Preserve `BRS-EC` as the final algorithm.
- **Option B:** Strengthen `BRS-EC` with a mathematically distinct contribution.
- **Option C:** Replace `BRS-EC` with a fundamentally different algorithm.

---

## 1. Decision

**RECOMMENDED DECISION: OPTION B — Strengthen `BRS-EC` with a Mathematically Distinct Contribution (and Correct Foundational Validity Flaws), while Preserving `BRS-EC (v0.2.0)` as a Mandatory Benchmark Baseline.**

---

## 2. Evaluation Against Each Option

### Why Option A (Preserve BRS-EC As-Is) Is Rejected
Accepting `BRS-EC (v0.2.0)` unchanged would fail rigorous IEEE/ACM peer review on five independently verified grounds:
1. **Insufficient Algorithmic Originality:** Each individual component—1D grid Bayesian latent-trait inversion (Lord, 1980), 1-step uniform reset mixing (degenerate BOCPD/IMM; Adams & MacKay, 2007), two-sided Gaussian chance constraint (Charnes & Cooper, 1959), and weighted linear diversity scoring (MMR; Carbonell & Goldstein, 1998)—is already established, without a unified closed-loop control or theoretical breakthrough linking them.
2. **Broken Safe Set (`50.42%` Fallback Rate):** Symmetric tail-risk filtering fails to find any safe candidate on `50.42%` of all encounters (`65.62%` during steps `0–3`), falling back into a fixed 3-candidate pool with tail risk reaching `96.2%`.
3. **Severe Posterior Under-Confidence (`99.96%` Coverage):** Nominal `95%` credible intervals cover `99.96%` of encounters (`mean skill_std = 0.1337`, CI width `0.524` across `[0, 1]`), inflating predicted variance and directly causing safe-set collapse.
4. **Offline Oracle Circularity & Baseline Asymmetry:** `MLDifficultyModel` is trained on `900` offline records labeled with oracle `true_skill`, whereas competing adaptive baselines (`FBCA`, `D-LinUCB`, `Shared LinUCB`) run without equivalent offline warm-starting, and the observation strain vector matches the simulator's strain synthesis weights.
5. **Myopic Diversity-vs-Flow Trade-Off:** Removing `History Novelty` improves BRS-EC's primary metric (full difficulty mismatch `0.1729` vs `0.1817`, Holm $p = 5.59 \times 10^{-8}$), exposing a suboptimal immediate objective formulation.

### Why Option C (Full Replacement) Is Rejected
Replacing the forward-inverse Bayesian architecture entirely (e.g., switching to black-box offline RL, MCTS, or linear bandits) would throw away `BRS-EC`'s genuinely effective structural insight:
- Separating **observed combat strain** $y_t$ from **latent player capability** $\theta_c$ via inversion of a compositional difficulty surface $\hat{D}(E, \theta_c, W)$ solves the severe skill-inflation pathology seen in `Continuous DDA` (`skill_mae`: `0.0471` vs `0.2671`) and `CC-MOR` (`0.2053`), reducing low-skill player mismatch from `0.15–0.28` down to `0.050–0.063` in seed `1000`.
- Maintaining factored, interpretable `(skill posterior, Dirichlet playstyle, region constraint)` state enables zero-shot adaptation to new regional enemy catalogs without retraining a black-box policy network.

### Why Option B (Targeted Algorithmic Strengthening) Is Optimal
Strengthening `BRS-EC` preserves its verified Bayesian forward-inverse backbone while introducing a **mathematically distinct closed-loop control mechanism** and eliminating every experimental/calibration defect:

---

## 3. Specification of the Strengthened Algorithm (Proposed `v0.3.0`: Belief-Horizon Asymmetric-Safe Forward-Inverse Control, `BH-BRS`)

1. **Non-Circular Unsupervised Forward Calibration (EM-IRT Surrogate Training):**
   - Strip oracle `true_skill` labels from `difficulty_training_dataset.csv`.
   - Train $\hat{D}(E, \hat{\theta}_i, W)$ iteratively via Expectation-Maximization / Bayesian alternating updates over raw multi-encounter combat telemetry (`health_loss`, `resource_spent`, `duration_s`, `defeat`), identifying latent $\theta_i$ purely up to scale/anchor without oracle ground truth.
   - Apply split-conformal / scale calibration on held-out player residuals (`GroupShuffleSplit`) so empirical predictive intervals track true `~95%` coverage instead of RF `88.89%` / Bayesian `99.96%`.

2. **Truncated Multi-Hypothesis BOCPD Regime Tracking (`K=4` Run-Length Hypotheses):**
   - Replace `BRS-EC`'s heuristic 1-step uniform reset (`h_c >= 0.03`, $\eta_c = 0.02$) with exact truncated Bayesian Online Changepoint Detection (`K=4` active run-length weights) so transient combat anomalies are absorbed smoothly without wiping valid historical evidence (`skilled_slump` recovery without catastrophic memory loss on repeated shifts).

3. **Asymmetric Overload Chance Constraint + Minimax Fallback:**
   - Replace symmetric $\mathbb{P}(|D - D_{\text{ideal}}| > \delta)$ with an **overload chance constraint**:
     $$\mathbb{P}\big(D(E, \theta, W) > D_{\text{ideal}}(\theta, W) + \delta_{\text{over}}\big) \le \alpha_{\text{over}}$$
     treating starter-zone ease ceilings (`village_outskirts` `9` compositions, `northern_forest` `11`) cleanly via feasibility projection rather than fake constraint failures.

4. **Tractable $H=2$ Closed-Loop Dual Control with Submodular Trajectory Diversity:**
   - Pre-cache static region-grid lookup tables $\mathbf{D}_W \in \mathbb{R}^{|\mathcal{E}_W| \times G}$ (`< 0.5 ms` amortized decision cost).
   - Over the top $M_{\text{cand}} \le 6$ safe candidates, evaluate `S=3` Gauss-Hermite predictive outcome branches $b_{t+1}^{(s)} = \mathcal{U}(b_t, E_t, y_t^{(s)})$ and optimize two-step expected flow + style + **submodular archetype coverage**:
     $$E_t^* = \arg\max_{E_t \in \mathcal{C}_t} \left\{ R_0(E_t \mid b_t, \mathcal{H}_t, W_t) + \gamma \sum_{s=1}^S \omega^{(s)} \max_{E' \in \mathcal{S}(b_{t+1}^{(s)})} R_1\big(E' \mid b_{t+1}^{(s)}, \mathcal{H}_t \cup \{E_t\}, W_t\big) \right\}$$
   - This directly addresses *both* `low_easy` ambiguity trapping (endogenous Value-of-Information when belief variance hurts step $t+1$ safety/flow) *and* the `w/o History Novelty` trade-off (`0.1729` vs `0.1817`) via joint trajectory diversity planning.

---

## 4. Scientific Defense Plan

To verify that `BH-BRS` adds genuine algorithmic value over `BRS-EC (v0.2.0)`:
- Keep **`BRS-EC (v0.2.0)`** verbatim as Baseline H alongside **`CC-MOR (v0.1.0)`**, **`FBCA (warm-started)`**, **`D-LinUCB (warm-started)`**, **`Continuous DDA`**, **`Fixed-Weight MOO`**, **`Pareto Knee`**, **`Random`**, and **`Fixed`**.
- Require **all baselines and `BH-BRS`** to operate on a **decoupled evaluation simulator** (perturbed telemetry mechanics and strain weights distinct from internal inference weights) with zero oracle `true_skill` leakage.
- Require `BH-BRS` to demonstrate statistically verified improvements in **(i) safe-set feasibility rate (`100% - fallback%`)**, **(ii) empirical `~95%` CI calibration**, **(iii) joint Pareto dominance of difficulty mismatch AND archetype diversity (`w/o History Novelty` conflict eliminated)**, and **(iv) identifiability recovery on low-contrast starter sequences**.
