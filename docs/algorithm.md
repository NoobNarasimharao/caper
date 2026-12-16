# CAPER Algorithm Specification (CC-MOR)

## 1. Mathematical Formulation

### 1.1 Player Capability & Behavioural State
- Capability vector:
  $$P(t) = [C(t), A(t), D(t), R(t)] \in [0,1]^4$$
  updated via per-dimension EWMA:
  $$S_i(t) = \alpha_i X_i(t) + (1 - \alpha_i) S_i(t-1)$$
- Continuous behavioural vector:
  $$\mathbf{b}(t) = [b_{\text{agg}}, b_{\text{def}}, b_{\text{bal}}, b_{\text{eva}}, b_{\text{res}}] \in [0,1]^5$$
  tracked independently of $C(t)$.

### 1.2 Epistemic Confidence & Shift Attenuation
For each dimension $i$:
$$v_i(t) = \alpha_v |X_i(t) - S_i(t-1)| + (1 - \alpha_v) v_i(t-1)$$
$$n_{\text{eff}, i}(t) = 1 + (1 - \delta_{\text{ev}})\exp(-\psi |X_i(t) - S_i(t-1)|)\, n_{\text{eff}, i}(t-1)$$
$$\kappa_i(t) = \left(1 - \exp\!\left(-\frac{n_{\text{eff}, i}(t)}{\tau}\right)\right)\exp(-\gamma v_i(t)) \in [0,1]$$

### 1.3 Confidence-Gated Shrinkage
$$\tilde{P}_i(t) = \kappa_i(t) P_i(t) + (1 - \kappa_i(t)) P_{0,i}(W)$$
where $P_{0,C}(W)$ defaults to the region's `default_prior_difficulty`.

### 1.4 Multi-Objective Selection with Adaptive Simplex Weights & Risk Bound
Given valid candidate $E \in \mathcal{E}_{\text{valid}}(W)$:
$$Q(E) = \lambda_d(t) Q_d(E) + \lambda_b(t) Q_b(E) + \lambda_n(t) Q_n(E) + \lambda_c(t) Q_c(E) - \beta(t)\, \sigma_{\hat{D}}(E, \tilde{P}, W)$$
where:
- $Q_d(E) = \exp\!\left(-\frac{(\hat{D}(E,\tilde{P},W) - D^*(W,\tilde{P}))^2}{2\sigma_{\text{tol}}^2}\right)$
- $Q_b(E) \in [0,1]$ measures complementary tactical engagement across $\mathbf{b}(t)$
- $Q_n(E) = 1 - \text{clip}(0.65\,\bar{s}_{\text{decay}}(E,H) + 0.35\,s_{\max}(E,H) + p_{\text{seq}}(E,H))$
- $Q_c(E) \in [0,1]$ measures ecological/terrain affinity within $W$
- $\beta(t) = \beta_{\max}(1 - \bar{\kappa}_c(t))$ penalizes high-uncertainty compositions when confidence is low.

## 2. 15-Step Execution Pipeline
Implemented in `CaperEngine.generate_encounter()` and `record_outcome_and_update()`:
1. Receive `PlayerProfile`, `WorldContext`, and `history`.
2. Generate constrained candidate compositions (`CandidateGenerator`).
3. Reject hard-constraint violations (`CompositionConstraintEngine`) and log reasons.
4. Compute capability/behavioural confidence and apply prior shrinkage.
5. Compute adaptive simplex weights $\boldsymbol{\lambda}(t)$ and risk penalty $\beta(t)$.
6. Predict difficulty $\hat{D}$ and uncertainty $\sigma_{\hat{D}}$, evaluate $Q_d, Q_b, Q_n, Q_c$.
7. Rank candidates and select $E^*$ (`EncounterSelector`) with deterministic tie-breaking.
8. Return `GeneratedEncounter` with full explainability trace; update player profile & history on completion.
