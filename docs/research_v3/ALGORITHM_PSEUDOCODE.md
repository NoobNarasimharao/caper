# Algorithm Pseudocode: `BH-BRS` (`caper-bhbrs-v0.3.0`)

```text
ALGORITHM BH-BRS: Calibrated Asymmetric-Safe Belief-Horizon Control
INPUTS:
  Region context W_t, recent encounter history H_t, candidate generator G_valid,
  EM-IRT calibrated surrogate M_v3 (mu_hat, s_cal), player belief state b_t,
  weights (w_d, w_b, w_n, w_c), overload threshold (delta_over, alpha_over),
  lookahead flag enable_lookahead, lookahead gain gamma_voi, top-M M_cand,
  Gauss-Hermite pairs {(z_s, omega_s)}_{s=1..3} = {(-sqrt(3), 1/6), (0, 2/3), (+sqrt(3), 1/6)}

PROCEDURE GenerateEncounter(W_t, H_t, b_t):
  1. E_valid <- CandidateGenerator(W_t)                  // Hard region/faction/cap rules
  2. b_vec <- b_t.behaviour_vector                        // From K-hyp Dirichlet-Multinomial filter
  3. (D_mat, S_rf, S_tot) <- CachedTable(M_v3, E_valid, b_vec, W_t, grid_c)
  4. p_t <- MarginalSkillPosterior(b_t)                   // sum_k exp(log_w_k) * p_k
  5. Target_vec <- clip(0.22 + 0.63 * grid_c, W_t.min_diff, W_t.max_diff)

  6. // Vectorized suitability and asymmetric overload exceedance risk
  7. Q_d <- exp(-(D_mat - Target_vec)^2 / (2 * (sigma_suit^2 + S_rf^2))) @ p_t
  8. R_over <- (1 - Phi((Target_vec + delta_over - D_mat) / S_tot)) @ p_t

  9. // Submodular sliding-window coverage diversity
 10. c_hist <- ExponentialCountVector(H_t, decay=0.65, window=8)
 11. For each E_i in E_valid:
       G_div[i] <- sum_a(sqrt(c_hist[a] + n_{i,a}) - sqrt(c_hist[a])) / sum_a(sqrt(n_{i,a}))
       Q_b[i]   <- BehaviouralSuitability(E_i, b_vec)
       Q_c[i]   <- ContextScore(E_i, W_t)
       U_0[i]   <- w_d*Q_d[i] + w_b*(1-u_b)*Q_b[i] + w_n*G_div[i] + w_c*Q_c[i] + 0.5*w_b*u_b

 12. // Asymmetric chance constraint & transparent minimax fallback
 13. SafeIdx <- {i : R_over[i] <= alpha_over}
 14. safe_pool_size <- |SafeIdx|
 15. rejected_unsafe_count <- |E_valid| - safe_pool_size
 16. If SafeIdx is empty:
       safety_fallback_triggered <- TRUE
       PoolIdx <- {i : R_over[i] <= min(R_over) + 0.025}
     Else:
       safety_fallback_triggered <- FALSE
       PoolIdx <- SafeIdx

 17. // Matched H=1 Control (BRS-EC-Cal) vs H=2 Blackwell VoI (BH-BRS)
 18. If NOT enable_lookahead or |PoolIdx| <= 1:
       VoI[i] <- 0.0 for all i
       E* <- argmax_{i in PoolIdx} (U_0[i], -R_over[i])
     Else:
       ScreenIdx <- TopM(PoolIdx, key = U_0[i] + 0.15*EpistemicStd(D_mat[i], p_t), M=M_cand)
       For each i in ScreenIdx:
         hist_next <- 0.65 * c_hist + count_vec(E_i)
         G_div_next <- SubmodularGainVec(E_valid, hist_next)
         V1_prior <- MaxSafeUtility(Q_d, Q_b, G_div_next, Q_c, R_over, alpha_over)
         EV1 <- 0.0
         For (z_s, omega_s) in QuadraturePairs:
           y_s <- clip(dot(p_t, D_mat[i]) + z_s * PredictiveStd(D_mat[i], S_tot[i], p_t), 0.01, 0.99)
           p_next <- SimulateSkillBOCPDUpdate(b_t.skill_hyps, y_s, D_mat[i], S_tot[i])
           (Q_d_next, R_over_next) <- ComputeQdAndOverload(D_mat, S_rf, S_tot, Target_vec, p_next)
           V1_branch <- MaxSafeUtility(Q_d_next, Q_b, G_div_next, Q_c, R_over_next, alpha_over)
           EV1 <- EV1 + omega_s * V1_branch
         VoI[i] <- max(0.0, EV1 - V1_prior)
       E* <- argmax_{i in ScreenIdx} (U_0[i] + gamma_voi * VoI[i], -R_over[i])

 19. RETURN (E*, R_over[E*], safe_pool_size, rejected_unsafe_count, safety_fallback_triggered, VoI[E*])

PROCEDURE ObserveTelemetryUpdate(b_t, E_t, W_t, telemetry_t):
  1. b_t.update_playstyle(telemetry_t)                    // K-hyp Dirichlet-Multinomial log update
  2. y_strain <- extract_observed_difficulty(telemetry_t) // Single composite physical strain in [0,1]
  3. (mu_grid, _, tot_sig_grid) <- M_v3.predict_batch_calibrated(E_t, grid_c, b_t.behaviour_vector, W_t)
  4. b_t.update_skill(y_strain, mu_grid, tot_sig_grid)    // Log-space K-hyp BOCPD + local tridiagonal drift
```
