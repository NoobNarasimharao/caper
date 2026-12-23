# 06 — Statistical Reporting Refinement

- **Abstract:** Reports essential findings only (`0.2395 -> 0.2263`, `~5.5%` relative cold-start reduction, `g = -1.40`, `13.8%` activation, `4.28 ms` vs `7.40 ms`, non-significant full-session difference vs Always-`H=2`), **199 words total**.
- **Main Results (RQ1–RQ5):** Applies a clean reporting hierarchy: mean values, paired $\Delta$, 95% bootstrap CI, primary 56-test Holm-adjusted $p$-value, Hedges' $g$, and concise interpretation. Avoids narrating individual table cells.
- **Supplement D (`Table S3`):** Preserves complete exact unrounded Wilcoxon $p$-values (`min = 1.78e-15`), **both** the 56-test primary family and the 126-test archival family, win counts, bootstrap configuration (5{,}000 resamples), and the full 30-seed pre-specified falsification breakdown (including the inconclusive `delay_steps=1` test).
- **Non-significance wording:** Every "statistically identical" / "parity" phrase replaced with "no statistically significant difference was detected."
