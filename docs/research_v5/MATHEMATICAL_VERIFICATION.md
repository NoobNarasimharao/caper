# Mathematical Verification Report (CAPER Phase 5)

**Scope:** Exact mathematical audit of CAPER `v0.1.0` (`CC-MOR`), `v0.2.0` (`BRS-EC`), `v0.3.0` (`BH-BRS` / `BRS-EC-Cal`), and `v0.4.0` (`Adaptive BH-BRS`) against source implementations.

---

## 1. Gauss-Hermite Numerical Quadrature (`H = 2` Lookahead)

### 1.1 Formulation & Implementation
- **Implemented nodes and weights** ([`selector_v3.py`](file:///E:/CAPER/algorithm/v3/selector_v3.py), [`adaptive_bh_brs.py`](file:///E:/CAPER/algorithm/v4/adaptive_bh_brs.py)):
  $$z_m \in \{-\sqrt{3},\, 0,\, +\sqrt{3}\}, \qquad w_m \in \left\{\frac{1}{6},\, \frac{2}{3},\, \frac{1}{6}\right\}$$
- **Hermite Convention Proof:** For a probabilists' standard normal expectation $\mathbb{E}_{Z\sim\mathcal{N}(0,1)}[g(Z)]$, the $n=3$ Gauss-Hermite rule uses roots of $He_3(z) = z^3 - 3z$, yielding nodes $z \in \{-\sqrt{3}, 0, +\sqrt{3}\}$ and weights $w = \{1/6, 2/3, 1/6\}$. (Physicists' $H_3(x)$ roots at $\pm\sqrt{3/2}$ require change of variables $z = \sqrt{2}x$ and weight normalization $\pi^{-1/2}$; the repository avoids convention mixing and implements exact probabilists' $(\pm\sqrt{3}, 0)$ directly.)
- **Predictive Mapping:** For candidate $a$ with posterior predictive mean $\mu_{\text{pred}}(a) = \sum_g p_t(g)\mu(a,g)$ and total predictive standard deviation $\sigma_{\text{pred}}(a) = \sqrt{\sum_g p_t(g)\sigma_{\text{tot}}^2(a,g) + \sum_g p_t(g)(\mu(a,g)-\mu_{\text{pred}}(a))^2}$, quadrature outcomes are clamped to observable strain bounds:
  $$y^{(m)}(a) = \mathrm{clip}\!\left(\mu_{\text{pred}}(a) + z_m\,\sigma_{\text{pred}}(a),\, 0.01,\, 0.99\right).$$
- **Exact Moment Verification:** Against `scipy.integrate.quad` on $Z \sim \mathcal{N}(0,1)$, analytical moments $k \in \{0,1,2,3,4,5\}$ agree to maximum absolute error $6.22 \times 10^{-15}$.

---

## 2. Bayesian Player Modelling & K-BOCPD

### 2.1 Latent Skill Grid Filtering with $K=4$ Bounded Run-Length Regimes
Let latent skill lie on discrete grid $\{c_1, \dots, c_G\} \subset [0.05, 0.95]$ with $G=31$, uniform prior $p_0(g)=1/G$, and run-length regimes $r \in \{0,1,2,3\}$:
1. **Prediction Step (Hazard + Local Drift):**
   - Changepoint hazard $h_t$: when `streak_hazard_temper=True` and `consecutive_matched_streak >= 2`, $h_t$ is tempered ($\times 0.45$); at cold start or prior to reset, base hazard `skill_hazard = 0.045`.
   - Regime transitions preserve anchor weight under `preserve_anchor=True` (floor `anchor_min_log_weight = -7.5` inside [`belief_v4.py`](file:///E:/CAPER/algorithm/v4/belief_v4.py)).
   - Tridiagonal local drift kernel `skill_local_drift = 0.025` is applied to stationary/continuing regimes **only when `observation_count > 0`** (bug fix verified in [`belief_v4.py`](file:///E:/CAPER/algorithm/v4/belief_v4.py) so hypothetical simulation at $t=0$ matches live updates).
2. **Observation Likelihood (Student-$t$, $\nu=4$):**
   For observed strain $y_t$, forward mean $\mu(a_t, g)$, and calibrated predictive variance $v(a_t, g) = \max(\sigma_{\text{tot}}^2(a_t, g), 10^{-4})$:
   $$\log \mathcal{L}(y_t \mid g) = -\frac{\nu+1}{2}\log\!\left(1 + \frac{(y_t - \mu(a_t, g))^2}{\nu\, v(a_t, g)}\right) - \frac{1}{2}\log v(a_t, g).$$
   Verified identical (up to additive normalization constant) to `scipy.stats.t.logpdf` with `df=4` and `scale=sqrt(v)`, and confirmed single-update (no double-counting in `simulate_cohort` or FastAPI `/outcome`).
3. **Playstyle Separation:**
   Playstyle vector $\mathbf{b}_t = (\text{agg}, \text{def}, \text{bal}, \text{eva}, \text{res})$ is estimated separately via discounted Dirichlet-Multinomial action counts (`gamma=0.92`, changepoint reset) and Beta resource discipline, decoupled from latent skill $\theta$. Note: forward surrogate conditioning uses point estimate $\hat{\mathbf{b}}_t$ rather than joint integration over $\mathbf{b}$ (residual coupling documented in [`SIMULATOR_GENERALIZATION_REPORT.md`](file:///E:/CAPER/docs/research_v5/SIMULATOR_GENERALIZATION_REPORT.md)).

---

## 3. Blackwell Value of Information vs. Heuristic Non-Negative EVSI

- **One-step Optimal Expected Utility:**
  $$V_1(\mathbf{p}) = \begin{cases} \max_{a \in \mathcal{S}(\mathbf{p})} Q_d(a; \mathbf{p}) & \text{if } \mathcal{S}(\mathbf{p}) \neq \emptyset, \\ \max_{a \in \mathcal{C}_r} \left[Q_d(a; \mathbf{p}) - 0.55\, R_{\text{over}}(a; \mathbf{p})\right] & \text{otherwise.} \end{cases}$$
- **Implemented Lookahead Bonus:** For candidate $a$, posterior $\mathbf{p}_{t+1}^{(m)}(a)$ under $y^{(m)}(a)$ yields:
  $$\mathrm{Bonus}(a) = \gamma\,\max\!\left(0,\; \sum_{m=1}^{3} w_m V_1(\mathbf{p}_{t+1}^{(m)}(a)) - V_1(\mathbf{p}_t)\right), \qquad \gamma = 0.25.$$
- **Critical Theoretical Finding:** Under a *fixed unconstrained* action set, $\max_{a} U(a;\mathbf{p})$ is convex in belief $\mathbf{p}$, guaranteeing non-negative Expected Value of Sample Information (EVSI) by Jensen's inequality / Blackwell sufficiency. However, because CAPER imposes **belief-dependent chance constraints** $\mathcal{S}(\mathbf{p}) = \{a : R_{\text{over}}(a;\mathbf{p}) \le 0.20\}$, $V_1(\mathbf{p})$ is **non-convex across feasibility boundaries**. Direct inspection in `northern_forest` ($\theta^*=0.25$) showed $\sum_m w_m V_1(\mathbf{p}_{t+1}^{(m)}) - V_1(\mathbf{p}_t) = -0.125$ (`-1/8`) at step 0 before `max(0, ...)` clipping.
- **Exact Terminology:** The objective is an **expected one-step lookahead suitability gain with non-negative clipping (approximate bounded-horizon EVSI proxy)**, NOT exact Blackwell informativeness, Shannon mutual information, or entropy reduction.
- **Control Parity Fix Verified:** [`selector_v3.py`](file:///E:/CAPER/algorithm/v3/selector_v3.py) and [`adaptive_bh_brs.py`](file:///E:/CAPER/algorithm/v4/adaptive_bh_brs.py) were patched so $H=1$ and $H=2$ score the **identical** candidate index pool (`pool_indices`), differing strictly in `lookahead_bonus`.

---

## 4. Chance Constraints & Fallback Behaviour

- **Implemented Inequality:** Assuming predictive normality $D \sim \mathcal{N}(\mu_{\text{pred}}, \sigma_{\text{pred}}^2)$ under current skill belief:
  $$R_{\text{over}}(a;\mathbf{p}_t) = \mathbb{P}(D > D^* + 0.25) = \frac{1}{2}\left[1 - \mathrm{erf}\!\left(\frac{D^* + 0.25 - \mu_{\text{pred}}(a)}{\sqrt{2}\,\sigma_{\text{pred}}(a)}\right)\right] \le 0.20.$$
- **Distinction:** $R_{\text{over}}$ is a **Gaussian-approximated model-predicted overload probability** (incorporating calibrated aleatoric + epistemic variance), whereas empirical overload rate measures observed simulator events $D_{\text{actual}} > D_{\text{true}}^* + 0.25$.
- **Fallback Auditing:** When $\mathcal{S}(\mathbf{p}_t) = \emptyset$, the selector sets `safety_fallback_triggered = True` and maximizes $Q_d(a) - 0.55\, R_{\text{over}}(a)$ plus context/diversity terms over $\mathcal{C}_r$. All Phase 5 benchmarks separately report `fallback_rate`, `fb_overload_rate`, and `non_fb_overload_rate`.

---

## 5. Diversity Function Classification

- **Implemented Function:** With discounted per-archetype historical usage $h_a^{(t)} = \sum_{\tau=1}^{W} 0.65^{\tau-1} \mathbb{I}[c_{a, t-\tau} > 0]$ (over window $W=5$), the marginal coverage gain of candidate counts $c_a$ is:
  $$S_{\text{div}}(a) = \frac{\sum_{a: c_a > 0} \left(\sqrt{h_a^{(t)} + 1} - \sqrt{h_a^{(t)}}\right)}{\sum_{a: c_a > 0} \sqrt{h_a^{(t)} + 1}} \quad \in [0, 1].$$
- **Mathematical Audit Verdict:**
  - The numerator potential $\Phi(\mathbf{h}) = \sum_a \sqrt{h_a}$ is monotone non-decreasing and exhibits diminishing returns ($\sqrt{h+1}-\sqrt{h}$ decreases strictly in $h \ge 0$).
  - However, $S_{\text{div}}$ normalizes by a candidate-dependent denominator and operates over sequential decayed history rather than maximizing a single static cardinality-constrained set function. Thus, classical Nemhauser-Wolsey-Fisher $(1-1/e)$ offline submodular approximation guarantees **do NOT formally apply**. Docstrings in [`selector_v3.py`](file:///E:/CAPER/algorithm/v3/selector_v3.py) and [`adaptive_bh_brs.py`](file:///E:/CAPER/algorithm/v4/adaptive_bh_brs.py) were corrected to **"normalized concave-coverage marginal diversity score."**
