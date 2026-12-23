# CAPER Phase 6 — Manuscript Revision Log

Changes made in `research/phase6/manuscript/` relative to the preserved Phase 5 baseline (`paper/`, tag `v0.5.0`, commit `5eedef7`). Phase 5 manuscript files were **not** modified.

## Source & Build Artifacts
- `research/phase6/manuscript/CAPER_Phase6_ToG_Anonymous.tex` → `CAPER_Phase6_ToG_Anonymous.pdf` (`7` pages, `560,259` bytes, `0` errors, `0` undefined refs, `0` overfull hboxes, `0` `hyperref` Unicode warnings; `pdftotext` author/affiliation leak check: **False**).
- `research/phase6/manuscript/CAPER_Phase6_ToG_Full.tex` → `CAPER_Phase6_ToG_Full.pdf` (`7` pages, `560,260` bytes, `0` errors, `0` undefined refs, `0` overfull hboxes, `0` `hyperref` Unicode warnings; `M. Komal Narasimha Rao` and `VFSTR` verified present).
- Single shared body: `research/phase6/manuscript/manuscript_body_v6.tex`.
- Author configuration: `research/phase6/manuscript/author_config.tex` (single-author provisional config; no unconfirmed co-author, funding, or acknowledgments).
- Bibliography: `research/phase6/manuscript/references.bib` (`27` entries, `27` cited, `0` unused, `0` missing; `25/27` have DOI/arXiv).

## Revisions Applied (Mapped to Phase 6 Issues & Meta-Review)

| Area | Issue IDs | Change Applied in Phase 6 Manuscript |
|---|---|---|
| Exact $p$-values | `P6-06` | Replaced rounded `0.0` reporting with exact unrounded Wilcoxon two-sided $p$-values (`3.73e-09` for cold-start vs `H=1`, `1.78e-15` minimum attainable for $N=50$ paired seeds). |
| `always_h2` activation metric | `P6-09` | Updated `table1_benchmark50.tex` to report `0.9999†` with explanatory footnote (1 of 12,000 steps had a single feasible candidate after chance filtering). |
| Preregistered 30-seed falsification | `P6-05` | Integrated Stage E results on fresh disjoint seeds `3000..3029` confirming H1 (cold-start), H2 (H2-rate equivalence), and H3 (both failure regimes: `abrupt_bidirectional_jumps` and `unseen_6arch_frostpeak`). |
| Heuristic DDA overload framing | `P6-05`, `P6-07` | Disclosed prominently that Heuristic Continuous DDA achieved lower empirical overload in `10/12` stress scenarios (`0.0240` vs `0.0336` nominal; `0.0010` vs `0.0292` at `T=4`), narrowing Adaptive BH-BRS's defensible claim to cold-start mismatch vs `H=1`, variety, and extreme novice tracking. |
| Delayed telemetry disclosure | `P6-12` | Disclosed transparently that the `delay_steps=1` falsification scenario ran identically to synchronous execution due to script ordering and is therefore inconclusive rather than evidence of robustness. |
| Hyperparameter sensitivity | Stage G | Added `fig6_sensitivity.pdf` and sensitivity discussion summarizing the `skill_hazard` Pareto frontier across nominal vs. jump regimes, monotonic `alpha_overload` behavior, and flat/stable `lookahead_gamma`, `shift_prob_threshold`, and `cold_steps_limit`. |
| Reproducibility lock file | `P6-02` | Referenced `requirements-phase6-lock.txt` (`214` locked packages matching Python `3.14.7`, `numpy==2.5.1`, `pandas==3.0.5`, `scipy==1.18.1`, `psutil==7.2.2`) rather than the stale legacy `requirements.txt`. |
| `hyperref` bookmark cleanup | `P6-11` | Replaced raw math/macros inside section headings with `\texorpdfstring`, eliminating all 6 benign Unicode bookmark warnings. |
| Float placement & balance | Layout | Verified all 6 figures and all 4 tables appear **before** `References` in both PDFs; columns on Page 7 are balanced (Anonymous: `[1]..[15]` left, `[16]..[27]` right; Full: `[1]..[16]` left, `[17]..[27]` + bio right). |
| Compliance placeholders | `P6-01`, `P6-10` | Preserved explicit simulation-only framing (zero human data), Anonymous 4OpenScience placeholder, unconfirmed funding/IEEE membership status, and IEEE PSPB generative-AI disclosure placeholder pending author confirmation. |

## Items Intentionally NOT Changed
- No experimental results, seeds, or historical algorithm code (`algorithm/`, `experiments/results_v5/`, `docs/research_v5/`, `paper/`) were altered to improve outcomes.
- No co-author (Dr. P. M. Benson Mansingh), funding grant, ethics approval, or human-study data was added.
- No manuscript submission was performed.
