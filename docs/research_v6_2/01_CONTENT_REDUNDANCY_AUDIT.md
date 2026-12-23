# 01 — Content Redundancy Audit (Phase 6.2)

Comparison between preserved Phase 6.1 baseline (`CAPER_Phase6_1_ToG_Anonymous.pdf`, 8 pages) and revised Phase 6.2 (`CAPER_Phase6_2_ToG_Anonymous.pdf`, 8 pages + 5-page Supplement).

## Quantitative Comparison (Exact Rendered PDF Text)

| Metric | Phase 6.1 | Phase 6.2 | Change / Assessment |
|---|---:|---:|---|
| Main manuscript pages | `8` | **`8`** | Within ToG 10-page fee-free limit |
| Supplementary pages (A–K) | `0` | **`5`** | `2,081` rendered words, Figs. S1–S3 |
| Abstract words | `278` | **`199`** | `-28.4%`; **strictly within ToG 150–200 word limit** |
| Introduction words | `337` | **`282`** | `-16.3%`; removed repeated abstract statistics |
| Discussion words | `242` | **`275`** | Reinvested in trade-offs & shared-assumption analysis |
| Conclusion words | `229` | **`141`** | `-38.4%`; **dead center of 120–180 word target** |
| Numbered equations | `8` | **`11`** | Added explicit $\bar{Q}_d$, $J_1$, and feasible set $\mathcal{S}$ |
| Main figures | `6` | **`4`** | Added Fig. 1 Architecture; moved S1–S3 to Supplement F |
| Main tables | `4` | **`4`** | Reading order: I (Bench), II (Latency), III (Abl.), IV (Gen.) |
| Total PDF words (incl. refs/tables) | `5,521` | `5,794` | Space reinvested in formal definitions & simulator docs |

## Major Redundancies Eliminated
- Removed repeated cold-start/latency numbers from Introduction contribution bullets.
- Removed dense multi-metric cell narration from Results (organized around RQ1–RQ5, directing detail to tables and Supplement D).
- Moved duplicate ablation/generalization bar plots and sensitivity sweeps to Supplement F while retaining uncertainty CIs.
- Removed repeated audit enumeration and dual activation rates from Conclusion.
