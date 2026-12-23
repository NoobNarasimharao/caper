# CAPER Phase 6 — Final Research & Submission Readiness Verdict

**Date:** 2026-12-23  
**Branch:** `research/phase6-submission-readiness` (baseline tag `v0.5.0`, commit `5eedef7`)  
**Target Venue:** *IEEE Transactions on Games* (ToG), Traditional Subscription Route (`$0` mandatory APC, `<= 10` pages, double-anonymous)

---

## 1. Final Classification

> **D. Additional empirical or human validation required.**

This classification is **evidence-driven** and strictly reflects the gap between what has been **rigorously verified in simulation** and what is **absent for external validity** at *IEEE Transactions on Games*:
- The repository passes independent mathematical verification, exact numerical reproducibility (`405/405` metrics to `1.11e-16`), preregistered falsification on fresh disjoint seeds (`3000..3029`), automated tests (`48/48` passed), and clean dual IEEE ToG PDF compilation (`7` pages, zero errors/warnings).
- However, **zero real human-player data exist** (`caper.db`: `participants=0`, `consent_records=0`, `study_sessions=0`), Unity interactive Play-mode remains blocked by an unactivated license (`ExitCode: 198`), and two known failure regimes (`abrupt_bidirectional_jumps`, `unseen_6arch_frostpeak`) plus Heuristic DDA's lower overload in `10/12` stress regimes materially bound the practical claim.
- Do **not** treat this verdict as an acceptance probability or as an external IEEE editorial decision.

---

## 2. Mandatory Submission Readiness Gates (G1–G12)

| Gate | Criterion | Status | Evidence & Unresolved Issues |
|---|---|---|---|
| **G1** | Mathematical correctness | **PASS** | `05_MATHEMATICAL_CORRECTNESS_AUDIT.md`, `06_EQUATION_IMPLEMENTATION_MAPPING.md`, `math_boundary_verification.json`. GH-3 moments max err `8.88e-16`, Student-t spread `6.66e-16`, `ndtr` vs `erfc` `1.11e-16`, extreme posteriors normalized to `1.0`. EM-IRT polarity/skew caveats (`P6-08`) disclosed. |
| **G2** | Implementation correctness | **CONDITIONAL PASS** | `48/48` pytest tests pass (`tests/test_phase6_invariants.py` added). Minor script ordering defect in `delayed_telemetry_1step` (`P6-12`) disclosed transparently; `always_h2` `h2_rate=0.9999` explained (`P6-09`). |
| **G3** | Independent reproducibility | **PASS** | `07_REPRODUCIBILITY_REPORT.md`, `phase5_repro_check.json`: `405/405` Phase 5 metrics reproduced (`max_abs_diff = 1.11e-16`). Environment locked in `requirements-phase6-lock.txt` (`214` packages) resolving legacy `requirements.txt` drift (`P6-02`). |
| **G4** | Statistical validity | **PASS** | `09_STATISTICAL_VALIDITY_AUDIT.md`, `phase5_independent_reanalysis.json`: paired seed-level analysis (`N=50` Phase 5, `N=30` Phase 6), exact unrounded Wilcoxon $p$-values (`min = 1.776e-15`), `5,000` bootstrap CIs, Holm-Bonferroni (`56` tests). Stale prose SDs (`P6-03`) corrected in Phase 6. |
| **G5** | Baseline fairness | **PASS** | `13_BASELINE_FAIRNESS_AUDIT.md`: equal candidate pools, observation access, belief anchors, and paired seeds across methods; Heuristic DDA, EM-IRT DDA, H=1, Always-H=2, and Warm FBCA all reported transparently—including where baselines win. |
| **G6** | Robustness & falsification | **CONDITIONAL PASS** | `12_FALSIFICATION_REPORT.md`, `16_HYPERPARAMETER_SENSITIVITY_REPORT.md`: preregistered protocol committed **before** running seeds `3000..3029`. Replicated H1/H2/H3 cleanly. `abrupt_bidirectional_jumps` and `unseen_6arch_frostpeak` remain genuine failure modes (`P6-05`); `delayed_telemetry_1step` inconclusive (`P6-12`). |
| **G7** | Literature & novelty verification | **CONDITIONAL PASS** | `17_LITERATURE_REVIEW.md`, `18_CITATION_VERIFICATION.csv`, `19_NOVELTY_COMPARISON_MATRIX.md`: `27/27` bib entries cited, `25/27` with DOI/arXiv, `0` unused/missing. External paywalled full-text verification unavailable for some articles; novelty framed conservatively as integration/empirical methodology. |
| **G8** | External validity & human evaluation | **FAIL** | **Critical blocker `P6-01`:** `caper.db` has `participants=0`. Unity Play-mode blocked by license (`P6-04`). Full human study protocol (`20_HUMAN_STUDY_PROTOCOL.md`) and ethics checklist (`21_ETHICS_AND_PRIVACY_CHECKLIST.md`) prepared, but **no human validation has been run**. |
| **G9** | Manuscript accuracy | **PASS** | Both Phase 6 PDFs compiled (`7` pages, `0` errors, `0` undefined refs, `0` overfull hboxes, `0` `hyperref` warnings). All 6 figures and 4 tables precede `References`; Anonymous PDF leak check `False`; exact `p`-values and negative findings integrated. |
| **G10** | IEEE submission compliance | **CONDITIONAL PASS** | Format, page limit (`7 <= 10`), double-anonymous split, and traditional `$0` APC route align with ToG requirements. **Author-owned placeholders remain (`P6-10`):** Anonymous 4OpenScience URL, IEEE membership confirmation, funding/CoI confirmation, and IEEE PSPB generative-AI disclosure. |
| **G11** | Research ethics & integrity | **PASS** | Zero fabricated data, participants, citations, or approvals. Negative findings and script defect (`P6-12`) disclosed openly. Human data collection remains disabled pending institutional ethics approval. |
| **G12** | Artifact completeness | **PASS** | All `35` numbered reports/deliverables (plus `08_ENVIRONMENT_MANIFEST.json`, `18_CITATION_VERIFICATION.csv`, `33_RESEARCH_CLAIM_VERDICTS.csv`), dual compiled PDFs, figures, tables, lock file, and `RELEASE_MANIFEST.json` created under `research/phase6/`. |

*Gate Summary:* **7 PASS · 4 CONDITIONAL PASS · 1 FAIL (`G8`) · 0 BLOCKED.**  
Per Section 19 rules, the critical failure on **G8** cannot be overridden by passing the other gates.

---

## 3. Evidence Summary & Decision Criteria

### Strongest Verified Scientific Contribution
- **Cold-start lookahead efficiency under matched controls:** On both the 50-seed Phase 5 benchmark (`diff = -0.01327`, `p_exact = 5.862e-14`, `g = -1.405`, `48/50` wins) and the preregistered 30-seed Phase 6 falsification set (`diff = -0.01155`, `p = 3.725e-09`, `g = -1.6305`, `29/30` wins), Adaptive BH-BRS substantially reduces cold-start (`t < 4`) mismatch relative to matched `H=1` while matching `Always H=2` (`diff = +5.39e-06`, `p = 0.9193`) at **`~14%`** H=2 activation rate.

### Most Serious Unresolved Weakness
- **No real human-player validation (`P6-01`)** combined with **sim-to-real uncertainty** and **consistent failure modes (`P6-05`)**: under `abrupt_bidirectional_jumps`, `Continuous DDA (EM-IRT)` outperforms Adaptive BH-BRS (`diff = +0.00747`, `p = 3.904e-05`, `6/30` wins); under `unseen_6arch_frostpeak`, EM-IRT DDA wins on both mismatch (`p = 0.0087`) and overload (`p = 0.0036`); and **Heuristic Continuous DDA** yields lower empirical overload in **`10/12`** stress scenarios.

### Claims Removed or Weakened
- Weakened full-session superiority claim over matched `H=1` (actual gain is only `-0.00157`, Cliff's `delta = -0.064`; steady-state is null at `+0.00023`, `p = 0.6947`).
- Removed any implication of universal overload dominance over Heuristic DDA.
- Removed any implication of robustness to 1-step delayed telemetry (`P6-12` disclosed as inconclusive).
- Removed any implication of human validation or completed Unity interactive testing.
- Removed rounded `p = 0.0` reporting in favor of exact scientific notation.

### Should the Algorithm Remain Unchanged?
- **Yes for the current frozen manuscript artifact** — do not tune hyperparameters against test seeds `2000..2049` or `3000..3029`. Any future extension (e.g., adaptive hazard rate for abrupt jumps, OOD-aware EM-IRT anchoring, or true async delay handling) should be versioned separately (`v0.5.x` / `v1.0`) and evaluated on fresh held-out seeds.

### Whether Further Research Is Scientifically Necessary
- **Yes.** Before submitting to *IEEE Transactions on Games*, **at least one** of the following is strongly recommended:
  1. A small IRB/ethics-approved human crossover playtest (`20_HUMAN_STUDY_PROTOCOL.md`) using the activated Unity prototype, **or**
  2. A multi-environment/real-game benchmark (beyond the synthetic simulator) showing transfer to an actual game engine/corpus.

### Recommended Publication Venue & Rationale
1. **Immediate (simulation-only, after author placeholders):** *IEEE Conference on Games (CoG)* or *AAAI AIIDE* — where rigorous, reproducible simulation-based adaptive PCG/DDA studies with transparent negative findings fit well.
2. **After human playtest or multi-game transfer:** *IEEE Transactions on Games (ToG)* — full journal scope aligns much better with human-validated or multi-game empirical evidence.

---

## 4. Remaining Author Actions & Submission Blockers
1. **Obtain ethics approval & run human playtest** (or intentionally target a simulation-friendly venue first).
2. **Activate Unity Editor license** and attach `StudyFlowController` to `CAPER_Prototype.unity` to resolve `P6-04`.
3. **Verify authorship** with Dr. P. M. Benson Mansingh before finalizing the Full manuscript author block.
4. **Fill submission placeholders (`P6-10`):** Anonymous 4OpenScience URL, IEEE membership status, funding/conflict-of-interest statements, and IEEE PSPB generative-AI use disclosure.
5. **Fix `delayed_telemetry_1step` ordering (`P6-12`)** in a future experiment branch if delayed telemetry claims are desired.
6. **Push branch with authenticated Git credentials** (previous `git push` returned `HTTP 401` due to missing cached credentials in shell).
7. **Do not submit automatically** — submit manually through ScholarOne/IEEE Author Portal only after confirming items 1–5.
