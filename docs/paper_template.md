# Conference Paper Draft Infrastructure

**Provisional Title:** *Context-Aware Player-Behaviour-Driven Procedural Generation of Dynamic Open-World Combat Encounters*

---

## 1. Abstract
[Placeholder: Summarize problem, CC-MOR mechanism, experimental comparison across 4 baselines and 5 ablations, and key verified findings.]

## 2. Introduction
Open-world action-adventure role-playing games rely heavily on ambient combat encounters during world exploration. Static encounter tables fail to adapt to heterogeneous player skill, evolving tactical preferences, and sequential repetition. We present **CAPER** (Context-Aware Player-Experience-Based Encounter Recomposition), a unified architecture coupling decoupled player modelling with confidence-calibrated multi-objective encounter selection.

## 3. Background and Related Work
- Experience-Driven Procedural Content Generation (ED-PCG) [Yannakakis & Togelius, 2011]
- Dynamic Difficulty Adjustment & AI Directors [Hunicke, 2005; Booth, 2009; Zohaib, 2018]
- Player Modelling Taxonomies [Yannakakis et al., 2013]
- Search-Based, Constrained (ASP), and Quality-Diversity PCG [Togelius et al., 2011; Smith & Mateas, 2011; Gravina et al., 2019]

See [literature_review.md](literature_review.md) for full verified citations and [research_gap.md](research_gap.md) for formal gap analysis.

## 4. Research Problem
Formally define encounter selection over constrained composition space $\mathcal{E}_{\text{valid}}(W)$ given uncertain online player capability estimates $\hat{P}(t)$ and continuous behavioural tendencies $\mathbf{b}(t)$.

## 5. Proposed CAPER Architecture
Refer to [architecture.md](architecture.md) and Modules A–E.

## 6. Mathematical Formulation
Refer to [algorithm.md](algorithm.md) for EWMA updates, epistemic confidence $\kappa_i(t)$, confidence-gated prior shrinkage $\tilde{P}(t)$, and CC-MOR multi-objective scoring $Q(E)$.

## 7. Algorithm Design
15-step real-time encounter generation and closed-loop telemetry update pipeline (`CaperEngine`).

## 8. Implementation
- Python 3.14 core library, scikit-learn difficulty estimator (player-grouped evaluation), FastAPI + SQLite REST backend, Unity 3D C# prototype integration, and React + Vite research dashboard.

## 9. Experimental Setup
Refer to [experiment_protocol.md](experiment_protocol.md).

## 10. Baseline Comparison
Compare:
1. Fixed predefined encounters
2. Uniform random constrained generation
3. Conventional scalar DDA
4. CAPER (CC-MOR)

[Placeholder Table 1: Populate from `experiments/results/experiment_summary.json` -> `baselines`]

## 11. Results
- Figure 1: `experiments/results/plots/baseline_comparison.png`
- Figure 2: `experiments/results/plots/playstyle_shift_adaptation.png`

## 12. Ablation Study
Compare Full CAPER vs. w/o Behavioural Model, w/o History Novelty, w/o Confidence Gating, and w/o Adaptive Weights.
- Figure 3: `experiments/results/plots/ablation_study.png`
[Placeholder Table 2: Populate from `experiments/results/experiment_summary.json` -> `ablations`]

## 13. Discussion
[Placeholder: Interpret verified trade-offs between diversity, cold-start stability, and difficulty suitability.]

## 14. Limitations
1. Evaluation relies on synthetic player agents and a probabilistic combat simulator rather than human user studies.
2. Unity 3D prototype execution requires manual scene build & NavMesh bake in Unity Editor on a workstation with Unity installed.
3. Enemy combat AI uses lightweight NavMesh pursuit/flanking rather than full behaviour-tree combat choreography.

## 15. Conclusion
[Placeholder: Summarize verified contributions and future human-subject validation.]

## 16. References
1. Hunicke, R. (2005). *The Case for Dynamic Difficulty Adjustment in Games*. ACM SIGCHI ACE.
2. Booth, M. (2009). *The AI Systems of Left 4 Dead*. GDC.
3. Yannakakis, G. N., & Togelius, J. (2011). *Experience-Driven Procedural Content Generation*. IEEE Trans. Affective Computing, 2(3), 147–161.
4. Togelius, J., Yannakakis, G. N., Stanley, K. O., & Browne, C. (2011). *Search-Based Procedural Content Generation: A Taxonomy and Survey*. IEEE Trans. Computational Intelligence and AI in Games.
5. Smith, A. M., & Mateas, M. (2011). *Answer Set Programming for Procedural Content Generation: A Design Space Approach*. IEEE Trans. Computational Intelligence and AI in Games.
6. Yannakakis, G. N., Spronck, P., Loiacono, D., & André, E. (2013). *Player Modeling*. Dagstuhl Follow-Ups, Vol. 6, pp. 45–59.
7. Zohaib, M. (2018). *Dynamic Difficulty Adjustment (DDA) in Computer Games: A Review*. Advances in Human-Computer Interaction.
8. Gravina, D., Khalifa, A., Liapis, A., Togelius, J., & Yannakakis, G. N. (2019). *Procedural Content Generation through Quality Diversity*. IEEE CoG / arXiv:1907.04053.
