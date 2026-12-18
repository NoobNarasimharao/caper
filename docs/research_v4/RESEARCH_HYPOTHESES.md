# Formal Human-Study Research Hypotheses (Pre-Registration Draft)

**Unit of Analysis:** Individual Participant (`participant_id`, never encounter count inflation).  
**Adjustment Rule:** Holm–Bonferroni family-wise correction across the planned primary confirmatory contrasts (`alpha = 0.05` two-sided unless explicitly paired).

---

## Primary & Secondary Confirmatory vs. Exploratory Hypotheses

- **H1 (Early-Session Challenge Suitability — Confirmatory vs. Cond A; Primary Target vs. Cond B):**  
  `Condition_C` (`Adaptive BH-BRS`) improves early-session perceived challenge fit (smaller absolute deviation from `4 = Just right` on encounters `1–3` and FSS Demands–Skill Balance items `14–15` deviation from `5`) relative to `Condition_A` (`Continuous DDA`) and matched control `Condition_B` (`BRS-EC-Cal H=1`).
- **H2 (Early Overload Reduction — Confirmatory Telemetry Hypothesis):**  
  `Condition_C` reduces early-block combat overload frequency (unplanned defeat or observed gameplay strain exceeding target $+ 0.25$ during encounters `1–3`) relative to `Condition_A` and `Condition_B`.
- **H3 (Encounter Variety Without Suitability Loss — Secondary Confirmatory):**  
  `Condition_C` preserves or improves unique encounter composition variety and perceived variety (`exp_variety`) without degrading FSS Flow composite (`items 1–10`) or post-block perceived fairness (`exp_fairness`) relative to `Condition_A` and `Condition_B`.
- **H4 (Interactive Computational Overhead — Technical Acceptance Hypothesis):**  
  Total end-to-end encounter generation delay (`algorithm_inference_ms + backend_processing_ms + client_rtt_ms`) under `Condition_C` remains well below perceptible gameplay stall thresholds ($\le 100\text{ ms}$ p95 over local/LAN deployment) while activating `H=2` selectively (`<20%` of encounters in 6-step blocks? Wait: first 4 of 6 encounters = `66.7%` max during initial 6-encounter block; in longer 30-step sessions `13.9%`).
- **H5 (Subjective–Objective Strain Convergence — Psychometric Validation):**  
  Observed gameplay strain (`extract_observed_difficulty`, derived from health loss, resource expenditure, combat duration, and failure) correlates positively (within-participant median Spearman $\rho > 0$) with participant self-reported perceived challenge ratings.

---

## Scientific Integrity Caveat

- Unobservable human true latent skill ($\theta^*_{\text{human}}$) is **never** available; therefore, CAPER will never claim "human latent skill MAE" or assert that posterior concentration proves objective truth.
- Confirmatory tests on `H1–H3` vs matched control `Condition_B` are clearly flagged with the honest power constraint from [POWER_ANALYSIS.md](file:///E:/CAPER/docs/research_v4/POWER_ANALYSIS.md) ($N=36$ detects $d_z \ge 0.574$; smaller subjective differences require $N \ge 60$ or cautious interval reporting).
