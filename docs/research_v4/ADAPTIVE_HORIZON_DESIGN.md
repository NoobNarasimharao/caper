# Stage 3: Adaptive-Horizon Lookahead Design (`AdaptiveBhBrsEngine`)

**Source Implementation:** [adaptive_bh_brs.py](file:///E:/CAPER/algorithm/v4/adaptive_bh_brs.py)

## 1. Design Motivation

Phase 3 isolated the primary algorithmic benefit of `BH-BRS` (`H=2` closed-loop Blackwell VoI) against its matched `H=1` control (`BRS-EC-Cal`) in [experiment_summary_v3.json](file:///E:/CAPER/experiments/results_v3/experiment_summary_v3.json):
- Large **cold-start identification improvement**: Starter-zone Step-3 latent skill MAE dropped from `0.1048` (`H=1`) to `0.0417` (`H=2`), and overall cold-start mismatch dropped from `0.2352` to `0.2221`.
- Small **steady-state mismatch margin**: Overall 30-encounter difficulty mismatch shifted from `0.2030` (`H=1`) to `0.2012` (`H=2`).
- **Computational overhead**: Running `H=2` unconditionally at every encounter added `+7.04 ms` to `+7.81 ms` in 30-seed/microbenchmark runs (`5.229 ms -> 12.270 ms` in 30-seed simulation; `7.740 ms -> 15.554 ms` in 300-query microbenchmark).

Because `H=2` Value-of-Information (`VoI(E)`) vanishes once posterior skill uncertainty narrows in steady state, gating `H=2` activation dynamically avoids wasteful quadrature rollouts when $\mathbf{p}_t$ is already concentrated.

---

## 2. Candidate Adaptive-Horizon Policies Tested

Implemented uniformly inside `AdaptiveBhBrsEngine._should_activate_h2`:

1. **`always_h1`:** Matched `H=1` control ($\text{horizon}=1$ always).
2. **`always_h2`:** Original `BH-BRS` ($\text{horizon}=2$ always).
3. **`std_gated`:** Activates `H=2` iff posterior skill SD meets $\sigma_{\theta} \ge \tau_{\sigma}$. Dev sweep (`500..504`): $\tau_{\sigma} \in \{0.09, 0.11, 0.13, 0.15\}$.
4. **`entropy_gated`:** Activates `H=2` iff normalized grid Shannon entropy $H(\mathbf{p}_t) / \log G \ge \tau_H$. Dev sweep: $\tau_H \in \{0.66, 0.72, 0.78\}$.
5. **`info_gated`:** Activates `H=2` iff max pool epistemic difficulty spread $\max_{E \in \mathcal{S}} \sqrt{\text{Var}_\theta[\hat{\mu}(E,\theta)]} \ge \tau_{\text{ep}}$ OR recent regime-shift mass $P(r_t \le 1) \ge 0.20$. Dev sweep: $\tau_{\text{ep}} \in \{0.040, 0.055, 0.075\}$.
6. **`cold_or_shift_gated`:** Activates `H=2` iff player observation count $t < K_{\text{cold}}$ OR recent regime-shift mass $P(r_t \le 1) \ge 0.20$. Dev sweep: $K_{\text{cold}} \in \{4, 6\}$.

---

## 3. Freeze Selection Criteria (Pre-Registered Prior to 30-Seed Test Run)

A candidate qualifies for human-study **Condition C** freeze if and only if on the 30-seed test benchmark (`1000..1029`):
1. It retains $\ge 80\%$ of `Always H=2`'s Step-3 starter-zone identifiability gain over `Always H=1`.
2. Step-4 MAE stays within $+0.005$ of `Always H=2` (`0.0281`, preventing premature Step-4 shutoff).
3. Zero statistically or practically adverse regression in overall difficulty mismatch ($\le +0.002$) or overload violation rate ($\le +0.005$) relative to `Always H=2`.
4. Among qualifying candidates, select the one maximizing mean inference speed-up.
