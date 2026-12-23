# 01 — CAPER Phase 6.1 Manuscript Layout Audit

Baseline preserved untouched at `research/phase6/manuscript/CAPER_Phase6_ToG_{Anonymous,Full}.pdf` (7 pages each).

## Defects Identified in Phase 6 Baseline
1. **Page 1 density & misplaced artifact note:** A `Reproducibility Artifact:` line containing `CAPER-TOG-ANONYMOUS-PLACEHOLDER` interrupted the transition from Section I contributions to Section II Related Work.
2. **Page 2 equation-number wrapping:** Equations (1), (2), and (3) dropped their equation numbers onto separate lines below the expressions due to column-width overflow.
3. **Page 3 Algorithm 1 displacement:** Algorithm 1 floated into Section V instead of residing in Section IV-C where the adaptive loop is introduced.
4. **Page 4 Table I gaps & missing bold:** Table I showed 13 rows while text stated 15 evaluated algorithms, and the caption claimed bold best non-oracle values while only the method name was bolded.
5. **Page 4–5 figure legibility:** Fig. 1(a)/1(b) legends overlapped bars; Fig. 2 (ablations) was squeezed into one column with microscopic text.
6. **Page 6 Table III gap & crowded floats:** Table III showed 9 scenarios instead of all 11; Fig. 4 & Fig. 5 were small single-column floats; Conclusion started at the bottom of Page 6 and split awkwardly across Page 7.
7. **Page 7 detached Fig. 6 & biography gap:** Fig. 6 sat alone above References on Page 7; in the Full PDF, IEEEtran's default `\@IEEEBIOskipN` left a large empty vertical gap between Reference `[27]` and the author biography.
8. **Statistical & framing issues:** Abstract reported Holm `p=0.0136` while Section VII-A reported `p=7.51e-3`; equivalence wording ("statistically identical", "tracking parity") exceeded non-significance evidence; `<5 ms` wording obscured `11.97 ms` p95 tail latency; internal jargon ("Phase 5", "Phase 6", "saved v3") appeared in prose.

## Summary of Phase 6.1 Resolution
All 8 defects were resolved in `research/phase6_1/manuscript/` (`CAPER_Phase6_1_ToG_Anonymous.pdf` and `CAPER_Phase6_1_ToG_Full.pdf`), yielding **8 balanced pages**, **0 errors**, **0 undefined references**, **0 Overfull hboxes**, and **0 Unicode warnings**.
