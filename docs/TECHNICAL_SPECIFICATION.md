# CAPER Technical Specification (Initial — v0.1)

## 1. System Overview
CAPER (Context-Aware Player-Experience-Based Encounter Recomposition) is an online, uncertainty-aware multi-objective encounter-generation architecture for open-world action-adventure games. Given a live player state estimate $\hat{P}(t)$, world context $W(t)$, and encounter history $H(t)$, CAPER generates a valid, contextually grounded enemy composition $E^*$, logs a structured explainability trace, and updates $\hat{P}(t)$ upon encounter completion.

---

## 2. Module Specifications

### 2.1 Module A: Player Capability Modelling
- **State Vector:**
  $$P(t) = [C(t), A(t), D(t), R(t)] \in [0, 1]^4$$
  - $C(t)$: Combat effectiveness (damage efficiency, completion success, survival margin).
  - $A(t)$: Aggression tempo / offensive initiative (offensive actions per second, damage dealt rate).
  - $D(t)$: Defensive tendency / mitigation skill (defensive action ratio, damage avoided / mitigated).
  - $R(t)$: Resource-management effectiveness (resource efficiency per encounter, preservation ratio).
- **Telemetry Feature Extraction (`telemetry_features.py`):**
  - Guards all ratios with positive floor denominators $\epsilon > 0$ (e.g., $\max(\text{duration}, 1.0)$, $\max(\text{offensive} + \text{defensive}, 1)$).
  - Clamps all derived features strictly to $[0, 1]$.
- **EWMA State Update (`capability.py`):**
  $$S_i(t) = \alpha_i X_i(t) + (1 - \alpha_i) S_i(t-1), \quad \alpha_i \in (0, 1]$$
  Default prior $S_i(0) = 0.5$ (neutral midpoint) so early cold-start updates do not assume extreme skill.
- **Confidence Estimation (`confidence.py`):**
  - Combines **effective observation count** $n_{\text{eff}}(t) = 1 + (1 - \alpha) n_{\text{eff}}(t-1)$ (bounded asymptotically by $1/\alpha$) via saturation $1 - \exp(-n_{\text{eff}} / \tau)$ and **prediction/observation consistency** $\exp(-\gamma \cdot \text{EMA}(|X_i(t) - S_i(t-1)|))$.
  - High telemetry surprise (e.g., sudden playstyle shift or noisy spike) lowers confidence temporarily rather than blindly overfitting.

### 2.2 Module B: Player Behavioural Modelling
- **Continuous Behavioural Vector (`behaviour.py`):**
  $$\mathbf{b}(t) = [b_{\text{agg}}, b_{\text{def}}, b_{\text{bal}}, b_{\text{eva}}, b_{\text{res}}] \in [0, 1]^5$$
  - `aggressive`: High offensive-action density and fast engagement tempo.
  - `defensive`: High block/parry/guard ratio and cautious pacing.
  - `balanced`: Low skew across offensive/defensive/evasive tendencies ($1 - \text{dispersion}$).
  - `evasive`: High dodge/reposition/kite ratio relative to direct trades.
  - `resource_conscious`: Conservative resource consumption relative to available pool.
  - Dimensions are **non-exclusive** (a player can be simultaneously aggressive and resource-conscious) and **decoupled from capability** $C(t)$.
- **Optional Clustering Interface:** Pluggable `BehaviourClusterer` supporting K-Means and Gaussian Mixture Models (GMM) fitted on multi-player telemetry vectors, evaluated empirically in Phase 3.

### 2.3 Module C: World-Context Modelling
- **Context Tuple:** $W(t) = [G, T, F, H]$
  - $G$: Geographical region (`northern_forest`, `rocky_mountains`, `ancient_ruins`, `village_outskirts`).
  - $T$: Terrain and environmental descriptors (`foliage_density`, `elevation_variance`, `chokepoint_factor`, `visibility`, `cover_density`).
  - $F$: Available enemy factions and allowed archetypes in $G$.
  - $H$: Ordered sequence of past encounter records (composition counts, region, outcome, timestamp).
- **Hard vs. Soft Constraints (`constraints.py`):**
  - **Hard constraints (binary reject):**
    1. Every archetype in $E$ must be permitted in $G$.
    2. Total enemy count $|E| \in [n_{\min}(G), n_{\max}(G)]$.
    3. Every archetype faction must belong to $G$'s active factions, and mixed compositions must satisfy cross-faction compatibility rules (unless explicitly marked allied/neutral).
    4. Sum of base difficulty weights must fall within $[D_{\min}(G), D_{\max}(G)]$ (when regional difficulty bounds are active).
    5. Per-archetype caps (e.g., at most 1 `commander` per ambient encounter).
  - **Soft contextual affinity $Q_c(E, W) \in [0, 1]$:** Measures how naturally the candidate's role/mobility profile fits terrain $T$ and faction cohesion.

### 2.4 Modules D & E & Core CAPER (Preview for Phase 2)
- Candidate space generated deterministically via bounded integer compositions over allowed archetypes.
- Multi-objective score:
  $$Q(E \mid \hat{P}, W, H) = \lambda_d(t) Q_d + \lambda_b(t) Q_b + \lambda_n(t) Q_n + \lambda_c(t) Q_c - \beta_{\text{risk}}(t)\,\sigma_{\hat{D}}(E, \hat{P}, W)$$
  where $\lambda_k(t)$ adapt smoothly as a function of player-model confidence $\boldsymbol{\kappa}(t)$ and history saturation.

---

## 3. Data Contracts & Invariants
1. All capability, behavioural, confidence, and objective sub-scores lie strictly in $[0.0, 1.0]$.
2. Zero division is structurally impossible across all telemetry feature functions.
3. Hard-constraint violation rate for all generated encounters MUST equal $0.0$.
4. Fixed random seeds guarantee bit-reproducible candidate generation, simulation runs, and experiments.
