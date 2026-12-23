# CAPER Phase 6 — Execution Plan

**Baseline:** Commit `5eedef7` (`tag: v0.5.0`)  
**Branch:** `research/phase6-submission-readiness`  
**Objective:** Independent scientific audit, exact reproducibility check, preregistered falsification & sensitivity experiments, literature verification, software/Unity validation, 3 simulated independent peer reviews, revised IEEE Transactions on Games dual manuscripts (strictly $\le 10$ pages, zero mandatory fees), and final submission-readiness verdict.

---

## Stage Roadmap & Compute Estimate

| Stage | Scope | Compute Estimate | Primary Deliverables |
|---|---|---|---|
| **Init & A** | Git branch/tree, full inventory, claim traceability, issue register | `< 30 s` | `01`, `02`, `03`, `04` |
| **B** | Independent math reconstruction & boundary tests | `< 30 s` | `05`, `06` |
| **C** | Environment lock manifest + deterministic Phase 5 subset repro (`2000..2002`) | `~20 s` | `07`, `08`, `31` |
| **D** | Independent statistical re-analysis of Phase 5 raw CSV (`750` rows) | `< 15 s` | `09`, `33` |
| **E** | Freeze & commit protocol BEFORE running 12-scenario falsification (`3000..3029`, 30 seeds) | `~3–5 min` (6 workers) | `10`, `11`, `12` |
| **F** | Baseline fairness & ablation verification | `< 15 s` | `13`, `14` |
| **G** | One-at-a-time hyperparameter sensitivity (`3100..3109`, 10 seeds) | `~2–3 min` (6 workers) | `15`, `16` |
| **H** | Literature & DOI verification (`paper/references.bib` + additional venues) | Web check `< 1 min` | `17`, `18`, `19` |
| **I** | Human study platform audit (`caper.db`, consent, counterbalancing, privacy) | `< 15 s` | `20`, `21` |
| **J** | Software API/Unity/numerical-stability audit + new Phase 6 unit tests + latency stats | `~30 s` | `22`, `23` |
| **K** | Three independent simulated peer reviews + consolidated meta-review | Analysis | `24`, `25`, `26`, `27` |
| **L** | Revised Phase 6 dual IEEE ToG manuscripts (`research/phase6/manuscript/`), visual inspection | `~30 s` compile/render | `28`–`35`, Anonymous & Full PDFs |

---

## Core Scientific Principles Applied
- Preserve `v0.5.0`, `experiments/results_v5/`, `docs/research_v5/`, and `paper/` untouched.
- All new Phase 6 scripts, figures, tables, reports, and revised manuscripts live under `research/phase6/`.
- Never fabricate human data, citations, approvals, or favorable interpretations.
