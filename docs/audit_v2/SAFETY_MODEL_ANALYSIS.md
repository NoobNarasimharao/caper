# Probabilistic Safety Model Analysis: Audit of $R_{\text{tail}}(E)$ and $\mathcal{E}_{\text{safe}}(t)$

This document challenges every mathematical and empirical assumption of BRS-EC's probabilistic safety gate (`algorithm/generation/posterior_selector.py:137-182`).

---

## 1. Exact Mathematical Definition Currently Implemented

For each $E \in \mathcal{E}_{\text{valid}}(W_t)$, BRS-EC computes:
$$R_{\text{tail}}(E) = \sum_{m \in \mathcal{S}_t} \tilde{p}_t(g_m) \left[ 1 - \Phi\!\left(\frac{D^*_m + \delta_{\text{safe}} - \hat{D}_{E,m}}{\sqrt{\sigma_{\hat{D},E,m}^2 + \sigma_{\text{obs}}^2}}\right) + \Phi\!\left(\frac{D^*_m - \delta_{\text{safe}} - \hat{D}_{E,m}}{\sqrt{\sigma_{\hat{D},E,m}^2 + \sigma_{\text{obs}}^2}}\right) \right]$$
with $\delta_{\text{safe}} = 0.25$ and safe-set threshold $\mathcal{E}_{\text{safe}}(t) = \{E : R_{\text{tail}}(E) \le \alpha_{\text{safe}}\}$ ($\alpha_{\text{safe}} = 0.25$), falling back to the top-$3$ lowest-$R_{\text{tail}}$ candidates when $\mathcal{E}_{\text{safe}}(t) = \emptyset$.

---

## 2. Seven Critical Findings on the Safety Constraint

### 1. Is the probability correctly calculated?
- **Algebraically yes, statistically approximate.** Given $\mathcal{N}(\hat{D}_{E,m}, \sigma_{\hat{D},E,m}^2 + \sigma_{\text{obs}}^2)$ conditioned on $g_m$, the two-sided tail exceedance formula `1 - norm_cdf(hi_z) + norm_cdf(lo_z)` is algebraically exact.
- **However**, physical experienced difficulty $y_t^{\text{diff}}$ is bounded in $[0, 1]$ and **skewed/bimodal** near failure (due to the discontinuous `+0.25` `failure_bump`), NOT Gaussian! Furthermore, $\hat{D}$ is truncated to $[0, 1]$ without accounting for boundary truncation mass.

### 2. Is the predictive distribution calibrated?
- **No—it is over-conservative in closed loop.**
  - On 9 unseen test players, RF inter-tree std (`0.0477`) gives `88.89%` 95%-coverage (`RMSE = 0.0752`), so adding `obs_sigma = 0.09` pushes closed-loop `ci95_coverage` to **`99.96%`** (mean CI width `0.524`!).
  - Over-inflated total variance $\sigma_{\hat{D}}^2 + 0.09^2$ inflates $R_{\text{tail}}(E)$ artificially even when the encounter is well-aligned.

### 3. Are both posterior uncertainty and model uncertainty represented?
- **Yes.** Posterior uncertainty $\mathbf{p}_t(g_m)$ is integrated via the outer sum $\sum_{m \in \mathcal{S}_t} \tilde{p}_t(g_m)[\dots]$, and model uncertainty $\sigma_{\hat{D}, E, m}^2$ enters inside `tot_sig` alongside `obs_sigma^2`. This is structurally sound.

### 4. Is the threshold $\alpha_{\text{safe}} = 0.25, \delta_{\text{safe}} = 0.25$ empirically justified?
- **No—it fails catastrophically in practice.**
  Diagnostic inspection of `baseline_simulation_logs.csv` (seed 1000, 240 BRS-EC encounters) and direct region-by-skill probing (`posterior_selector.py`) reveals:
  - **Overall fallback rate (`tail_risk > 0.25`):** **`50.42%`** (over HALF of all encounters fail the constraint!).
  - **Cold-start fallback rate (steps 0–3):** **`65.62%`** (and **`100%` empty safe set** at step 0 across **all 4 regions**: `northern_forest` `0.395`, `rocky_mountains` `0.408`, `ancient_ruins` `0.371`, `village_outskirts` `0.282`).
  - **Steady-state fallback rate (steps $\ge 4$):** **`48.08%`**.
  - **High-skill player (`0.85`) in low-tier regions:** `northern_forest` yields `tail_risk = 0.962`, `village_outskirts` yields `0.618`.

### 5. Why does it fail >50% of the time? (Symmetric vs. Asymmetric Error!)
Because $R_{\text{tail}}$ measures **two-sided** $|D - D^*| > \delta_{\text{safe}}$, it treats **under-challenge** ($D < D^* - 0.25$, e.g., a high-skill player strolling through a starter village!) as an equally severe "safety violation" as **catastrophic overload** ($D > D^* + 0.25$, e.g., sending an overwhelming lethal squad to a novice!).
- In open-world RPGs, a low-tier zone *cannot* and *should not* spawn endgame lethality; mild under-challenge in starter zones is expected world-building, **not a safety breach**!
- Conflating under-challenge with overload causes `safe_pool_size` to collapse to `0` whenever region ceilings sit below $D^*(\theta_c)$ or when cold-start prior $\mathbf{p}_0$ spans $[0.05, 0.95]$.

### 6. Can the fallback itself violate the threshold?
- **Yes—routinely!** In `50.42%` of encounters in seed 1000, the selected encounter violates `R_tail <= 0.25` (up to `0.962` in `northern_forest`!). Moreover, at cold start, `top-3 min R_tail` artificially truncates the pool to 3 rigid compositions, suppressing diversity while still failing `R_tail <= 0.25`.

### 7. Is a deterministic conservative fallback needed, and how should safety be redesigned?
**Yes.** To make probabilistic safety scientifically truthful rather than an empty-set artifact:
1. **Asymmetric Overload Chance Constraint:** Replace symmetric $|D - D^*| > \delta$ with **one-sided overload risk**:
   $$R_{\text{over}}(E) = \sum_{m \in \mathcal{S}_t} \tilde{p}_t(g_m)\, \mathbb{P}\!\left(D > D^*(g_m, W_t) + \delta_{\text{over}} \;\middle|\; \mathcal{N}(\hat{D}_{E,m}, s_{E,m}^2)\right) \le \alpha_{\text{over}}.$$
   At cold start ($t=0$), an asymmetric overload bound guarantees a **non-empty** safe set (moderate/easy squads easily satisfy $R_{\text{over}} \le 0.15$) while strictly blocking lethal high-variance encounters (`elite`/`commander` spikes) until skill confidence grows!
2. **Deterministic Minimax-Overload Fallback:** If $\mathcal{E}_{\text{safe}} = \emptyset$ (e.g., even the easiest valid squad in `ancient_ruins` exceeds $D^* + \delta_{\text{over}}$ for a `0.15`-skill novice), fall back deterministically to the **lowest overload-risk** valid composition (`argmin R_over(E)` within tolerance) and explicitly log a `safety_fallback_triggered = True` flag rather than claiming a safety guarantee!
3. **Calibrated Residual Scale:** Replace ad-hoc `obs_sigma = 0.09` with **validation-calibrated conformal quantile / scale** ($\hat{s}_{E,m} = c_{\text{cal}} \sigma_{\hat{D},E,m}$ where $c_{\text{cal}}$ achieves empirical `95%` coverage on validation players).
