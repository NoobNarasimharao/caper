# Online Supplementary Material (IEEE Transactions on Games)

This supplementary file accompanies **CAPER: Adaptive Bayesian Value-of-Information Planning for Cold-Start Player Modelling and Procedural Encounter Generation** and is excluded from the 10-page ToG Regular Paper limit.

## 1. Anonymized Reproducibility Checklist
- **Repository Placeholder (Double-Anonymous Review):** `https://anonymous.4open.science/r/CAPER-TOG-ANONYMOUS-PLACEHOLDER`
- **Single-Command Reproduction:** `python experiments/v5/reproduce_all_v5.py --workers 6`
- **Disjoint Seed Ranges:**
  - Offline EM-IRT cohort: `123` (calibration multi-seed checks: `123, 223, 323, 423, 523`, large cohort: `901`, skewed/noise shifts: `950..1001, 990`)
  - Independent evaluation benchmark: `2000..2049` ($N=50$ paired seeds, $12{,}000$ encounters/method)
  - Ablation suite: `2000..2049` ($N=50$ paired seeds across 10 single-factor variants)
  - Out-of-distribution generalization suite: `2100..2119` ($N=20$ paired seeds across 11 stress scenarios)
  - Power & crossover block-length simulations: `2200..2219` ($T \in \{6, 12, 24\}$)

## 2. Extended Reports Index (`docs/research_v5/`)
- `MATHEMATICAL_VERIFICATION.md` & `QUADRATURE_VALIDATION.md`
- `EM_IRT_IDENTIFIABILITY_REPORT.md` & `CALIBRATION_ANALYSIS.md`
- `DATA_LEAKAGE_AUDIT.md` & `SCIENTIFIC_CLAIM_TRACEABILITY.md`
- `INDEPENDENT_BENCHMARK_RESULTS.md`, `ABLATION_STUDY_RESULTS.md`, `SIMULATOR_GENERALIZATION_REPORT.md`, `STATISTICAL_ANALYSIS_REPORT.md`
- `COMPUTATIONAL_SCALABILITY_REPORT.md`, `UNITY_VALIDATION_REPORT.md`, `HUMAN_STUDY_PROTOCOL.md`, `POWER_ANALYSIS_REPORT.md`
- `LITERATURE_REVIEW.md`, `NOVELTY_ASSESSMENT.md`, `THREATS_TO_VALIDITY.md`, `REPRODUCIBILITY_GUIDE.md`

## 3. Planned Future Human Crossover Protocol Summary
- Three within-subjects conditions (`Continuous DDA`, `BRS-EC-Cal H=1`, `Adaptive BH-BRS v0.4`) counterbalanced across all 6 Latin-square orders.
- Target sample size: $N=36$ minimum interim ($d_z = 0.56$ at 80% Holm-adjusted power), $N=48$ confirmatory ($>83\%$ power at $d_z = 0.50$).
- Collection gate remains strictly disabled until institutional ethics approval and licensed Unity Editor playtesting complete.
