# 03 — Figure, Table & Algorithm Placement Report

All figures were regenerated from authoritative JSON outputs using `research/phase6_1/generate_p61_figures_and_tables.py` with the colorblind-safe Okabe-Ito palette, grayscale hatching/markers, and non-overlapping legends.

| Artifact | Phase 6 Baseline | Phase 6.1 Revised | Key Visual/Content Improvement |
|---|---|---|---|
| **Algorithm 1** | Page 3 (inside Sec. V) | **Page 3 (immediately after Eq. 8, before Sec. V)** | Clear `Require`/`Ensure`, exact step parity, zero split |
| **Table I** | Page 4 (13/15 rows, no bold values) | **Page 4 (ALL 15 algorithms, bold best non-oracle)** | Ties shared (`0.2004`, `0.2263`), footnotes wrapped, `0` overfull |
| **Fig. 1** (`fig1_benchmark50`) | Page 4 (legends covered bars) | **Page 5 top (`figure*`)** | External legends above plots, hatched bars for grayscale |
| **Table II** | Page 4 (`5.47pt` overfull) | **Page 4 right** | `0` overfull, explicit `p<0.001` & sign-convention footnote |
| **Fig. 2** (`fig2_ablations`) | Page 5 (tiny 1-col) | **Page 5 bottom (`figure*`)** | Double-column readability, clear zero-effect lines, no label overlap |
| **Table III** | Page 6 (9/11 scenarios) | **Page 6 top (ALL 11 scenarios)** | Includes `High Noise (0.18)` & `Long Session (T=45)`, honest bolding |
| **Fig. 3** (`fig3_generalization`) | Page 6 | **Page 6 middle (`figure*`)** | Concise labels, asterisks on failure modes, top legend |
| **Fig. 4** (`fig4_sensitivity`) | Page 6 (legend touched `0.26`) | **Page 7 top (`figure*`, `0.70\textwidth`)** | Expanded `ylim(0.185, 0.305)` clears legend cleanly |
| **Fig. 5** (`fig5_em_calibration`) | Page 6 | **Page 7 middle (`figure*`, `0.70\textwidth`)** | Crisp convergence + reliability curves |
| **Table IV** | Page 6 | **Page 7 bottom-left** | Clear `ms` units, separates algorithm-only from HTTP API |
| **Fig. 6** (`fig6_latency_scaling`) | Page 7 (detached above Refs) | **Page 8 top (`figure*`, `0.62\textwidth`)** | Clear `Algorithm-Only Latency (ms)` label, precedes Conclusion end |

All 6 figures, all 4 tables, and Algorithm 1 appear strictly **before** `References` in both PDFs.
