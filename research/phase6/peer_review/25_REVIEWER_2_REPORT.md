# Simulated Peer Review — Reviewer 2 (Experimental Methodology, Statistics & Reproducibility)

*Internal simulated review — NOT an external IEEE peer review.*

- **Recommendation:** **Minor Revision** (Confidence: High)
- **Summary:** Exceptional transparency and statistical discipline for a simulation-based game AI paper: disjoint held-out seeds (`2000..2049`, and `3000..3029` preregistered), seed-level paired Wilcoxon tests with Holm-Bonferroni correction, bootstrap CIs, Hedges' $g$, exact Phase 5 bit-reproducibility (`1.11e-16`), and honest reporting of failure modes.
- **Strengths:**
  1. Proper elimination of pseudoreplication (seed as experimental unit).
  2. Clean segregation of historical oracle-trained baselines (`CC-MOR`, `BRS-EC`) from non-oracle competitors.
  3. Complete disclosure of Phase 4 test-seed leakage and `"fixed_h1"` fallback fix.
- **Weaknesses & Major Concerns:**
  1. **Outdated `requirements.txt` (`P6-02`):** Legacy version pins conflict with actual Python `3.14.7` / `numpy 2.5.1` / `pandas 3.0.5` runtime and omit `psutil`.
  2. **Stale SDs in `docs/research_v5/INDEPENDENT_BENCHMARK_RESULTS.md` (`P6-03`):** Must match JSON (`±0.0120`, not `±0.0080`).
  3. **Small Overall Effect vs. `H=1` (`-0.00157`):** Clearly stated, though paper title/abstract must ensure readers immediately understand the gain is cold-start specific (`-0.01327` at $t<4$).
  4. **Exact $p$-values & `always_h2` `h2_rate=0.9999`:** Replace rounded `0.0` with `< 1e-6` or exact scientific notation (`1.78e-15`).
  5. **True `delay_steps=2` telemetry test:** Fix `delayed_telemetry_1step` script defect (`P6-12`) in future work.
- **Required Revisions:** Ship exact lock file (`requirements-phase6-lock.txt`), fix prose SD discrepancies in Phase 6 summary, report exact scientific-notation $p$-values, and update Anonymous 4OpenScience placeholder before submission.
