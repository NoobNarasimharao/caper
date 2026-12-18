# Publication Readiness Assessment (Venue-by-Venue Audit)

> **Core Assessment Rule:** Passing technical validation or simulation benchmarks alone does **not** establish top-tier acceptance readiness. Human playtest execution after IRB approval and realistic sample sizing remain mandatory before Draft 3 submission.

---

## 1. Honest Strengths & Weaknesses of CAPER Entering Draft 3

- **Verified Strengths:**
  - Non-oracle `EM-IRT` forward-inverse calibration (`MAE = 0.0467`, `R^2 = 0.9306`), isolating causal `H=2` closed-loop Value-of-Information gains cleanly against matched control `BRS-EC-Cal H=1` across `30` seeds (`Step 3 MAE: 0.1048 -> 0.0417`; cold-start mismatch `0.2352 -> 0.2221`, Holm $p < 10^{-6}$).
  - Frozen `Adaptive BH-BRS (cold<4|shift)` retains `100%` of early cold-start gains while cutting `H=2` rollouts by `~86%` (`mean 3.624 ms`, `p95 8.414 ms` microbench).
  - Complete decoupled-simulator sweeps (`shifted_linear`, `sigmoid`), 15-seed unseen-archetype OOD calibration wrapper (`overload 0.1106 -> 0.0544`, `CI95 cov 0.6661 -> 0.9167`), blinded within-subjects Unity+FastAPI study infrastructure, and zero fabricated human claims.
- **Remaining Scientific & Experimental Gaps:**
  1. **Real human evaluation not yet executed:** Study platform is verified technically; IRB review, pilot (`N=6–12`), and formal human collection (`N >= 36–60`) remain pending.
  2. **Modest steady-state overall mismatch gain vs H=1 (`0.2030 -> 0.2010`):** Paper positioning must anchor squarely on **cold-start identifiability & early-session overload safety under non-stationarity**, rather than overclaiming steady-state overall mismatch.
  3. **Unity interactive Play-mode verification blocked in headless environment:** Roslyn C# compile check passed (`ExitCode 0`), while `Unity.exe -batchmode` exited with code `198` (no active Unity Editor license in shell environment).
  4. **Statistical power constraint for subtle `H=2` vs `H=1` subjective ratings:** `N = 36` achieves 80% Holm-adjusted power only for $d_z \ge 0.574$; `H=2` vs `H=1` subjective effect sizes could be smaller ($d_z \approx 0.25\text{–}0.40$).

---

## 2. Verified Target-Venue Comparison

| Venue | Format & Policy Requirements Verified | Best Positioning & Honest Readiness |
|---|---|---|
| **IEEE Conference on Games (CoG)** | 8-page IEEE two-column, **double-anonymous** review; empirical game AI & player experience focus | **Strongest Near-Term Conference Target** once Pilot + `N=36` human playtest data is collected; well-suited for hybrid algorithmic + controlled 3D prototype study. |
| **AAAI AIIDE** | AAAI conference format, strict **double-anonymous** + artifact/reproducibility emphasis | **Strong Co-Target** for the formal `EM-IRT` + `K-BOCPD` + `Adaptive Blackwell VoI` lookahead + `OodCalibrationWrapper` cold-start formulation paired with human validation. |
| **ACM FDG** | `acmart` single-column review $\to$ `sigconf`, **double-anonymous**, mandatory IRB & human-subjects ethics disclosure | Strong match emphasizing procedural encounter generation systems, playtest tooling, and FSS/IMI user evaluation. |
| **ACM CHI PLAY** | `acmart` single-column review $\to$ `sigconf`, **double-anonymous**, strict CHI/SIGCHI human-centered empirical standards & ethics disclosures | Requires **full powered human study** (`N >= 36–60`), validated FSS fluency/absorption + IMI outcomes, and qualitative thematic rigor; do not submit with simulation-only data. |
| **IEEE Transactions on Games (ToG)** | Journal length, **double-anonymous**, $<200$-word unstructured abstract, mandatory IRB/informed consent/competing-interest declarations | **Best Target After Formal Study Completion**: combine full 30-seed simulation regression + OOD calibration + full `N >= 36–48` human study cleanly into one archival journal manuscript. |

---

## 3. Recommended Pre-Submission Milestones
1. Complete licensed interactive Unity Play-mode verification & scene attachment (`StudySceneSetup.AttachStudyWorkflow`).
2. Obtain supervisor & IRB approval, run Pilot (`N=6–12`), inspect probe/timing feedback, and freeze study config.
3. Run formal blinded human study (`N >= 36` minimum, targeting `N = 48–60` if feasible), execute `analyze_human_study.py --study-tier formal`, then author **Draft 3** strictly reporting observed outcomes (including any non-significant `C vs B` subjective contrasts).
