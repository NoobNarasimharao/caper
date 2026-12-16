# Regime-Switching Analysis: BRS-EC vs. Bayesian Online Changepoint Detection (BOCPD)

This document critically evaluates BRS-EC's Bayes-factor regime-switching mechanism against **Bayesian Online Changepoint Detection (BOCPD)** (Adams & MacKay 2007, arXiv:0710.3742) and **Interacting Multiple Model (IMM)** filtering (Blom & Bar-Shalom 1988, `10.1109/9.1299`).

---

## 1. Structural Comparison: BRS-EC Switching vs. Exact BOCPD

| Property | Exact BOCPD (Adams & MacKay 2007) | BRS-EC Switching (`bayesian_belief.py`) |
|---|---|---|
| **Latent State** | Run-length posterior $P(r_t \mid y_{1:t})$ over all $r_t \in \{0, \dots, t\}$ + per-run-length parameter posterior $P(\theta \mid r_t, y_{t-r_t+1:t})$ | Single compressed parameter posterior $\mathbf{p}_t(\theta_c)$ + 1-step scalar mixture weight $h_c(t)$ |
| **Transition Model** | $P(r_t = 0 \mid r_{t-1}) = H(r_{t-1})$, $P(r_t = r_{t-1}+1 \mid r_{t-1}) = 1 - H(r_{t-1})$ | $p_{t\|t-1} = (1-h_c(t))[(1-\eta_c)\mathbf{p}_{t-1} + \eta_c \mathbf{p}_0] + h_c(t)\mathbf{p}_0$ |
| **Memory After Outlier** | Keeps **both** $r_t = 0$ (reset) and $r_t = r_{t-1}+1$ (continue) hypotheses alive in parallel; if $t+1$ returns to normal, prior run-length immediately recovers without losing history | **Irreversible collapse:** Once $h_c(t)$ mixes $\mathbf{p}_{t-1}$ with $\mathbf{p}_0$, $(1 - (1-h_c(t))(1-\eta_c))$ of the pre-spike evidence is permanently erased |
| **Stationary Sharpness** | As $r_t \to \infty$, parameter posterior contracts at full $O(1/\sqrt{t})$ rate without artificial uniform flattening | Injects $\ge h_{0,c} + \eta_c \approx 5\%$ uniform mass **every single encounter**, imposing a permanent variance floor (`mean skill_std = 0.1337` in 30-seed runs!) |
| **Originality** | Foundational general change-point algorithm | Simplified 2-component (stay/reset) approximation of BOCPD / IMM |

---

## 2. Stress-Case Behavior Evaluation

### A. False-Positive Switches (Noisy Outliers / Transient Slumps)
- **Single Outlier:** Verified in Probe 2 (`skilled_slump` step 5: `skill 0.82 -> 0.28` for 1 encounter). Student-$t$ ($\nu=4$) keeps `h_c = 0.035` (`skill_mean: 0.720 -> 0.674`), avoiding false reset on 1 encounter.
- **2–3 Consecutive Noisy Encounters (`sigma = 0.24`):** Because `Z_stay` is evaluated under $\mathbf{p}_{t-1}$, 2 consecutive extreme residuals raise $h_c(t)$ sharply, permanently flattening $\mathbf{p}_t$ toward uniform $\mathbf{p}_0$. In contrast, a multi-hypothesis run-length bank (e.g., retaining $K_{\text{run}} = 4$ active hypotheses) preserves the prior hypothesis in case the streak was transient noise.

### B. False-Negative Switches (Gradual Drift & Moderate Shifts)
- **Abrupt Large Skill Drop (`0.84 -> 0.26`):** Verified in Experiment 4 (`experiment_summary.json:1020-1027`): `BRS-EC` achieves `0.0622` post-shift skill MAE (`0.0293` by step 18) vs. `0.3880` for stationary Bayes (`h_0 = 0`), proving Bayes-factor switching works strongly on **large abrupt jumps**.
- **Gradual Drift (e.g., `-0.02` skill/step) or Moderate Shift (`0.75 -> 0.55`):** Under a moderate shift within `2 * s_{t,m}`, `Z_stay` remains comparable to `Z_reset`, so `h_c(t)` stays near `0.03–0.08`; recovery relies mainly on diffusion `eta_c = 0.02`, lagging by 6–10 steps.
- **Playstyle-Side False Negatives Under Low Action Counts:** Because Dirichlet-Multinomial log-Bayes factor scales with $N_a = a_o + a_d + a_e$, short encounters ($N_a \approx 5$) provide weak likelihood separation between $\boldsymbol{\alpha}_{t-1}$ and $\boldsymbol{\alpha}_0$, delaying $h_b(t)$ detection until a longer encounter occurs.

### C. Simultaneous vs. Isolated Skill & Playstyle Shifts
- **Playstyle-Only Shift (`agg -> def`, fixed skill):** Verified across 30 seeds (`experiment_summary.json:855-1018`): `brs_style_confidence` drops `0.625 -> 0.362` at step 12 while `brs_skill_mae` stays `0.058–0.062`, proving clean isolation.
- **Simultaneous Skill + Playstyle Shift:** Note a subtle dependency: `update_playstyle` executes **before** `update_skill` (`brs_ec.py:217-244`), passing the newly updated $\hat{\mathbf{b}}_t$ into $\hat{D}(E_t, g_m, \hat{\mathbf{b}}_t, W_t)$. If $\boldsymbol{\alpha}_t$ has only partially adapted at step $t$ (due to `(1-h_b)*0.85*alpha_{t-1}`), the residual mismatch in $\hat{\mathbf{b}}_t$ propagates small bias into $y_t - \mu_{t,m}$ during skill inversion.

### D. Repeated Switching & Information Loss
- If a player alternates playstyles every 4–5 encounters (e.g., switching between melee shield and bow/dodge builds across regions), BRS-EC **discards** old build knowledge every time $h_b \to 1$, forcing cold-start re-learning of the previously seen build each time!
- A **Hierarchical / Mixture-of-Regimes Memory (or Run-Length + Sticky Prototype Bank)**—retaining a small bank of $R$ recently observed player modes rather than resetting purely to an uninformative uniform $\mathbf{p}_0 / \boldsymbol{\alpha}_0$—would eliminate re-learning loss under repeated build switching and preserve an original algorithmic contribution beyond textbook 1-step reset.

---

## 3. Verdict on Regime-Switching Originality

BRS-EC's current regime switching is a **clean 2-hypothesis specialization of Adams & MacKay (2007) BOCPD and Blom & Bar-Shalom (1988) IMM**, NOT a new change-point theory. Its two main technical limitations—(1) steady-state uniform diffusion floor preventing tight posterior contraction, and (2) irreversible information loss under transient noise or repeated build switching—can be fixed by replacing 1-step uniform resets with a **bounded run-length / sticky-mode IMM posterior**.
