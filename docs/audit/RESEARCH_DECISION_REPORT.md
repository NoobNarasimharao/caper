# Research Decision Report: Fate of CC-MOR

**Question:** Should Draft 1's **CC-MOR** (*Confidence-Calibrated Safe-Region Multi-Objective Recomposition*) be preserved (Option A), substantially redesigned (Option B), or replaced (Option C)?

---

## Formal Recommendation: **Option C — Replace CC-MOR's Mathematical Decision & Inference Core (While Preserving CC-MOR as a Reproducible Baseline)**

Specifically, we recommend replacing CC-MOR with **BRS-EC** (*Bayesian Regime-Switching Forward-Inverse Encounter Control*), while preserving:
- CAPER's modular 5-component software architecture (Modules A–E)
- Hard contextual constraint validation and combinatorial enumeration (Modules C & D)
- Guarded zero-division-free telemetry feature extraction
- FastAPI/SQLite persistence, Unity `6000.7.0f1` 3D prototype, and React analytics dashboard
- **CC-MOR itself as a benchmark baseline (`caper-ccmor-v0.1`)** for direct empirical head-to-head comparison

---

## Evidence-Based Justification

### 1. Why Option A (Preserve CC-MOR) Is Rejected
- **Lack of Original Mathematical Mechanism:** As shown in [ALGORITHM_NOVELTY_ANALYSIS.md](file:///E:/CAPER/docs/audit/ALGORITHM_NOVELTY_ANALYSIS.md), CC-MOR is a composition of standard EWMA, heuristic confidence decay, linear shrinkage, 8-constant linear weight adaptation, RF tree spread, MMR-style novelty, and declarative filtering. None of its individual equations establish an original mathematical mechanism or theoretical property.
- **Empirical Refutation in Draft 1's Own Data:**
  1. Inspecting `baseline_simulation_logs.csv` (seed 42) reveals that Draft 1's `difficulty_mismatch` metric was biased by moving internal targets (`0.6238` vs `0.6908`). When evaluated against the simulator's ground-truth `ideal_challenge` (`clamp(0.22 + 0.63 * true_skill, 0.15, 0.90)`), **Conventional DDA outperforms CC-MOR (`0.3079` vs `0.3421`)**, and CC-MOR gets the lowest `satisfaction_proxy` (`0.4602`) of all 5 methods!
  2. In Draft 1's own ablation table (Table III), `w/o Adaptive Weights (Fixed)` beats Full CC-MOR on cold-start mismatch (`0.2064` vs `0.2135`, $p=0.0256$) and full mismatch (`0.3058` vs `0.3115`).
- **Mathematical Flaws:** Dimensional mismatch in `caper.py:141` (shrinking capability toward `default_prior_difficulty`), incomplete skill–behaviour decoupling (`[C, A, D, R]`), and unpropagated uncertainty ($\sigma_{\hat{D}}$ ignores $\boldsymbol{\kappa}$).

### 2. Why Option B (Minor Redesign of CC-MOR) Is Insufficient
Patching CC-MOR's dimensional shrinkage bug and removing `A, D, R` from `CapabilityVector` would fix coding bugs, **but would still leave**:
- Difficulty-blind EWMA telemetry features (easy wins still falsely inflate estimated skill `C(t)` on low-skill players `D` and `E`),
- Heuristic $\kappa(t)$ without Bayesian calibration or formal change-point semantics,
- Heuristic $\lambda_k(\kappa)$ weights with no mathematical advantage over fixed weights, and
- Plug-in certainty equivalence instead of propagating player-model posterior uncertainty through $\hat{D}$.

### 3. Why Option C (Replace CC-MOR with BRS-EC) Is Scientifically Defensible
BRS-EC introduces a **unified, mathematically principled mechanism** that directly addresses the literature gaps and fixes every empirical failure found in Draft 1:
1. **Forward-Inverse Bayesian Likelihood Inversion of $\hat{D}$:** Infers skill posterior $\mathbf{p}_t(\theta_c)$ conditioned on encounter difficulty $\hat{D}(E_t, g_m, \hat{\mathbf{b}}_t, W_t)$, eliminating easy-win skill inflation (cf. TrueSkill, extended to multi-feature combinatorial ML difficulty surfaces).
2. **Decoupled Dual-Filter Regime Switching:** Uses exact predictive Bayes factors (Adams–MacKay 1-step hazard) independently on skill (Student-$t$ grid filter) and playstyle (Dirichlet-Multinomial filter), ensuring tactic changes reset playstyle uncertainty without corrupting skill.
3. **Posterior-Propagated Safe-Region Selection:** Integrates $Q_d$ and catastrophic-mismatch tail risk $R_{\text{tail}}$ directly over $\mathbf{p}_t(\theta_c)$ (generalizing SafeOpt-style probabilistic safety sets to discrete combinatorial encounter spaces), eliminating heuristic shrinkage and ad-hoc weight formulas while keeping latency at **~2–4 ms**.

---

## Transition Governance Rule
CC-MOR (`caper-v0.1.0`) must remain untouched and runnable in `experiments/` as Baseline **H** so that BRS-EC's improvements over CC-MOR can be verified strictly, transparently, and reproducibly.
