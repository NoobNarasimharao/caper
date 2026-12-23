# CAPER Phase 6 — Comprehensive Threats to Validity

## 1. Internal Validity
- **Historical Phase 4 Test-Seed Selection:** Phase 4 chose its winning gating rule on test seeds `1000..1029`. Mitigated in Phase 5 (`2000..2049`) and Phase 6 preregistered falsification (`3000..3029`).
- **Residual Surrogate Coupling:** Playstyle estimates $\hat{\mathbf{b}}_t$ are plugged into the EM-IRT Random Forest as point estimates rather than integrated over a joint $(\theta, \mathbf{b})$ posterior.
- **Historical Stale Prose SDs (`P6-03`):** Corrected across Phase 6 artifacts; Phase 5 JSON and `table1_benchmark50.tex` match verbatim.

## 2. Construct Validity
- **Proxy Metrics vs. Player Experience:** Difficulty strain, satisfaction proxy, and tactical engagement proxy are synthetic mathematical formulas, **not** human psychometric measurements (flow, immersion, frustration).
- **Non-Exact EVSI & Diversity Bounds:** Clipped GH3 lookahead is a heuristic EVSI proxy (not globally Blackwell monotone), and $S_{\text{div}}$ is a normalized concave-coverage score (not a $(1{-}1/e)$ static submodular objective).

## 3. External Validity
- **Absence of Human Study (`P6-01`):** `caper.db` contains zero participants. Generalization from synthetic agents to human players remains unproven.
- **EM-IRT Distribution & Initialization Sensitivity (`P6-08`):** Uninformative constant initialization flips skill polarity ($r=-0.9491$), and uniform-rank anchoring degrades under severely skewed cohorts ($r=0.5074$ on saved `v3`).
- **Failure Under Large Bidirectional Jumps & Unseen Archetypes (`P6-05`):** Reactive Continuous DDA beats Adaptive BH-BRS when skills jump $\pm 0.30$ mid-session or when 2 unseen archetypes enter a tight pool without retraining.
- **Unlicensed Headless Unity (`P6-04`):** Interactive Play-mode gameplay integration remains unverified end-to-end.

## 4. Conclusion Validity
- **Non-Exchangeability of Within-Session Encounters:** Sequential observations from a player share latent $\theta_i$ and violate exact split-conformal exchangeability; finite-sample 10-player coverage swings (`0.869–0.992`) before stabilizing (`0.9544` at $N=120$).
- **Seed-Level Inference:** All inferential tests correctly aggregate to seed level ($N=50$ Phase 5; $N=30$ Phase 6) with exact unrounded Wilcoxon $p$-values and Holm-Bonferroni correction.
