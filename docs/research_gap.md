# Research Gap Formulation

## 1. Problem Context
In open-world action-adventure RPGs (e.g., *Ghost of Tsushima*, *Elden Ring*, *Sekiro*), ambient exploration encounters occur continuously across heterogeneous regions. Unlike scripted bosses, ambient encounters must simultaneously satisfy:
1. **Challenge calibration** tailored to the player's actual combat capability.
2. **Tactical variety & behavioural suitability** aligned with (without trivially punishing) how the player approaches combat.
3. **Sequential diversity** across recent encounters so exploration does not feel repetitive.
4. **Hard contextual consistency** with regional geography, terrain, faction ecology, and encounter-size invariants.

## 2. Specific Limitations of Existing Paradigms
1. **Conflation of Playstyle and Skill:** Many adaptive systems infer capability solely from aggression or damage throughput, misclassifying cautious/defensive skilled players as low-skill or reckless low-skill players as high-skill.
2. **Cold-Start and Non-Stationary Over-Adaptation:** Standard EWMA or ML-based experience models output point estimates $\hat{P}(t)$. Optimizing aggressively against $\hat{P}(t)$ after only 1–3 encounters—or right after a player changes weapon/playstyle—causes severe difficulty oscillations and erratic enemy compositions.
3. **Fixed-Weight Multi-Objective Collapse:** Static weighted sums $Q(E) = \sum_k \lambda_k Q_k(E)$ ignore that the *value* of personalization depends on epistemic certainty: when player confidence is low, heavy weighting on difficulty/behavioural personalization optimizes noise, whereas novelty and contextual fit remain reliable.
4. **Post-Hoc or Unconstrained Generation:** Unconstrained PCG or scalar DDA risks violating regional/faction rules or repeatedly selecting the same "optimal" composition for a given player vector.

## 3. Formal Research Gap Statement
> **Research Gap:** Existing procedural encounter generation and dynamic difficulty adjustment frameworks lack a unified, real-time mechanism that (a) decouples multidimensional player capability from non-exclusive behavioural tendencies, (b) quantifies per-dimension epistemic confidence from effective sample size and telemetry consistency, and (c) dynamically calibrates multi-objective selection weights and risk penalties under hard world-context constraints to prevent cold-start over-adaptation while preserving sequential encounter diversity.

## 4. Testable Research Hypotheses
- **H1 (Contextual Invariance):** Separating hard declarative contextual constraints from soft multi-objective scoring yields $0\%$ regional, faction, and size violations across all regions and player profiles.
- **H2 (Cold-Start & Shift Stability):** Confidence-gated target shrinkage and adaptive objective weighting reduce early-session and post-shift difficulty mismatch compared to fixed-weight and certainty-assuming multi-objective selection.
- **H3 (Decoupled Behavioural Suitability):** Modelling capability and continuous non-exclusive behavioural vectors independently reduces misclassification and improves tactical suitability across distinct player archetypes (e.g., high-skill defensive vs. low-skill aggressive) compared to scalar DDA.
- **H4 (Sequential Diversity without Difficulty Collapse):** Recency-weighted sequential novelty reduces consecutive encounter similarity relative to fixed, scalar-DDA, and no-history baselines without degrading difficulty suitability.
