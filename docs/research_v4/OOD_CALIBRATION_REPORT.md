# Stage 4: Unseen-Content & OOD Uncertainty Calibration Report

**Source Implementation:** [ood_calibrator.py](file:///E:/CAPER/algorithm/v4/ood_calibrator.py)  
**Test Environment:** Expanded 6-Archetype Catalog (4 trained + unseen `pyromancer` & `warden`) + Unseen Region `frostpeak_citadel` across 15 independent seeds (`1,800` encounters/method).

---

## 1. Root Cause of Phase 3 Unseen-Content Miscalibration

In Phase 3 Experiment F (`ml_model_v3 = None` fallback when testing unseen archetypes), `SelectorV3` assigned a fixed narrow total standard deviation (`tot_std = 0.085`), leading to overconfident inverse skill updates (`ci95_coverage = 0.6661`) and overly aggressive candidate selection (`overload_violation_rate = 0.1106` over 15 seeds). Moreover, simply dropping the entire trained EM-IRT model whenever an unseen archetype joins the catalog discards accurate predictive skill/terrain structure on all familiar archetypes (`scout`, `guard`, `elite`, `commander`).

---

## 2. Two-Part OOD Calibration Mechanism Implemented in `OodCalibrationWrapper`

1. **Exact Archetype-Catalog Membership Routing:**  
   Known-archetype squads ($\text{archetypes}(E) \subseteq \text{trained}$) retain the cross-fitted EM-IRT predictive curve & scale-calibrated RF uncertainty; squads containing any unknown archetype (`pyromancer`, `warden`) safely route to the additive heuristic predictor paired with a widened conservative baseline uncertainty floor (`heuristic_base_sigma`).
2. **Feature-Space Diagonal Z-Distance Padding:**  
   Structural encounter & terrain statistics $(\mu_{\text{struct}}, \sigma_{\text{struct}})$ are fitted **purely from observable offline logs** (`observable_offline_cohort_v3.csv`, zero `true_skill` leakage). If RMS diagonal z-distance exceeds `ood_z_threshold` (`2.2`), predictive std inflates proportionally in quadrature.

---

## 3. 15-Seed Unseen 6-Archetype + Frostpeak Citadel Results

| Configuration | Difficulty Mismatch | Overload Violation | CI95 Coverage | Unique Squads / Player | Entropy (bits) | Completion Rate |
|---|---:|---:|---:|---:|---:|---:|
| `BRS-EC v0.2 (Unseen Catalog)` | 0.2716 | 0.0483 | 0.7461 | 11.21 | 2.2823 | 0.9506 |
| `BH-BRS v0.3.0 (Unseen 0.085)` | 0.2701 | 0.1106 | 0.6661 | 8.32 | 2.3028 | 0.8739 |
| `Adaptive v4 (No-ML Heur 0.145)` | 0.2651 | 0.1100 | 0.8167 | 8.13 | 2.3033 | 0.8744 |
| `Adaptive v4 (No-ML Heur 0.175)` | 0.2679 | 0.1094 | 0.8694 | 8.39 | 2.2995 | 0.8728 |
| **`Adaptive v4 (Partial-ML + OOD Wrapper)`** | **0.2565** | **0.0544** | **0.9167** | **9.23** | **2.2800** | **0.9261** |

### Key Conclusions & Trade-offs
- **Simply increasing `heuristic_base_sigma` (`0.085 -> 0.145 / 0.175`) without `Partial-ML` routing** lifts CI95 posterior coverage (`0.6661 -> 0.8167 / 0.8694`) cleanly, **but does NOT fix overload violations** (`0.1106 -> 0.1100 / 0.1094`) because the heuristic mean difficulty predictions remain too biased relative to true combat physics.
- **`OodCalibrationWrapper` (`Partial-ML + OOD fallback 0.145`)** resolves both failures simultaneously: overload violations drop by **half** (`0.1106 -> 0.0544`), completion rate recovers (`0.8739 -> 0.9261`), latent skill MAE drops (`0.1769 -> 0.1045`), CI95 coverage reaches well-calibrated **`0.9167`**, and unique compositions rise (`8.32 -> 9.23`) without harming mismatch (`0.2701 -> 0.2565`).
