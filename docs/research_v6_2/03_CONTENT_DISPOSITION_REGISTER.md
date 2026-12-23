# 03 — Content Disposition Register

| Original Location (P6.1) | Content Item | Classification | Action | Reason | Destination | Meaning Affected? |
|---|---|---|---|---|---|---|
| Abstract (p.1) | `K=4`, Student-$t$ df, Dirichlet, quadrature nodes, Holm families | Implementation / stat detail | `MOVE TO SUPPLEMENT` | Exceeded ToG 200-word limit | Sec. IV + Supp. A, D | No |
| Sec. I (p.1) | Repeated numerical results in contribution bullets | Repeated info | `CONDENSE` | Duplicated Abstract & Results | Results RQ1–RQ2 | No |
| Sec. IV (p.2–3) | `GroupKFold`, `player_id`, `preserve_anchor=True`, `scipy.integrate.quad` | Code identifier | `REWRITE` / `MOVE TO SUPPLEMENT` | Academic prose standard | Supp. A (Table S1) | No |
| Sec. IV (p.2–3) | Incorrect `gamma=0.25`, `M=5`, `W=5`, `h=0.045`, `drift=0.025`, fallback formula | Incorrect parameter | `REWRITE` | Aligned to verified source code | Sec. III–IV + Supp. A | **Yes — fixed errors** |
| Sec. V (p.3) | `8.88e-16`, `0.0669`, `0.0193`, `-0.125`, `-0.9491`, `0.5074` probes | Supplementary diagnostic | `MOVE TO SUPPLEMENT` | Excessive precision for main text | Supp. B & G | No |
| Sec. VI (p.3) | Seeds `42, 500–504, 1000–1029, 123, 3000–3029, 3100–3109` | Reproducibility detail | `MOVE TO SUPPLEMENT` | Cluttered Setup narrative | Supp. E | No |
| Sec. VII (p.4) | Cell-by-cell comparator diffs, Cliff's $\delta$, win counts, 126-test Holm | Supplementary stats | `MOVE TO SUPPLEMENT` | Improved RQ readability | Supp. D (Table S3) | No |
| Sec. VIII Fig. 2, 3, 4 | Ablation plot, generalization bar plot, sensitivity sweeps | Redundant/secondary visual | `MOVE TO SUPPLEMENT` | Duplicated Tables III–IV; kept CIs | Supp. F (Figs. S1–S3) | No |
| Sec. IX-B (p.5) | `fixed_h1` bug narrative & `/generate`, `/complete` endpoint names | Debugging / API detail | `MOVE TO SUPPLEMENT` | Not core scientific finding | Supp. I | No |
| Sec. X (p.7) | Roslyn, `csc.dll`, `ExitCode: 198`, license error | Software debug detail | `CONDENSE` / `MOVE TO SUPPLEMENT` | Replaced with concise validation sentence | Supp. I | No |
| Sec. X (p.7) | 3-arm Latin-square, `T=6`, `d_z=-2.10`, `N=48/36` power calc | Future-work detail | `MOVE TO SUPPLEMENT` | No human study completed yet | Supp. J (GEQ corrected) | **Yes — fixed GEQ** |
| Sec. XI (p.7) | Repeated list of caveats, dual activation rates, p95/p99 | Repeated info | `CONDENSE` | Kept concise 141-word synthesis | Main Conclusion | No |
| Author Bio (p.8 Full) | Single-author biography | Publication metadata | `MOVE TO SUPPLEMENT` / gate | Not required at initial review | `\ifcameraready` toggle | No |
