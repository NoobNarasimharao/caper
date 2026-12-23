# CAPER Phase 6 — Equation-to-Implementation Mapping

| Manuscript Equation / Algorithm | Exact Formula | Source File & Symbol | Verified Status |
|---|---|---|---|
| **Eq. (1)** Target Difficulty | `max(region.min_difficulty, min(region.max_difficulty, 0.22 + 0.63 * skill))` | `algorithm/v4/adaptive_bh_brs.py` (`generate_encounter`) | Exact match |
| **Eq. (2)** Overload Chance Constraint | `(1.0 - ndtr((target + 0.25 - pred_mat) / max(tot_std_mat, 1e-4))) @ p_skill <= 0.20` | `algorithm/v4/adaptive_bh_brs.py` (`_vectorized_qd_and_overload`) | Exact match |
| **Eq. (3)** Student-$t$ ($\nu=4$) Log-Likelihood | `-0.5*(nu+1)*log1p(err^2/(nu*var)) - 0.5*log(var)` | `algorithm/v3/belief_v3.py` (`compute_skill_log_likelihood`) | Exact match ($6.66\times 10^{-16}$) |
| **Eq. (4)** Concave-Coverage Diversity | `sum(sqrt(h+c) - sqrt(h)) / max(sum(sqrt(c)), 1e-6)` | `algorithm/v4/adaptive_bh_brs.py` (`_submodular_diversity`) | Exact match |
| **Eq. (5)** Adaptive Horizon Gate | `observation_count < 4 or last_skill_shift_prob >= 0.20` | `algorithm/v4/adaptive_bh_brs.py` (`_should_activate_h2`) | Exact match |
| **Algorithm 1 (GH3)** | `_GH_NODES = (-sqrt(3), 0.0, sqrt(3))`, `_GH_WEIGHTS = (1/6, 2/3, 1/6)` | `algorithm/v4/adaptive_bh_brs.py` | Exact match ($8.88\times 10^{-16}$) |
| **Algorithm 1 (Fallback)** | `max(qd - 0.55 * r_over + ...)` when `safe_mask.any() == False` | `algorithm/v4/adaptive_bh_brs.py` (`generate_encounter`) | Exact match |
| **OOD Inflation** | Inflate `tot_std` when context z-score `> 2.2` or unseen archetypes present | `algorithm/v4/ood_calibrator.py` (`_structural_ood_penalty`) | Exact match |
| **EM-IRT M/E Steps** | 5-fold `GroupKFold` RF + discrete Student-$t$ posterior mean + rank anchor `[0.16, 0.90]` | `models/difficulty_model_v3/train_difficulty_v3.py` | Exact match |
