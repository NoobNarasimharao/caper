# Literature Review: Adaptive Procedural Encounter Generation

> **Verification Policy:** All bibliographic records below are grounded in retrieved search metadata and academic indexing summaries. Where full-text PDFs were not inspected directly, unverified granular details (such as specific hyperparameter values or secondary datasets) are explicitly marked as *Not verified from full text*.

---

## 1. Experience-Driven Procedural Content Generation (ED-PCG)

### [1] Experience-Driven Procedural Content Generation
- **Authors:** Georgios N. Yannakakis, Julian Togelius
- **Publication Year:** 2011
- **Venue:** *IEEE Transactions on Affective Computing*, Vol. 2, No. 3, pp. 147–161
- **Problem Addressed:** Coupling procedural content generation (PCG) with computational models of player experience (PX) so generated artifacts evoke targeted cognitive, affective, or behavioural responses rather than purely structural validity.
- **Methodology:** Closed-loop framework linking player interaction traces/affective measurements, a player experience model (preference learning / supervised ML), and a content generator guided by experience-based fitness evaluation.
- **Algorithms:** Evolutionary/search-based generators driven by affective/experience fitness functions (general framework; specific instantiations vary across case studies).
- **Dataset / Evaluation Environment:** Conceptual framework and illustrative game domains (exact cross-study benchmark details *not verified from full text*).
- **Findings:** Established ED-PCG as a unified paradigm integrating affective computing and search-based PCG.
- **Limitations:** Assumes an experience model is already reliable or can be queried accurately; does not explicitly formulate epistemic confidence gating during cold-start or non-stationary playstyle transitions, nor multi-archetype open-world encounter recomposition under regional faction constraints.
- **Similarity to CAPER:** CAPER adopts the closed-loop player-model-to-generator architecture of ED-PCG.
- **Potential Research Gap:** Decoupling capability vs. non-exclusive behavioural tendencies while gating personalization strength by dimension-wise model confidence.

---

## 2. Dynamic Difficulty Adjustment (DDA) & AI Directors

### [2] The Case for Dynamic Difficulty Adjustment in Games
- **Authors:** Robin Hunicke
- **Publication Year:** 2005
- **Venue:** *ACM SIGCHI International Conference on Advances in Computer Entertainment Technology (ACE)*
- **Problem Addressed:** Static difficulty presets (easy/medium/hard) fail to accommodate diverse or evolving player skills, breaking flow.
- **Methodology:** Real-time monitoring of player performance and inventory/resource state to adjust game difficulty dynamically while preserving player agency.
- **Algorithms:** Hamlet system (rule/probability-driven difficulty intervention framework; internal equations *not verified from full text*).
- **Dataset / Evaluation Environment:** First-person shooter prototype (*Half-Life* engine mod context; exact experimental sample sizes *not verified from full text*).
- **Findings:** Demonstrated that dynamic runtime adaptation can reduce frustration and maintain engagement without overt immersion breaks.
- **Limitations:** Primarily tunes scalar parameters (e.g., item/damage adjustments) along a single performance axis rather than recomposing multi-enemy tactical compositions under regional ecological constraints and encounter novelty.
- **Similarity to CAPER:** Shares the goal of matching challenge to player capability in real time.
- **Potential Research Gap:** Moving from scalar DDA adjustments to constrained, behaviour-aware compositional encounter generation.

### [3] The AI Systems of Left 4 Dead
- **Authors:** Mike Booth (Valve Corporation)
- **Publication Year:** 2009
- **Venue:** Game Developers Conference (GDC 2009)
- **Problem Addressed:** Sustaining replayability and dramatic pacing in cooperative combat encounters without predictable static spawns.
- **Methodology:** An "AI Director" monitors player stress/intensity and uses navigation-mesh flow distance and structured pacing states (build-up, sustain, fade, relax) to spawn enemy groups.
- **Algorithms:** Heuristic pacing state machine + spatial flow-distance spawn filtering.
- **Dataset / Evaluation Environment:** Commercial shooter (*Left 4 Dead*).
- **Findings:** Structured unpredictability outperforms purely random or fixed spawns in replayability.
- **Limitations:** Focuses on linear/corridor cooperative pacing and horde intensity rather than open-world regional faction constraints, multi-dimensional player capability/behaviour decoupling, or uncertainty-calibrated objective weighting.
- **Similarity to CAPER:** Uses encounter history/pacing awareness to prevent monotony.
- **Potential Research Gap:** Formalizing multi-objective suitability (difficulty + behaviour + novelty + world context) with explicit confidence estimation.

### [4] Dynamic Difficulty Adjustment (DDA) in Computer Games: A Review
- **Authors:** Mohammad Zohaib
- **Publication Year:** 2018
- **Venue:** *Advances in Human-Computer Interaction*
- **Problem Addressed:** Synthesizing DDA methodologies aimed at keeping players in the psychological flow channel.
- **Methodology:** Literature survey categorizing DDA approaches (heuristics, fuzzy logic, neural networks, evolutionary algorithms, reinforcement learning, probabilistic methods).
- **Algorithms:** Comparative taxonomy across rule-based and ML-based DDA systems (full comparative tables *not verified from full text*).
- **Dataset / Evaluation Environment:** Survey across multiple computer game genres.
- **Findings:** Highlights trade-offs between responsiveness, predictability, computational cost, and player perception of fairness.
- **Limitations:** Predominantly frames adaptation around difficulty/skill balance; treats behavioural preference alignment, contextual world invariants, and cold-start uncertainty as secondary concerns.
- **Similarity to CAPER:** Provides the conventional scalar DDA baseline design target for CAPER's experimental comparisons.
- **Potential Research Gap:** Multi-objective compositional DDA that avoids punishing preferred playstyles while quantifying estimation uncertainty.

---

## 3. Player Modelling Foundations

### [5] Player Modeling
- **Authors:** Georgios N. Yannakakis, Pieter Spronck, Daniele Loiacono, Elisabeth André
- **Publication Year:** 2013
- **Venue:** *Artificial and Computational Intelligence in Games* (Dagstuhl Follow-Ups, Vol. 6, pp. 45–59), Schloss Dagstuhl
- **Problem Addressed:** Establishing a formal taxonomy for modelling player behaviour, cognition, and affect from gameplay interaction.
- **Methodology:** Categorizes inputs (gameplay telemetry, physiological, self-report), modelling paradigms (model-based vs. model-free), and outputs.
- **Algorithms:** Taxonomy covering supervised, unsupervised (clustering), and preference-learning methods.
- **Dataset / Evaluation Environment:** Cross-domain theoretical survey.
- **Findings:** Emphasizes separating distinct player-model facets and avoiding conflation of gameplay style with raw performance.
- **Limitations:** Conceptual taxonomy rather than an integrated encounter-recomposition algorithm; confidence/epistemic uncertainty propagation into multi-objective content selection is not prescribed.
- **Similarity to CAPER:** Directly motivates CAPER's separation of Module A (capability) and Module B (behavioural tendencies).
- **Potential Research Gap:** Propagating per-dimension confidence estimates from player modelling directly into encounter objective weights and risk bounds.

---

## 4. Search-Based, Constrained, and Quality-Diversity PCG

### [6] Search-Based Procedural Content Generation: A Taxonomy and Survey
- **Authors:** Julian Togelius, Georgios N. Yannakakis, Kenneth O. Stanley, Cameron Browne
- **Publication Year:** 2011
- **Venue:** *IEEE Transactions on Computational Intelligence and AI in Games*
- **Problem Addressed:** Formalizing optimization-driven PCG via content representation, search algorithms, and evaluation functions.
- **Methodology:** Taxonomy along content type, genotype-phenotype mapping, and evaluation mode (direct, simulation-based, interactive).
- **Algorithms:** Evolutionary computation and multi-objective search metaheuristics.
- **Dataset / Evaluation Environment:** Survey of game PCG literature.
- **Findings:** Identifies multi-objective trade-offs (playability vs. novelty vs. difficulty) and runtime latency constraints as core challenges.
- **Limitations:** Evolutionary loops can be slow for synchronous real-time open-world encounter triggers unless candidate spaces are compactly structured or pre-filtered.
- **Similarity to CAPER:** CAPER uses a direct/simulation-informed multi-objective evaluation function over structured compositional genotypes.
- **Potential Research Gap:** Fast deterministic constrained candidate generation paired with confidence-aware online objective weighting.

### [7] Answer Set Programming for Procedural Content Generation: A Design Space Approach
- **Authors:** Adam M. Smith, Michael Mateas
- **Publication Year:** 2011
- **Venue:** *IEEE Transactions on Computational Intelligence and AI in Games*
- **Problem Addressed:** Enforcing zero-tolerance hard domain invariants in procedural generators without ad-hoc post-hoc repair.
- **Methodology:** Declarative constraint specification defining the exact valid design space before selection.
- **Algorithms:** Answer Set Programming (ASP / Clingo-style declarative solving).
- **Dataset / Evaluation Environment:** Puzzle/level ruleset generation examples (specific benchmark runtimes *not verified from full text*).
- **Findings:** Separates hard structural feasibility from heuristic preference, eliminating invalid content artifacts.
- **Limitations:** Pure constraint solving produces valid artifacts but does not itself model player skill uncertainty, behavioural suitability, or sequential encounter diversity.
- **Similarity to CAPER:** Motivates CAPER's strict separation of hard contextual constraint rejection ($C_{\text{hard}}(E, W) = 0$) from soft multi-objective suitability scoring.
- **Potential Research Gap:** Combining hard declarative/domain constraints with confidence-calibrated multi-objective player adaptation.

### [8] Procedural Content Generation through Quality Diversity
- **Authors:** Daniele Gravina, Ahmed Khalifa, Antonios Liapis, Julian Togelius, Georgios N. Yannakakis
- **Publication Year:** 2019
- **Venue:** *IEEE Conference on Games (CoG)* / arXiv:1907.04053
- **Problem Addressed:** Generating archives of solutions that are simultaneously high-performing and diverse across behavioural/structural descriptors rather than converging to one optimum.
- **Methodology:** Survey and synthesis of Quality-Diversity (QD) algorithms (e.g., MAP-Elites, Novelty Search with local competition) applied to game content.
- **Algorithms:** MAP-Elites, Novelty Search, Multi-Objective QD variants.
- **Dataset / Evaluation Environment:** Game levels, rulesets, and agents across multiple benchmarks (individual benchmark scores *not verified from full text*).
- **Findings:** QD prevents premature convergence and supports diverse content palettes for designers and adaptive games.
- **Limitations:** Static descriptor archives do not natively address sequential recency-avoidance for an individual player experiencing encounters one after another, nor online adaptation under noisy/uncertain player telemetry.
- **Similarity to CAPER:** Motivates CAPER's explicit novelty objective $N(E, H)$ alongside quality/suitability objectives.
- **Potential Research Gap:** Sequential, history-aware diversity coupled with confidence-gated player adaptation.

---

## 5. Summary Synthesis

| Research Stream | Core Strength | Gap Relative to Open-World Encounter Recomposition |
|---|---|---|
| **Scalar DDA** ([2], [4]) | Fast, responsive challenge regulation | Modifies multipliers rather than tactical enemy compositions; ignores behaviour & context |
| **AI Directors** ([3]) | Pacing & structured unpredictability | Lacks explicit player capability/behaviour decomposition & confidence calibration |
| **ED-PCG / SBPCG** ([1], [6]) | Experience-driven multi-objective optimization | Assumes stationary/certain player models; vulnerable to cold-start over-adaptation |
| **Constrained PCG** ([7]) | Zero-tolerance domain validity | No online player modelling or sequential encounter novelty |
| **Quality-Diversity** ([8]) | Archive-wide diversity & quality | Static archive diversity rather than sequential online personalization under uncertainty |
