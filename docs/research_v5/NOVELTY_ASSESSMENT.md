# Research Novelty & Defensibility Assessment (CAPER Phase 5)

**Objective:** Establish the narrowest, scientifically defensible novelty claim for *IEEE Transactions on Games* without overclaiming invention of constituent statistical tools.

---

## 1. Explicit Non-Claims (Prior Art Acknowledged)
CAPER does **not** invent:
- Bayesian inference or online changepoint detection (Adams & MacKay, 2007);
- Expectation-Maximization Item Response Theory (Bock & Aitkin, 1981);
- Dual control, Bayesian experimental design, or Expected Value of Sample Information (Fel'dbaum, 1960; Chaloner & Verdinelli, 1995; Blackwell, 1953);
- Chance-constrained optimization (Charnes & Cooper, 1959);
- Split-conformal uncertainty scaling (Vovk et al., 2005; Lei et al., 2018);
- Concave-potential diversity / Marginal Relevance re-ranking (Carbonell & Goldstein, 1998).

---

## 2. Narrowest Defensible Research Contributions

1. **System Integration Under Non-Oracle Game Loop Constraints:**
   First end-to-end integration of (a) **non-oracle cross-fitted EM-IRT** with calibrated aleatoric+epistemic variance, (b) **bounded $K=4$ Student-$t$ BOCPD** with anchor preservation alongside **discounted Dirichlet-Multinomial playstyle filtering**, (c) **asymmetric predictive overload chance constraints** $\mathbb{P}(D > D^* + 0.25) \le 0.20$, and (d) **gating-triggered two-step GH3 lookahead EVSI proxy** for procedural tactical encounter recomposition inside real-time (<10 ms) decision budgets.
2. **Methodological Contribution on Leakage Removal & Fair Baseline Benchmarking:**
   Diagnoses and corrects subtle forms of evaluation leakage common in adaptive PCG pipelines — eliminating oracle skill training in forward difficulty surrogates, exposing sign-flip & distributional assumptions of EM-IRT anchoring, and enforcing strict policy freezing prior to independent seed testing.
3. **Adaptive Lookahead Efficiency & Honest Scope Characterization:**
   Demonstrates empirically where adaptive two-step lookahead provides dual-control vs. computational savings relative to Always-$H{=}2$ and where simpler matched-$H{=}1$ or DDA/bandit baselines match or outperform under stationary or short-session ($T=6$) settings (guided directly by the Phase 5 50-seed benchmark, ablations, and generalization stress tests).

**Contribution Classification:** A **principled algorithmic integration + empirical methodology & safety-risk evaluation study**, suitable for a simulation-based *IEEE Transactions on Games* full paper with an explicitly separated future human-study validation roadmap.
