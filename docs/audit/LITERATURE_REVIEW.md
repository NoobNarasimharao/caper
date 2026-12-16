# Systematic Literature Review: Dynamic Open-World Combat Encounter Generation

**Scope:** 14 research areas spanning DDA, ED-PCG, SBPCG, Encounter Generation, Player Modelling, Bayesian Uncertainty, Non-Stationary Bandits, Multi-Objective Optimization, Quality-Diversity, Sequential Diversity, Risk-Sensitive Decision-Making, Active Learning, and Model-Predictive Control.  
**Verification Policy:** All bibliographic records below were verified via academic search (`IEEE Xplore`, `ACM Digital Library`, `PMLR`, `Springer`, `ScienceDirect`, `CEUR-WS`, `arXiv`). Where granular implementation constants were not inspected from full-text PDFs, only verified architectural and mathematical mechanisms are stated.

---

## 1. Dynamic Difficulty Adjustment (DDA) & AI Directors

### [1] The Case for Dynamic Difficulty Adjustment in Games
- **Authors:** Robin Hunicke (2005)
- **Venue:** *ACM SIGCHI International Conference on Advances in Computer Entertainment Technology (ACE)*
- **Problem Addressed:** Static difficulty presets fail to keep players of varying skill in the flow channel.
- **Algorithm / Mechanism:** Hamlet framework monitors inventory/health/combat events and probabilistically adjusts resource drops and enemy damage/spawn scalars.
- **Limitations:** Scalar tuning rather than multi-archetype combinatorial composition; ignores player playstyle preferences, ecological constraints, and sequential repetition.
- **Relation to CC-MOR:** Shared challenge-regulation objective; lacks compositional, multi-objective, and uncertainty calibration.

### [2] Dynamic Difficulty Adjustment (DDA) in Computer Games: A Review
- **Authors:** Mohammad Zohaib (2018)
- **Venue:** *Advances in Human-Computer Interaction*
- **Problem Addressed:** Taxonomy and comparative survey of DDA methods (probabilistic, fuzzy, evolutionary, RL, neural).
- **Limitations:** Majority of surveyed DDA methods optimize a scalar challenge metric without decoupling stylistic preference or enforcing open-world regional/faction rules.

### [3] The AI Systems of Left 4 Dead
- **Authors:** Mike Booth (2009)
- **Venue:** *Game Developers Conference (GDC)*
- **Problem Addressed:** Procedural pacing and replayability in cooperative shooters.
- **Algorithm / Mechanism:** Heuristic AI Director tracking survivor stress/intensity and regulating build-up/sustain/fade/relax phases using navmesh flow distance.
- **Limitations:** Linear corridor pacing rather than open-world regional ecology, player capability/playstyle modelling, or epistemic uncertainty calibration.

### [4] Dynamic Difficulty Adjustment on MOBA Games
- **Authors:** Mirna Paula Silva, Victor do Nascimento Silva, Luiz Chaimowicz (2017)
- **Venue:** *Entertainment Computing*, Vol. 18, pp. 103–123 | **DOI:** `10.1016/j.entcom.2016.10.002`
- **Problem Addressed:** Adapting AI bot challenge in complex multi-agent MOBA combat without cheating.
- **Algorithm / Mechanism:** Dynamically switching AI agent decision profiles/tactical policies based on live game-state performance metrics.
- **Limitations:** Focuses on symmetric MOBA match balance rather than open-world encounter composition and sequential diversity.

### [5] Dynamic Difficulty Adjustment for Maximized Engagement in Digital Games
- **Authors:** Su Xue, Meng Wu, John F. Kolen, Navid Aghdaie, Kazi A. Zaman (2017)
- **Venue:** *WWW '17 Companion*, ACM | **DOI:** `10.1145/3041021.3054170`
- **Problem Addressed:** Balancing player engagement/retention rather than naive 50% win-rate targeting.
- **Algorithm / Mechanism:** Probabilistic graph/MDP modeling of player progression states to select difficulty states maximizing long-term retention/engagement.
- **Limitations:** Offline population-level engagement MDP for matchmaking/levels rather than online cold-start personalization of enemy compositions.

### [6] Enemy Within: Long-term Motivation Effects of Deep Player Behavior Models for Dynamic Difficulty Adjustment
- **Authors:** Johannes Pfau, Jan David Smeddinck, Rainer Malaka (2020)
- **Venue:** *ACM CHI 2020* | **DOI:** `10.1145/3313831.3376423`
- **Problem Addressed:** Accounting for individual behavioural differences (not only skill) in long-term DDA.
- **Algorithm / Mechanism:** Deep player behavior models driving DDA interventions, validated in longitudinal human playtests.
- **Limitations:** Requires large pre-collected behavioral datasets for deep neural behavior cloning; does not enforce hard combinatorial open-world faction constraints or sequential encounter novelty.
- **Significance for CAPER:** Directly demonstrates that *behaviour-aware DDA* is an established research thread, raising the bar for CAPER's novelty claim beyond "we also model behaviour."

---

## 2. Experience-Driven, Search-Based, Constrained & QD PCG

### [7] Experience-Driven Procedural Content Generation
- **Authors:** Georgios N. Yannakakis, Julian Togelius (2011)
- **Venue:** *IEEE Transactions on Affective Computing*, Vol. 2, No. 3, pp. 147–161
- **Algorithm / Mechanism:** Closed-loop framework pairing computational player experience (PX) models with generative search.
- **Limitations:** General paradigm; standard instantiations use point-estimate PX models without explicit epistemic risk calibration or non-stationary shift detection.

### [8] Search-Based Procedural Content Generation: A Taxonomy and Survey
- **Authors:** Julian Togelius, Georgios N. Yannakakis, Kenneth O. Stanley, Cameron Browne (2011)
- **Venue:** *IEEE Transactions on Computational Intelligence and AI in Games*
- **Algorithm / Mechanism:** Evolutionary / metaheuristic search over genotype-phenotype content encodings with direct or simulation-based fitness.
- **Limitations:** Multi-iteration evolutionary evaluation is often too slow for synchronous open-world triggers when simulation evaluation is expensive.

### [9] Procedural Content Generation in Games: A Textbook and an Overview of Current Research
- **Authors:** Noor Shaker, Julian Togelius, Mark J. Nelson (2016)
- **Venue:** *Springer* | **DOI:** `10.1007/978-3-319-42716-4`
- **Relevance:** Comprehensive reference for constructive, search-based, solver-based, and experience-driven PCG pipelines.

### [10] Answer Set Programming for Procedural Content Generation: A Design Space Approach
- **Authors:** Adam M. Smith, Michael Mateas (2011)
- **Venue:** *IEEE Transactions on Computational Intelligence and AI in Games*
- **Algorithm / Mechanism:** Declarative hard-constraint satisfaction (ASP/Clingo) guaranteeing 0% invalid artifacts prior to selection.
- **Difference from CC-MOR:** CAPER's Module C/D hard filtering is a domain-specific imperative equivalent of Smith & Mateas's declarative feasible-space restriction.

### [11] Illuminating Search Spaces by Mapping Elites (MAP-Elites)
- **Authors:** Jean-Baptiste Mouret, Jeff Clune (2015)
- **Venue:** *arXiv:1504.04909* (preprint) | **DOI:** `10.48550/arXiv.1504.04909`
- **Algorithm / Mechanism:** Quality-Diversity archive partitioning behavioral descriptor space into cells and retaining the highest-fitness elite per cell.

### [12] Procedural Content Generation through Quality Diversity
- **Authors:** Daniele Gravina, Ahmed Khalifa, Antonios Liapis, Julian Togelius, Georgios N. Yannakakis (2019)
- **Venue:** *IEEE Conference on Games (CoG)* | `arXiv:1907.04053`
- **Limitations:** Produces static archives of diverse high-quality artifacts; does not model online player skill/playstyle drift or penalize per-player sequential repetition over time.

---

## 3. Procedural Encounter Generation & Player Modelling

### [13] Tackling Generation of Combat Encounters in Role-playing Digital Games
- **Authors:** Matouš Kozma, Vojtěch Černý, Jakub Gemrot (2021)
- **Venue:** *ITAT 2021 / CEUR Workshop Proceedings* (expanded from Kozma 2020 MSc thesis, Charles University)
- **Problem Addressed:** Generating multi-enemy RPG combat encounters dynamically matched to player capability and pacing.
- **Algorithm / Mechanism:** Stochastic hill-climbing over enemy group compositions paired with runtime reinforcement-learning-based player capability tracking to match target challenge/flow.
- **Limitations:** Focuses on difficulty/pacing alignment rather than decoupled multi-dimensional playstyle, regional ecology/faction invariants, or Bayesian epistemic confidence under abrupt shifts.
- **Closest Prior Work:** Directly addresses procedural enemy composition generation for RPGs—omitted from Draft 1!

### [14] Player Modeling
- **Authors:** Georgios N. Yannakakis, Pieter Spronck, Daniele Loiacono, Elisabeth André (2013)
- **Venue:** *Artificial and Computational Intelligence in Games*, Dagstuhl Follow-Ups, Vol. 6, pp. 45–59
- **Relevance:** Separates behavioral, cognitive, and affective player facets; motivates decoupling skill from playstyle.

### [15] Rapid and Reliable Adaptation of Video Game AI / Player Behavioural Modelling for Video Games
- **Authors:** Sander C. J. Bakkes, Pieter H. M. Spronck, H. Jaap van den Herik (2009); Bakkes, Spronck, van Lankveld (2012)
- **Venue:** *IEEE TCIAIG*, 1(2):93–104 (`10.1109/TCIAIG.2009.2029084`); *Entertainment Computing*, 3(3):71–79 (`10.1016/j.entcom.2012.05.003`)
- **Algorithm / Mechanism:** Case-based rapid adaptation and opponent behavioral modeling from sparse online observations.
- **Limitations:** Focuses on opponent tactical policy adaptation rather than multi-objective encounter composition under uncertainty bounds.

### [16] A Temporal Data-Driven Player Model for Dynamic Difficulty Adjustment
- **Authors:** Alexander E. Zook, Mark O. Riedl (2012)
- **Venue:** *AAAI AIIDE-12* | **DOI:** `10.1609/aiide.v8i1.12504`
- **Algorithm / Mechanism:** Tensor factorization over temporal player performance traces to predict future encounter difficulty/failure and guide DDA parameter selection.
- **Relevance:** Shows predictive player-state difficulty modeling is established; lacks Bayesian epistemic uncertainty propagation and compositional diversity.

---

## 4. Bayesian Uncertainty, Active Learning & Safe Exploration

### [17] TrueSkill™: A Bayesian Skill Rating System
- **Authors:** Ralf Herbrich, Tom Minka, Thore Graepel (2007)
- **Venue:** *NeurIPS 19 (2006/2007)*, MIT Press | **DOI:** `10.7551/mitpress/7503.003.0076`
- **Algorithm / Mechanism:** Factor-graph Gaussian Bayesian inference ($\mu, \sigma^2$) updating player skill and skill uncertainty from match outcomes relative to opponent difficulty/skill.
- **Key Lesson for CAPER:** Unlike CAPER's difficulty-blind EWMA, TrueSkill updates $\mu$ and $\sigma^2$ strictly proportional to *prediction surprise relative to expected match outcome*.

### [18] Finding Game Levels with the Right Difficulty in a Few Trials through Intelligent Trial-and-Error (2020) & Fast Game Content Adaptation Through Bayesian-based Player Modelling (FBCA, 2021)
- **Authors:** Miguel González-Duque, Rasmus Berg Palm, David Ha, Sebastian Risi (2020); González-Duque, Palm, Risi (2021)
- **Venue:** *IEEE Conference on Games (CoG)* 2020 & 2021 (`arXiv` preprints / IEEE CoG)
- **Problem Addressed:** Rapidly adapting procedural levels to an unknown player's skill in $<15$ trials using epistemic uncertainty.
- **Algorithm / Mechanism:** Pre-computes a MAP-Elites repertoire of valid levels, fits a **Gaussian Process** player-performance model online, and uses a target-difficulty Bayesian Optimization acquisition function balancing exploitation and uncertainty exploration.
- **Similarity to CC-MOR:** Directly solves cold-start uncertainty-aware content selection from a valid pool in a few trials! **This is the strongest conceptual competitor to CC-MOR in PCG literature and was completely absent from Draft 1.**
- **Remaining Gap in FBCA:** Assumes a **stationary** player model (no regime-switching shift detection), does not decouple skill from non-exclusive playstyle, and does not penalize per-player sequential repetition over time.

### [19] Safe Exploration for Optimization with Gaussian Processes (SafeOpt)
- **Authors:** Yanan Sui, Alkis Gotovos, Joel W. Burdick, Andreas Krause (2015)
- **Venue:** *ICML 2015*, PMLR Vol. 37, pp. 997–1005 (`https://proceedings.mlr.press/v37/sui15.html`)
- **Algorithm / Mechanism:** Maintains a GP-calibrated **safe set** $S_t = \{x : l_t(x) \ge h_{\min}\}$ via LCB/UCB credible bounds and restricts exploration to safe expanders/maximizers.
- **Difference from CC-MOR:** CC-MOR uses a heuristic soft penalty $-\beta(t)\sigma_{\hat{D}}$ rather than a probabilistic credible-set safety filter.

---

## 5. Non-Stationary Contextual Bandits & Risk-Sensitive Decision-Making

### [20] A Contextual-Bandit Approach to Personalized News Article Recommendation (LinUCB)
- **Authors:** Lihong Li, Wei Chu, John Langford, Robert E. Schapire (2010)
- **Venue:** *WWW 2010*, ACM
- **Algorithm / Mechanism:** Stationary ridge-regression UCB ($\hat{\theta}_a^\top x + \alpha \sqrt{x^\top A_a^{-1} x}$).

### [21] Learning Contextual Bandits in a Non-stationary Environment (dLinUCB)
- **Authors:** Qingyun Wu, Naveen Iyer, Hongning Wang (2018)
- **Venue:** *ACM SIGIR 2018* | **DOI:** `10.1145/3209978.3210051`
- **Algorithm / Mechanism:** Tracks residual prediction errors and confidence intervals to detect abrupt reward-model change-points and switch/reset slave linear bandit models.
- **Similarity to CC-MOR:** Residual-triggered confidence/memory reset under abrupt non-stationary user shifts! **CC-MOR's residual-attenuated $n_{\text{eff}}$ is a heuristic cousin of change-point detection in dLinUCB.**

### [22] Weighted Linear Bandits for Non-Stationary Environments (D-LinUCB)
- **Authors:** Yoan Russac, Claire Vernade, Olivier Cappé (2019)
- **Venue:** *NeurIPS 2019* | **DOI:** `10.48550/arXiv.1909.09146`
- **Algorithm / Mechanism:** Exponentially discounted design matrix $A_t = \lambda I + \sum_{s<t} \gamma^{t-s} x_s x_s^\top$ yielding optimal dynamic regret bounds under gradual and abrupt drift.
- **Similarity to CC-MOR:** Exponentially decayed effective sample memory $n_{\text{eff}}(t) = 1 + (1-\delta_{\text{ev}}) n_{\text{eff}}(t-1)$ mirrors D-LinUCB's discounted sample count, except without formal regret bounds or covariance propagation.

---

## 6. Multi-Objective Optimization & Adaptive Weighting

### [23] Dynamic Weighted Aggregation for Evolutionary Multi-Objective Optimization
- **Authors:** Yaochu Jin, Markus Olhofer, Bernhard Sendhoff (2001)
- **Venue:** *GECCO 2001*
- **Algorithm / Mechanism:** Dynamically varies scalarization weights $\lambda_k(t)$ over optimization steps to sweep concave/convex Pareto fronts.

### [24] A Fast and Elitist Multiobjective Genetic Algorithm: NSGA-II
- **Authors:** Kalyanmoy Deb, Amrit Pratap, Sameer Agarwal, T. Meyarivan (2002)
- **Venue:** *IEEE Transactions on Evolutionary Computation*, 6(2):182–197 | **DOI:** `10.1109/4235.996017`
- **Algorithm / Mechanism:** Non-dominated sorting + crowding distance for Pareto front approximation.

### [25] MOEA/D: A Multiobjective Evolutionary Algorithm Based on Decomposition
- **Authors:** Qingfu Zhang, Hui Li (2007)
- **Venue:** *IEEE Transactions on Evolutionary Computation*, 11(6):712–731 | **DOI:** `10.1109/TEVC.2007.892759`
- **Algorithm / Mechanism:** Decomposes multi-objective optimization into scalar subproblems (weighted sum / Tchebycheff) with neighborhood weight vectors.

### [26] MOPCGRL: Multi-Objective Procedural Content Generation via Reinforcement Learning
- **Authors:** Yi Yuan, Qingquan Zhang, Bo Yuan, Matthew Barthet, Ahmed Khalifa, Georgios N. Yannakakis, Huanhuan Chen, Jialin Liu (2026)
- **Venue:** *Complex System Modeling and Simulation* (Tsinghua University Press)
- **Algorithm / Mechanism:** Weight-conditioned MORL training PCG policies across dynamic trade-offs between playability, difficulty, and diversity.
- **Relevance:** Shows adaptive/dynamic multi-objective weighting in PCG is an active research line; static or heuristic weight formulas alone do not establish novelty.

---

## 7. Sequential Diversity & Recommendation

### [27] The Use of MMR, Diversity-Based Reranking for Reordering Documents and Producing Summaries
- **Authors:** Jaime G. Carbonell, Jade Goldstein (1998)
- **Venue:** *ACM SIGIR 1998*
- **Algorithm / Mechanism:** Maximal Marginal Relevance: $\arg\max_d [\lambda \text{Sim}_1(d, Q) - (1-\lambda)\max_{d_j \in S} \text{Sim}_2(d, d_j)]$.
- **Similarity to CC-MOR:** CC-MOR's $Q_n$ combines $\bar{s}_{\text{decay}}$ and $s_{\max}$ linearly inside a weighted sum—a recency-weighted variant of MMR.

### [28] Improving Recommendation Diversity
- **Authors:** Keith Bradley, Barry Smyth (2001)
- **Venue:** *AICS 2001* (no DOI)
- **Algorithm / Mechanism:** Bounded greedy selection trading off similarity-to-query vs diversity within the selected set.

### [29] Determinantal Point Processes for Machine Learning (2012) & Practical Diversified Recommendations on YouTube with DPPs (2018)
- **Authors:** Alex Kulesza, Ben Taskar (2012), *Foundations and Trends in ML* (`10.1561/2200000019`); Mark Wilhelm et al. (2018), *ACM CIKM* (`10.1145/3269206.3272018`)
- **Algorithm / Mechanism:** Submodular / log-determinant kernel diversity penalty over sequential or slate recommendations.
