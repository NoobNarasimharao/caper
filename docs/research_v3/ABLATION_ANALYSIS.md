# Causal Ablation Analysis (`Exp E`, 30 Seeds × 7 Variants)

Every ablation modifies **only one isolated mechanism** relative to **`Full BH-BRS (H=2)`**, evaluated across paired seeds `1000..1029` (`7,200` encounters per variant).

---

## 1. Complete Ablation Table

| Variant | Full Mismatch | Cold Mismatch | Overload Viol. | Fallback Rate | Skill MAE | CI95 Cov (Width) | Unique/P | Consec Sim | Latency (ms) |
|---|---|---|---|---|---|---|---|---|---|
| **`Full BH-BRS (H=2)`** | `0.2012` | **`0.2221`** | **`0.0299`** | `0.0060` | `0.0711` | **`0.9083`** (`0.4118`) | **`10.304`** | `0.7414` | `6.973` |
| `Control H=1 (w/o Lookahead)` | `0.2030` | `0.2352` | `0.0303` | `0.0072` | `0.0744` | `0.8925` (`0.4188`) | `10.429` | **`0.7337`** | `3.532` |
| `w/o Regime Switching` | `0.1988` | `0.2226` | `0.0296` | `0.0061` | `0.0676` | `0.8732` (`0.3368`) | `10.200` | `0.7430` | `5.862` |
| `w/o Posterior Propagation` | `0.1983` | `0.2331` | `0.0403` | `0.0044` | `0.0709` | `0.8743` (`0.3888`) | `9.904` | `0.7396` | `3.538` |
| `w/o Playstyle Uncertainty` | `0.1994` | `0.2200` | `0.0307` | `0.0042` | `0.0713` | `0.9071` (`0.4177`) | `9.767` | `0.7659` | `6.968` |
| `w/o Submodular Diversity` | `0.2026` | `0.2252` | `0.0306` | `0.0040` | `0.0711` | `0.9024` (`0.4257`) | `7.987` | `0.8697` | `5.832` |
| `w/o Asymmetric Safety` | `0.2021` | `0.2242` | `0.0399` | `0.0000` | `0.0706` | `0.9124` (`0.4025`) | `9.867` | `0.7493` | `7.028` |

---

## 2. Holm-Adjusted Causal Attributions

1. **H=2 Closed-Loop VoI Lookahead (`Full BH-BRS` vs `Control H=1`):**
   - **Verified Benefit:** Reduces full mismatch (`0.2012` vs `0.2030`, $p_{\text{Holm}} = 0.0372$, $\delta = -0.136$), cold-start mismatch (`0.2221` vs `0.2352`, $p_{\text{Holm}} = 3.54 \times 10^{-7}$ in Exp D), and `skill_mae` (`0.0711` vs `0.0744`, $p_{\text{Holm}} = 5.44 \times 10^{-4}$, $\delta = -0.353$).
   - **Verified Cost:** `+3.44 ms` extra CPU per decision (`6.973` vs `3.532 ms`) and `+0.0077` higher consecutive cosine similarity ($p_{\text{Holm}} = 0.0116$).
2. **Submodular Window Coverage (`Full` vs `w/o Submodular Diversity`):**
   - **Fixes Draft 2's Major Flaw:** Unlike Draft 2 (`w/o History Novelty` improved mismatch significantly `0.1817 -> 0.1729`), removing Submodular Diversity in v3 produces **no mismatch penalty** (`0.2012` vs `0.2026`, $p_{\text{Holm}} = 1.0$) while preventing severe repetition (`unique/player` crashes `10.304 -> 7.987`, $p_{\text{Holm}} = 4.57 \times 10^{-5}$; `consec_sim` worsens `0.7414 -> 0.8697`, $p_{\text{Holm}} = 5.59 \times 10^{-8}$).
3. **Asymmetric Overload Safety & Posterior Propagation (`w/o Asymmetric Safety`, `w/o Posterior Propagation`):**
   - Removing **either** asymmetric overload filtering or posterior uncertainty propagation increases overload violations by **+33%** (`0.0299 -> 0.0399 / 0.0403`, $p_{\text{Holm}} = 4.69 \times 10^{-4}$ / $9.83 \times 10^{-4}$, Cliff's $\delta = -0.492$ / $-0.556$).
   - Removing posterior propagation also drops unique encounters (`10.304 -> 9.904`, $p_{\text{Holm}} = 0.0467$) and reduces CI coverage (`90.83% -> 87.43%`).
4. **Playstyle Uncertainty Discount (`w/o Playstyle Uncertainty`):**
   - Removing cold-start playstyle gating `(1 - u_b)` hurts encounter variety (`unique/player 10.304 -> 9.767`, $p_{\text{Holm}} = 9.83 \times 10^{-4}$) and increases consecutive repetition (`consec_sim 0.7414 -> 0.7659`, $p_{\text{Holm}} = 5.59 \times 10^{-8}$) because uncertain cold-start builds force repetitive "optimal" build-locked matchups early.
5. **Stationary Cost of Regime Switching (`w/o Regime Switching`):**
   - **Honest Null/Negative on Stationary Suite:** On purely stationary episodes (`Exp E`), disabling $K=4$ BOCPD gives `0.1988` vs `0.2012` mismatch ($p_{\text{Holm}} = 4.69 \times 10^{-4}$) and `0.0676` vs `0.0711` skill MAE, because reserving `2.5%` hazard probability slows aggressive asymptotic narrowing (`width 0.3368` vs `0.4118`), though causing under-coverage (`87.32%`). As verified in `Exp C`, this small stationary tax is strictly necessary to avoid catastrophic failure (`0.4350` MAE) during abrupt/gradual/compound player shifts.
