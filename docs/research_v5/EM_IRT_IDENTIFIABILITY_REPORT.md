# EM-IRT Identifiability & Convergence Report (CAPER Phase 5)

**Artifact Audited:** [`models/difficulty_model_v3/train_difficulty_v3.py`](file:///E:/CAPER/models/difficulty_model_v3/train_difficulty_v3.py)  
**Audit Output:** [`experiments/results_v5/em_irt_calibration_audit.json`](file:///E:/CAPER/experiments/results_v5/em_irt_calibration_audit.json)

---

## 1. Identifiability Formulation & Parameter Anchoring

Standard two-parameter/nonparametric Item Response Theory (IRT) exhibits **scale, shift, and sign-flip non-identifiability**: any monotone transformation of latent ability $\theta_i$ absorbed into the forward response surface $\hat{f}(E, \theta)$ yields identical observation likelihoods.

`train_difficulty_v3.py` enforces identifiability through two mechanisms:
1. **Observable Cold-Start Initialization:** Player rank-ordered initial score $\tilde{\theta}_i^{(0)} = \overline{D_{\text{base}}(E) + 0.30\,\text{completed} - 0.65\,y_{\text{strain}}}$ mapped onto $[0.16, 0.88]$.
2. **M-Step Rank-Uniform Re-Anchoring:** Sorted E-step posterior means mapped linearly onto `np.linspace(0.16, 0.90, n_p)`.

### Critical Vulnerability Discovered: Sign-Flip Ambiguity Under Uninformative Initialization
When tested on Cohort Seed `123` over 12 cross-fitted EM iterations under three initializations ([`em_irt_calibration_audit.json`](file:///E:/CAPER/experiments/results_v5/em_irt_calibration_audit.json)):

| Initialization Scheme | Iter-12 Train Pearson $r$ | Unseen Test Pearson $r$ | Unseen Test Spearman $\rho$ | Test $\theta$ MAE |
|---|---|---|---|---|
| `strain_rank` (Domain-grounded) | `+0.9470` | `+0.9116` | `+0.8303` | `0.0775` |
| `random_uniform` | `+0.9329` | `+0.9026` | `+0.8303` | `0.0827` |
| `constant` ($\theta^{(0)} = 0.50$) | **`-0.9491`** | **`-0.9219`** | **`-0.8182`** | `0.3627` |

**Diagnosis:** Under an unconstrained Random Forest surrogate, initializing all players identically causes the 5-fold GroupKFold M-step to break symmetry arbitrarily — here inverting the latent skill axis ($r = -0.9491$). Therefore, EM-IRT identifiability **critically depends** on an orientation-fixing observable initialization (`strain_rank`) or monotonic constraint on $\partial \hat{f} / \partial \theta < 0$.

---

## 2. Multi-Seed Convergence & Finite-Sample Stability (5 Seeds, 44 Players Each)

| Seed | Train/Val/Test Players | Iter-12 `mean_theta_delta` | Unseen Test Pearson $r$ | Unseen Test Spearman $\rho$ | Test $\theta$ MAE |
|---|---|---|---|---|---|
| `123` | 25 / 9 / 10 | `0.02467` | `0.9116` | `0.8303` | `0.0775` |
| `223` | 25 / 9 / 10 | *(recorded in JSON)* | `0.9203` | `0.8788` | `0.0830` |
| `323` | 25 / 9 / 10 | *(recorded in JSON)* | `0.9352` | `0.9273` | `0.0712` |
| `423` | 25 / 9 / 10 | *(recorded in JSON)* | `0.9523` | `0.8667` | `0.0632` |
| `523` | 25 / 9 / 10 | *(recorded in JSON)* | `0.7809` | `0.8424` | `0.0904` |

**Convergence Behavior:** On seed `123` across 12 iterations, `mean_theta_delta` oscillates non-monotonically (`0.04193 -> 0.01973 -> 0.01233 -> 0.01480 -> 0.02220 -> 0.01973 -> 0.01480 -> 0.01727 -> 0.01727 -> 0.02467`), because Random Forest refitting noise and discrete rank-grid jumping prevent strict fixed-point contraction. Cross-fitted out-of-fold Pearson $r$ remains strong ($\ge 0.93$ on `123` throughout), though unseen 10-player test correlation drops to `0.7809` on seed `523` due to small test cohort size.

---

## 3. Distribution-Shape Identifiability Limitation (`rank_uniform` vs. `mean_var_affine`)

Because `np.linspace(0.16, 0.90, n_p)` forces inferred training skills to be Uniformly spaced, **skewed populations suffer distortion**:
- Evaluating the **saved `difficulty_em_irt_v3.pkl`** (trained on uniform cohort `123`) on fresh out-of-distribution cohorts (`N=30` players):
  - `uniform_fresh`: Pearson $r = 0.9229$, Spearman $\rho = 0.9301$
  - `bimodal`: Pearson $r = 0.9554$, Spearman $\rho = 0.9284$
  - `high_noise_shift` ($\sigma=0.14$): Pearson $r = 0.9016$, Spearman $\rho = 0.9253$
  - **`skewed_low` (`Beta(1.5, 4.5)`):** Pearson $r = \mathbf{0.5074}$, Spearman $\rho = \mathbf{0.5155}$ (rank compression near low skill collapses discrimination when using a model anchored strictly on uniform cohorts!).
- On a freshly retrained 60-player `skewed_low` cohort, `mean_var_affine` anchoring yields $r = 0.8916$ train / `0.8772` test (`theta MAE = 0.1522`) vs `rank_uniform` $r = 0.8729$ train / `0.8752` test (`theta MAE = 0.1628`).
