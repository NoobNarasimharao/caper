import type { BehaviourVector, EncounterTelemetry } from '../types';
import { clamp01 } from './math';

/** Exact port of extract_observed_difficulty from algorithm/player_model/telemetry_features.py. */
export function extractObservedDifficulty(telemetry: EncounterTelemetry, failureBump = 0.25): number {
  const hpLossFrac = clamp01(telemetry.damage_received / Math.max(telemetry.player_max_health, 1.0));
  const resRatio =
    telemetry.resources_available <= 1e-6
      ? 0.5
      : clamp01(telemetry.resources_consumed / telemetry.resources_available);
  const durFrac = clamp01(telemetry.combat_duration_sec / 65.0);
  const completedClean = telemetry.completed && telemetry.player_survived && !telemetry.abandoned;
  const failTerm = completedClean ? 0.0 : failureBump;
  return clamp01(0.42 * hpLossFrac + 0.28 * resRatio + 0.25 * durFrac + failTerm);
}

/** Exact port of extract_behaviour_features from algorithm/player_model/telemetry_features.py. */
export function extractBehaviourFeatures(
  telemetry: EncounterTelemetry,
  expectedActionRateHz = 0.8
): BehaviourVector {
  const safeDuration = Math.max(telemetry.combat_duration_sec, 1.0);
  const safeExpectedRate = Math.max(expectedActionRateHz, 0.1);
  const totalActions =
    telemetry.offensive_actions + telemetry.defensive_actions + telemetry.evasive_actions;

  let offShare = 1 / 3;
  let defShare = 1 / 3;
  let evaShare = 1 / 3;
  let hasActions = false;
  if (totalActions > 0) {
    offShare = telemetry.offensive_actions / totalActions;
    defShare = telemetry.defensive_actions / totalActions;
    evaShare = telemetry.evasive_actions / totalActions;
    hasActions = true;
  }

  const offTempo = clamp01(telemetry.offensive_actions / safeDuration / safeExpectedRate);
  const evaTempo = clamp01(telemetry.evasive_actions / safeDuration / (0.6 * safeExpectedRate));
  const mitDenom = telemetry.damage_mitigated + telemetry.damage_received;
  const mitShare = mitDenom > 1e-6 ? telemetry.damage_mitigated / mitDenom : defShare;

  const aggressive = hasActions ? clamp01(0.65 * offShare + 0.35 * offTempo) : 0.0;
  const defensive = hasActions ? clamp01(0.7 * defShare + 0.3 * mitShare) : 0.0;
  const evasive = hasActions ? clamp01(0.75 * evaShare + 0.25 * evaTempo) : 0.0;

  let balanced = 0.5;
  if (hasActions) {
    const m = 1 / 3;
    const variance = ((offShare - m) ** 2 + (defShare - m) ** 2 + (evaShare - m) ** 2) / 3.0;
    const maxStd = Math.SQRT2 / 3.0;
    balanced = clamp01(1.0 - Math.sqrt(variance) / maxStd);
  }

  const resource_conscious =
    telemetry.resources_available <= 1e-6
      ? 0.5
      : clamp01(1.0 - telemetry.resources_consumed / telemetry.resources_available);

  return { aggressive, defensive, balanced, evasive, resource_conscious };
}
