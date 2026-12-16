# Research Gap Analysis: Evidence-Backed Problem & Opportunity Statement

This document separates **genuine, literature-verified research gaps** in adaptive open-world combat encounter generation from **overclaimed gaps** in Draft 1.

---

## 1. Re-Evaluating Draft 1's Four Claimed Gaps Against the Literature

| Draft 1 Claimed Gap | Reality Check from Literature | Verdict |
|---|---|---|
| **Gap 1: Skill–Behaviour Conflation** | Yannakakis et al. (2013) explicitly separate behavioral, cognitive, and affective player facets; Pfau et al. (2020) model player behavior separately for DDA. However, **unified online closed-loop encounter generators** that infer latent skill via *difficulty-normalized outcomes* independently of *multi-dimensional playstyle preferences* (so defensive play is not misclassified as low skill, and playstyle changes do not corrupt skill confidence) remain rare. Moreover, Draft 1 itself *failed* to fully decouple them because `CapabilityVector` included `[A, D, R]`! | **Valid if properly formalized** (requires true statistical decoupling) |
| **Gap 2: Cold-Start and Non-Stationary Over-Adaptation** | **Overclaimed as completely unsolved.** FBCA (González-Duque et al. 2021) solves cold-start uncertainty via Gaussian Processes; `dLinUCB` (Wu et al. 2018) and `D-LinUCB` (Russac et al. 2019) solve non-stationary abrupt shifts in bandits; `TrueSkill` (Herbrich et al. 2007) tracks Bayesian skill uncertainty. **However**, *none* of these combine **(i) Bayesian likelihood-inversion of a combinatorial encounter difficulty model**, **(ii) separate regime-switching dynamics for skill vs playstyle**, and **(iii) propagation of player-state posterior uncertainty through a nonlinear forward difficulty model into probabilistic safety bounds**. | **Valid when narrowed to joint forward-inverse uncertainty & decoupled regime-switching** |
| **Gap 3: Static Multi-Objective Collapse** | Adaptive weight scalarization (Jin et al. 2001; Zhang & Li 2007; Yuan et al. 2026 MOPCGRL) already exists. The *real* gap is not "weights should move," but rather that **certainty-equivalent plug-in multi-objective scoring ($\max_E \sum \lambda_k Q_k(E; \hat{P})$) ignores epistemic sensitivity**: two encounters with the same expected difficulty $\hat{D}(E, \hat{P}, W) \approx D^*$ can have vastly different **difficulty sensitivity to player-parameter error** ($\text{Var}_{P \sim q_t}[\hat{D}(E, P, W)]$) and catastrophic-failure tail risk! | **Reframe from heuristic weight shifting to Posterior-Propagated Risk-Bounded Selection** |
| **Gap 4: Sequential Repetition** | Sequential diversity is already well-addressed by MMR (Carbonell & Goldstein 1998) and DPPs (Kulesza & Taskar 2012). What is specific to open-world games is optimizing **non-repetitive compositional trajectories** under **tight regional feasibility sets** (e.g., 9–57 valid compositions per region) without sacrificing difficulty safety. | **Supporting objective, not standalone algorithmic novelty** |

---

## 2. Verified Formal Research Gap

> **Evidence-Backed Research Gap:**  
> Existing DDA and Experience-Driven PCG frameworks either (a) adjust scalar multipliers or assume stationary Gaussian Process player models over precomputed repertoires without separating skill from non-stationary playstyle shifts (e.g., FBCA, TrueSkill, scalar DDA), or (b) apply non-stationary contextual bandits over disjoint/linear reward arms without generalizing across structured combinatorial enemy compositions and ecological constraints (e.g., dLinUCB, D-LinUCB). In particular, no existing real-time encounter-generation framework:
> 1. Performs **difficulty-normalized Bayesian skill inference** by inverting a learned multi-feature encounter difficulty model $\hat{D}(E, \theta_c, \mathbf{b}, W)$ under **independent regime-switching dynamics** for combat skill $\theta_c$ vs. playstyle simplex $\boldsymbol{\pi}_b$, thereby preventing easy-win skill inflation and playstyle-shift skill corruption; and
> 2. **Propagates the resulting non-Gaussian player-state posterior** through the nonlinear difficulty predictor to compute **posterior-expected suitability and probabilistic tail-risk safety sets** over hard-constrained regional enemy compositions at sub-5 ms runtime.

---

## 3. Why This Gap Matters Scientifically and Practically

1. **Solves Easy-Win Skill Inflation (Empirical Failure Mode Found in Draft 1):** When a low-skill player (`true_skill = 0.26`) clears an easy regional squad (`village_outskirts`), heuristic telemetry ratios (`damage_ratio`, `completion_score`) yield `X_C ~ 0.80`, inflating estimated skill and causing subsequent encounters to overshoot. Likelihood inversion against $\hat{D}(E, \theta_c, \mathbf{b}, W)$ anchors skill updates to *how hard the encounter actually was for candidate skill levels $\theta_c$*.
2. **Protects Skill Estimates During Weapon/Tactic Changes:** When a high-skill player switches from aggressive to defensive play, action distributions change abruptly while intrinsic skill remains near its prior level. Separating the skill regime-switch likelihood from the playstyle regime-switch likelihood prevents unnecessary reset of difficulty calibration.
3. **Eliminates Magic-Constant Weight Tuning:** Posterior integration replaces heuristic $\kappa$-shrinkage and 8-parameter $\lambda_k(\kappa)$ formulas with principled Bayesian decision theory: uncertain posteriors naturally widen predictive variance and favor low-sensitivity, safe compositions.
