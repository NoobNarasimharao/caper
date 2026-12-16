# Remaining Scientific & Engineering Limitations (`v3`)

Full transparency requires explicitly documenting every remaining limitation verified in Phase 3:

1. **Synthetic Combat Validation Only (Zero Live Human Player Study):**
   - Although the simulator (`ProbabilisticOutcomeModel` and `DecoupledOutcomeModelV3`) models encounter outcomes mechanistically from enemy stats, role interactions, and terrain physics without reading CAPER objective scores, all evaluations use synthetic player profiles (`A–H` and `Unseen 1–6`). `satisfaction_proxy` and `true_ideal_difficulty` remain synthetic proxies—not human enjoyment measurements.

2. **Latent Scale Gap Under Unsupervised EM-IRT vs. Oracle Labels on Seen Profiles (`Exp D`):**
   - Removing oracle `true_skill` labels cleanly eliminated circularity, but introduced a small ordinal latent-scale mismatch (`skill_mae`: `0.0711` vs oracle-trained `BRS-EC v0.2`'s `0.0454`; full mismatch: `0.2012` vs `0.1830`). Even though `BH-BRS` beats oracle-trained `BRS-EC` on unseen decoupled profiles (`0.2326` vs `0.2338`, `skill_mae 0.0702` vs `0.0904`), pure 1D unsupervised IRT inherently identifies ability up to smooth monotone rescaling relative to arbitrary ground-truth units.

3. **Closed-Loop 95% Credible Coverage (~`90.8%` vs. Nominal `95%` on Original Sim):**
   - Eliminating Draft 2's `5%`/step uniform diffusion floor reduced 95% CI width from `0.5279` (`99.96%` coverage) to `0.4118` (`90.83%` coverage on `orig_sim`, `92.22%` on `decoupled`, `97.36%` on unseen cohort). On low-skill offensive/balanced edge cases under unsupervised EM-IRT (`~0.03` grid step), posterior contraction slightly under-covers the nominal `95%` target by ~`4%`.

4. **Two-Step Consecutive Outlier Sensitivity (`Exp C`):**
   - Under a `two_step_noise_streak` (`steps 10..11` extreme negative shocks), $K=4$ BOCPD (`post_spike_transient_mae = 0.1007`) adapts toward a shift before recovering back, temporarily scoring slightly higher error than `No Switch` (`0.0700`). A 1-step outlier (`single_outlier`) is absorbed cleanly (`0.0680`).

5. **Unseen Content Expansions Without Surrogate Retraining (`Exp F`):**
   - When adding brand-new enemy archetypes (`pyromancer`, `warden`) and regions (`frostpeak_citadel`) with **zero** fitted surrogate (`ml_model_v3=None`), the linear heuristic variance assumption (`0.085`) under-covers true uncertainty (`66.17%` CI95) and allows `10.83%` overload violations vs `5.17%` in Draft 2. New archetype expansions require pre-launch EM-IRT beta calibration before production gating.

6. **Unity C# Client Telemetry Scope:**
   - Existing Unity C# scripts (`CaperClient.cs`) remain backward-compatible with `caper-bhbrs-v0.3.0` JSON responses, verified by FastAPI integration tests and `caper.db` legacy replay. However, live Unity editor runtime execution was not re-launched in Phase 3, and client-side HTTP RTT logging in `CaperClient.cs` remains future work.
