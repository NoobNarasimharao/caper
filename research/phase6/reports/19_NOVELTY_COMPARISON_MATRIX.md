# CAPER Phase 6 — Novelty Comparison Matrix

**Strongest Evidence-Supported Classification:** **A novel combination of existing methods with an application-specific methodological & empirical evaluation study** (NOT a new foundational statistical algorithm, and NOT claiming "first-ever", "state-of-the-art", or "unprecedented").

| Capability / Property | Hunicke (2005) | Kozma et al. (2021) | González-Duque et al. (2021) | Warm D-LinUCB / FBCA | CAPER Adaptive BH-BRS v0.4.0 |
|---|---|---|---|---|---|
| Valid compositional constraints | No | Yes | No | Via pool | Yes |
| Non-oracle latent skill inference | No | No | Yes (GP/IRT) | Implicit | Yes (EM-IRT + Student-$t$ grid) |
| Non-stationary changepoint filter | Reactive | No | No | Discounting | Yes ($K{=}4$ BOCPD) |
| Asymmetric overload chance constraint | No | No | No | No | Yes ($\alpha=0.20$) |
| Active cold-start $H{=}2$ lookahead | No | No | Active acquisition | UCB/TS | Yes (gated EVSI proxy) |
| Adaptive horizon gating (`13.8%` $H{=}2$) | N/A | N/A | No | N/A | Yes |
| Sub-5 ms core CPU decision latency | Yes | Yes | Varies | Yes | Yes (`4.28 ms`) |
| Honest failure-mode characterization | N/A | Limited | Limited | N/A | Yes (jumps, Frostpeak, skew) |
| Live human playtest validation | Limited | Limited | Yes (external) | N/A | **No (simulation-only)** |

**Removed / Prohibited Claims:** Any wording implying "first-ever", "state-of-the-art", global Blackwell monotonicity, $(1{-}1/e)$ submodular optimality, or completed human validation is strictly excluded from the Phase 6 manuscript.
