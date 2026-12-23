# 04 — Statistical Consistency Audit

All numbers verified directly against `experiments/results_v5/*.json` and `research/phase6/statistics/phase5_independent_reanalysis.json` via `research/phase6_1/audit_consistency.py` and `audit_details.py`.

## Discrepancies Resolved
1. **Holm `p = 0.0136` vs. `p = 7.51 × 10⁻³`:**
   - **Root cause:** Two valid Holm-Bonferroni correction families!
     - `independent_50seed_benchmark.json`: 14 comparators × 9 metrics = **126 tests** → `holm_p = 0.013608`.
     - `phase5_independent_reanalysis.json`: 14 comparators × 4 primary metrics = **56 tests** → `holm_p_exact = 0.007508` (`7.51 × 10⁻³`).
   - **Resolution:** Abstract and Section VII-A now consistently report the **56-test primary family (`Holm p = 7.51 × 10⁻³`)**, and Section VII-A explicitly discloses the broader **126-test archival family (`p = 0.0136`)**.
2. **15 algorithms vs. 13 Table I rows:** Added the two omitted methods (`Continuous DDA (Oracle*)` and `Adaptive v0.4 (No Anchor)`) directly to Table I.
3. **11 stress tests vs. 9 Table III rows:** Added the two omitted scenarios (`high_noise_018` and `session_T45_long`) directly to Table III.
4. **Statistical equivalence wording:** Replaced "statistically identical", "tracking parity", and "matches Always-H=2 accuracy" with "no statistically significant difference was detected" (`p = 0.695` steady-state, `p = 0.752` vs Always-`H=2`).
5. **Latency wording:** Distinguished **mean** (`4.28 ms`), **median** (`2.78 ms`), **p95** (`11.97 ms`), and **p99** (`13.31 ms`) algorithm-only latency from **end-to-end HTTP API** (`23.68 ms` combined); removed hard `<5 ms` deadline implication.
6. **Activation rates:** Both `13.8%` (50-seed benchmark) and `14.2%` (12-session controlled latency suite) are verified and explicitly tied to their respective experiments.
