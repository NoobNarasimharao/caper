# Mathematical Derivation: `BH-BRS` (`v0.3.0`)

This document derives every update, predictive integral, calibration factor, and Value-of-Information equation implemented in `algorithm/v3/`.

---

## 1. Cross-Fitted Unsupervised EM-IRT Derivation

Given observable beta-cohort tuples $\{(E_{i,t}, W_{i,t}, \hat{\mathbf{b}}_{i,t}, y_{i,t}^{\text{strain}})\}$ for training players $i \in \{1,\dots,N_{\text{tr}}\}$ with zero ground-truth $\theta_i^*$:

1. **Initialization ($r=0$):** For each player $i$, form observable efficiency statistic:
   $$z_i = \frac{1}{T_i}\sum_{t=1}^{T_i} \Big( D_0(E_{i,t}, W_{i,t}) + 0.30\,\mathbb{I}[\text{win}_{i,t}] - 0.65\,y_{i,t}^{\text{strain}} \Big),$$
   mapping empirical ranks $\text{rank}(z_i) \in \{0,\dots,N_{\text{tr}}-1\}$ uniformly onto $[0.16, 0.88]$ to satisfy latent ordinal orientation ($\theta$ increasing $\implies$ lower strain $y^{\text{strain}}$).
2. **M-Step ($r \ge 1$):** Partition training players into 5 disjoint player folds (`GroupKFold`). For each fold $f$, train Random Forest regressor $\hat{\mu}^{(-f)}_r(E, \hat{\theta}_i^{(r-1)}, \hat{\mathbf{b}}, W)$ solely on players outside fold $f$ (`zero in-sample overfitting of latent residuals`).
3. **E-Step ($r \ge 1$):** For player $i \in \text{fold } f$, compute unnormalized log posterior over discrete grid $\mathcal{G}$ using out-of-fold predictions $\hat{\mu}^{(-f)}_r$:
   $$\log p^{(r)}(\theta_i = g_m) = \text{const} + \sum_{t=1}^{T_i} \left[ -\frac{\nu+1}{2}\log\!\left(1 + \frac{(y_{i,t} - \hat{\mu}^{(-f)}_r(g_m))^2}{\nu s_{t,m}^2}\right) - \log s_{t,m} \right].$$
   Set $\tilde{\theta}_i = \sum_m g_m p^{(r)}(g_m)$ and enforce uniform rank identifiability $\hat{\theta}_i^{(r)} = 0.16 + 0.74 \cdot \frac{\text{rank}(\tilde{\theta}_i)}{N_{\text{tr}} - 1}$.

---

## 2. Split-Conformal Uncertainty Calibration

On $N_{\text{val}}$ held-out encounters from unseen validation players (`9` players):
- Decompose residual $r_j = |y_j - \hat{\mu}(x_j)|$ relative to raw tree spread $\hat{\sigma}_{\text{RF}}(x_j)$.
- Estimate irreducible noise floor from the low-variance half $\mathcal{V}_{\text{low}} = \{j : \hat{\sigma}_{\text{RF}}(x_j) \le \text{med}(\hat{\sigma}_{\text{RF}})\}$:
  $$\sigma_{\text{noise,cal}} = \min\!\left(0.085,\; \sqrt{\max\!\left(0.035^2,\; \frac{1}{|\mathcal{V}_{\text{low}}|}\sum_{j\in\mathcal{V}_{\text{low}}} r_j^2 - 0.5\overline{\sigma}_{\text{RF,low}}^2\right)}\right).$$
- Solve finite-sample scaling multiplier $c_{\text{cal}} \ge 0.6$ as the minimal grid value satisfying:
  $$\frac{1}{N_{\text{val}}}\sum_{j=1}^{N_{\text{val}}} \mathbb{I}\!\left[ |y_j - \hat{\mu}(x_j)| \le 1.96 \sqrt{(c_{\text{cal}}\hat{\sigma}_{\text{RF}}(x_j))^2 + \sigma_{\text{noise,cal}}^2} \right] \ge \min\!\left(0.98,\; 0.95\,\frac{N_{\text{val}}+1}{N_{\text{val}}}\right).$$

---

## 3. Exact Log-Space $K$-Hypothesis BOCPD Filter

Let active skill hypotheses at step $t-1$ be $\{(r_k, \log w_k, \mathbf{p}_k)\}_{k=1}^K$ with $\sum_k \exp(\log w_k) = 1$.

1. **Local Tridiagonal Transition Kernel ($\mathbf{T}_\epsilon$):**
   $$(\mathbf{T}_\epsilon \mathbf{p})_m = (1 - \epsilon) p_m + \frac{\epsilon}{2} p_{m-1} + \frac{\epsilon}{2} p_{m+1},$$
   with reflective boundaries ($p_0$ and $p_G$ absorb edge flow so $\mathbf{1}^\top (\mathbf{T}_\epsilon \mathbf{p}) = 1$ identically).
2. **Hypothesis Expansion ($K + 1$ Candidates):**
   - Changepoint hypothesis $r'=0$: $\mathbf{p}'_{\text{pred},0} = \mathbf{p}_0$ (uniform), log prior weight $\log h_0$.
   - Continuing hypothesis $k \to k'$ ($r' = r_k + 1$): $\mathbf{p}'_{\text{pred},k} = \mathbf{T}_\epsilon \mathbf{p}_k$, log prior weight $\log(1 - h_0) + \log w_k$.
3. **Evidence & Log-Posterior Update:** Given Student-$t$ log-likelihood $\log \ell_m = -\frac{\nu+1}{2}\log(1 + \frac{(y_t - \hat{\mu}_m)^2}{\nu \hat{s}_m^2}) - \log \hat{s}_m$:
   $$\log Z_j = \text{logsumexp}_m\big(\log p'_{\text{pred},j}(m) + \log \ell_m\big), \qquad \log \tilde{w}_j = \log w_{\text{prior},j} + \log Z_j,$$
   $$\mathbf{p}^{\text{post}}_j = \exp\big(\log \mathbf{p}'_{\text{pred},j} + \log \boldsymbol{\ell} - \log Z_j\big).$$
4. **Top-$K$ Pruning & Renormalization:** Sort candidates by $\log \tilde{w}_j$, retain top $K_{\max}=4$, subtract $\text{logsumexp}(\log \tilde{w}_{1:K_{\max}})$. Total regime-shift mass: $P(\text{recent shift}_t) = \sum_{k : r_{t,k} \le 1} w_{t,k}$.

The parallel playstyle filter executes the identical $K$-hypothesis recursion substituting exact Dirichlet-Multinomial log marginal likelihood $\log P(\mathbf{c}_t \mid \gamma \boldsymbol{\alpha}_{t-1,k})$ in place of Student-$t$ quadrature.

---

## 4. Asymmetric Overload Risk & Non-Negative Blackwell VoI

1. **Marginal Overload Exceedance Risk:**
   $$R_{\text{over}}(E) = \sum_{m=1}^G p_t(g_m) \left[1 - \Phi\!\left(\frac{\text{clip}(0.22+0.63 g_m, D_{\min}, D_{\max}) + \delta_{\text{over}} - \hat{D}_{E,m}}{\hat{s}_{E,m}}\right)\right].$$
2. **Posterior-Predictive Observation Quadrature (3-Point Gauss-Hermite):**
   By law of total variance across discrete grid $\mathbf{p}_t$:
   $$\mu_y(E) = \sum_{m=1}^G p_t(g_m)\hat{D}_{E,m}, \qquad \sigma_y^2(E) = \sum_{m=1}^G p_t(g_m)\Big[ (\hat{D}_{E,m} - \mu_y(E))^2 + \hat{s}_{E,m}^2 \Big].$$
   Quadrature outcomes $y^{(s)} = \text{clip}(\mu_y + z_s \sigma_y, 0.01, 0.99)$ with $z_s \in \{-\sqrt{3}, 0, +\sqrt{3}\}$ and weights $\omega_s \in \{\frac{1}{6}, \frac{2}{3}, \frac{1}{6}\}$ satisfy $\sum \omega_s z_s^r = \mathbb{E}_{Z\sim\mathcal{N}(0,1)}[Z^r]$ for $r \in \{0,1,2,3,4,5\}$.
3. **Blackwell Value-of-Information Theorem Justification:**
   Holding step-$t+1$ history $\mathcal{H}_{t+1} = \mathcal{H}_t \cup \{E\}$ fixed across prior $\mathbf{p}_t$ and posterior branches $\mathbf{p}_{t+1}^{(s)}$, since $\mathbb{E}_{y}[\mathbf{p}_{t+1}^{(y)}] = \mathbf{p}_t$ and $V_1(\mathbf{p}) = \max_{E' \in \mathcal{S}_t} \mathbf{p}^\top \mathbf{u}(E')$ is a pointwise maximum of linear functions (hence convex in belief $\mathbf{p}$ on fixed constraint sets), Jensen's inequality gives:
   $$\mathbb{E}_y[V_1(\mathbf{p}_{t+1}^{(y)} \mid \mathcal{H}_{t+1})] \ge V_1(\mathbf{p}_t \mid \mathcal{H}_{t+1}) \implies \text{VoI}(E) \ge 0.$$
   (Clipped at $0$ for quadrature / constraint-boundary discretization robustness.)
