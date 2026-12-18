# Research Dashboard Human Study Guide

**Source Implementation:** [HumanStudyTab.jsx](file:///E:/CAPER/dashboard/caper-dashboard/src/HumanStudyTab.jsx), wired into [App.jsx](file:///E:/CAPER/dashboard/caper-dashboard/src/App.jsx) (`vite build` verified cleanly in `3.80s`).

---

## Included Sub-Views (`Human Study` Tab)

1. **Study Overview:** Displays active collection gate (`formal_collection_enabled`), recruitment target (`36` formal / `8` pilot), completed/active/withdrawn counts, protocol deviations, and balanced 6-order Latin-square distribution (`ABC..CBA`).
2. **Participant Session Viewer:** Researcher-key-protected inspector showing anonymous `P-XXXXXXXX` IDs, assigned order, block-by-block assigned algorithms, full encounter timeline (`strain`, self-rating, `overload_flag`, `H=1|2`, split server/`client_rtt_ms`), and questionnaire status.
3. **Algorithm Comparison:** Side-by-side Condition A (`Continuous DDA`), Condition B (`BRS-EC-Cal`), and Condition C (`Adaptive BH-BRS`) metrics (completion rate, overload, cold-start overload, strain, unique squads, H=2 activation rate, latency). Automatically enforces blinding lock when `hide_comparative_outcomes=True` on active `formal` data, and **intentionally omits unobservable human latent skill MAE**.
4. **Bayesian Player Modelling:** Displays per-step posterior mean $\pm$ SD, 95% credible interval bounds/width, normalized posterior entropy, and regime-shift probability $P(r_t \le 1)$.
5. **Research Data Export:** Strictly tier-segregated (`pilot`, `formal`, or `automated_test`) CSV & JSON downloads covering `encounters`, `questionnaires`, `sessions`, and `manifest` while excluding `consent_records`.
