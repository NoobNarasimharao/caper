# Statistical Analysis Plan — CAPER Human Study

**Implementation Script:** [analyze_human_study.py](file:///E:/CAPER/experiments/study_analysis/analyze_human_study.py)  

---

## 1. Unit of Analysis & Nested Data Policy

- **Primary Confirmatory Unit:** **Participant (`participant_id`)**. Each participant produces 1 paired triple of block summaries (`Condition_A`, `Condition_B`, `Condition_C`) across `N` participants (`N` independent paired vectors, NOT `18 * N` independent encounters).
- **Repeated-Encounters Analysis:** When analyzing encounter-level outcomes (`observed_gameplay_strain`, `perceived_challenge_rating`, early overload trajectories across steps `1..3`), [analyze_human_study.py](file:///E:/CAPER/experiments/study_analysis/analyze_human_study.py) fits a **within-participant fixed-effects linear model with Liang–Zeger / Arellano participant-clustered standard errors** (`analyze_repeated_encounters_fe`), explicitly adjusting for condition contrast and block period (`block_index_c`) without treating within-participant encounters as i.i.d. draws.

---

## 2. Exact Statistical Tests & Multiple Comparison Family

1. **Omnibus Test:** Two-sided **Friedman $\chi^2$** across `(Condition_A, Condition_B, Condition_C)` with Kendall's $W = \chi^2 / (N(k-1))$ effect size.
2. **Planned Pairwise Contrasts:** Exact paired **Wilcoxon signed-rank tests** for:
   - `Condition_C vs Condition_B` (causal isolation of lookahead `H=2` / `cold<4|shift` vs matched `H=1`),
   - `Condition_C vs Condition_A` (vs Conventional DDA),
   - `Condition_B vs Condition_A`.
3. **Effect Sizes & Uncertainty:** Matched-pairs rank-biserial correlation $r_{\text{rb}}$, Cliff's $\delta$, median + IQR, and 1,000-replicate bootstrap 95% confidence intervals.
4. **Multiple-Comparison Control:** **Holm–Bonferroni** family-wise adjustment (`holm_bonferroni`) applied across confirmatory tests (`p_holm < 0.05`).
5. **Psychometric Scoring & Reliability:** Computes Flow Short Scale (*Fluency*, *Absorption*, *Flow Composite*, *Demands–Skill Balance Deviation*), IMI subscales (*Interest/Enjoyment*, *Perceived Competence*, *Pressure/Tension* with reverse-scoring `8 - x`), and `Cronbach's alpha` per subscale.
6. **Order, Learning & Attrition Diagnostics:** Stratified means by block order (`Block 1, 2, 3`), full CONSORT session flow counts (completed / withdrawn / incomplete / protocol deviations), and strict `study_tier` + `is_automated_test` exclusion guards.
