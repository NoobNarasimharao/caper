# 08 — Before / After Visual Comparison

Both baseline Phase 6 (`7` pages) and revised Phase 6.1 (`8` pages) manuscripts were rendered at 150 DPI via `pdftoppm` and inspected page by page.

| Aspect | Phase 6 Baseline (`7` pages) | Phase 6.1 Revised (`8` pages) |
|---|---|---|
| **Page 1** | Dense; placeholder URL interrupted Intro → Related Work | Clean IEEE-native title/abstract/intro; artifact note moved to dedicated `Artifact Availability` section |
| **Page 2** | Eq. (1)–(3) numbers wrapped onto extra lines | All Eq. (1)–(7) cleanly aligned; zero wrapped equation numbers |
| **Page 3** | Algorithm 1 drifted into Sec. V | Algorithm 1 sits cleanly right after Eq. (8), before Sec. V |
| **Page 4** | Table I missing 2 methods & bold numeric winners; Fig. 1 legends overlapped bars | Table I shows all 15 methods with bold best non-oracle values (`0` overfull); Table II `0` overfull |
| **Page 5** | Fig. 2 tiny single-column | Fig. 1 (external legends, hatched bars) + Fig. 2 (full-width `figure*`, crisp readable labels) |
| **Page 6** | Table III missing 2 scenarios; Figs. 4 & 5 crammed; Conclusion split across 6–7 | Table III shows all 11 scenarios; Fig. 3 clear with failure asterisks |
| **Page 7** | Fig. 6 detached above References; giant empty gap above Full author bio | Fig. 4 (`ylim` clears legend) + Fig. 5 + Table IV + Discussion + Conclusion start cleanly |
| **Page 8** | N/A | Fig. 6 + Conclusion end + Artifact Availability + **all 27 References balanced** (+ flush `IEEEbiographynophoto` in Full!) |
