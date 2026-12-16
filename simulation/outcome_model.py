"""Independent probabilistic combat outcome model for encounter simulation.

Crucially, this outcome model simulates combat exchanges from physical enemy stats,
terrain physics, role-matchup mechanics, and latent player parameters rather than
reading any generator's objective scores, ensuring non-circular evaluation.
"""

from __future__ import annotations

from dataclasses import dataclass
import math
import random

from algorithm.generation.archetypes import ArchetypeLibrary
from algorithm.generation.composition import EncounterComposition
from algorithm.player_model.telemetry_features import EncounterTelemetry
from algorithm.world_model.context import WorldContext
from simulation.player_agents import SyntheticPlayerAgent


def _clamp(val: float, lo: float, hi: float) -> float:
    return max(lo, min(hi, float(val)))


@dataclass(frozen=True)
class SimulatedOutcome:
    """Outputs of simulating a single combat encounter."""

    telemetry: EncounterTelemetry
    actual_experienced_difficulty: float
    true_ideal_difficulty: float
    global_ideal_difficulty: float
    synthetic_satisfaction_proxy: float
    tactical_engagement_proxy: float
    effective_enemy_power: float


class ProbabilisticOutcomeModel:
    """Mechanistic combat exchange simulator generating realistic telemetry."""

    def __init__(
        self,
        library: ArchetypeLibrary,
        count_pressure_slope: float = 0.16,
        failure_bump: float = 0.25,
    ) -> None:
        self.library = library
        self.count_pressure_slope = count_pressure_slope
        self.failure_bump = failure_bump

    def simulate(
        self,
        encounter_id: str,
        composition: EncounterComposition,
        agent: SyntheticPlayerAgent,
        context: WorldContext,
        seed: int | None = None,
        predicted_difficulty_hint: float = 0.5,
    ) -> SimulatedOutcome:
        rng = random.Random(seed)
        p = agent.current_params
        terrain = context.terrain

        # 1. Compute physical enemy threat & role counts from archetype stats + terrain.
        total_hp = 0.0
        total_dps = 0.0
        flank_pressure = 0.0
        commander_buff = 1.0
        scout_cnt = 0
        guard_cnt = 0
        elite_cnt = 0
        cmd_cnt = 0

        for arch_id, count in composition.counts.items():
            arch = self.library.get(arch_id)
            total_hp += arch.max_health * count
            total_dps += arch.attack_damage * count * (0.50 + 0.18 * arch.movement_speed / 4.0)
            role = arch.combat_role.lower()
            if "flank" in role or "scout" in role or "skirmish" in role:
                scout_cnt += count
                flank_pressure += 0.14 * count * (0.55 + 0.45 * terrain.foliage_density)
            elif "guard" in role or "frontline" in role:
                guard_cnt += count
            elif "tank" in role or "heavy" in role or "elite" in role:
                elite_cnt += count
            elif "commander" in role or "leader" in role:
                cmd_cnt += count
                commander_buff += 0.20 * count

        total_n = max(1, composition.total_enemies)
        guard_frac = guard_cnt / total_n
        scout_frac = scout_cnt / total_n
        elite_frac = elite_cnt / total_n

        # Multi-enemy coordination pressure scales with enemy count.
        count_pressure = 1.0 + self.count_pressure_slope * max(0, composition.total_enemies - 1)
        effective_power = ((total_hp / 430.0) * 0.45 + (total_dps / 62.0) * 0.55) * commander_buff * count_pressure
        effective_power = _clamp(effective_power + 0.12 * flank_pressure, 0.06, 1.45)

        # 2. Compute player combat efficiency & physical role matchups (independent of CAPER Qb).
        noise = lambda scale=1.0: rng.gauss(0.0, p.telemetry_noise_std * scale)
        skill = _clamp(p.true_skill + noise(0.6), 0.05, 0.99)

        # Physical role-interaction modifiers:
        # - Shielded guards absorb pure frontal aggression spam slightly unless countered with discipline.
        shield_drag = 1.0 - 0.18 * guard_frac * max(0.0, p.aggression - p.defensive)
        # - Flankers land extra pressure when player has low defensive + evasive readiness.
        flank_vulnerability = 1.0 + 0.22 * scout_frac * max(0.0, 1.0 - 0.6 * p.evasive - 0.5 * p.defensive)
        # - Heavy tanks punish low resource discipline and increase attrition.
        armor_strain = 1.0 + 0.18 * elite_frac * (1.0 - p.resource_discipline)

        mitigation_eff = _clamp(
            0.22 + 0.44 * p.defensive + 0.24 * p.evasive + 0.15 * skill + 0.10 * terrain.chokepoint_factor,
            0.10,
            0.90,
        )
        player_dps = (12.0 + 24.0 * skill + 9.0 * p.aggression) * shield_drag

        # Duration needed to clear enemies vs survival time.
        raw_clear_time = total_hp / max(player_dps, 5.0)
        pacing_factor = 1.0 + 0.30 * p.defensive + 0.18 * p.evasive - 0.15 * p.aggression
        combat_duration = _clamp(raw_clear_time * pacing_factor * rng.uniform(0.88, 1.15), 6.0, 120.0)

        # Incoming raw damage moderated by player mitigation & skill.
        raw_incoming = (
            total_dps
            * (combat_duration / 9.5)
            * (1.22 - 0.62 * skill)
            * commander_buff
            * flank_vulnerability
        )
        damage_mitigated = _clamp(raw_incoming * mitigation_eff * 0.65, 0.0, raw_incoming)
        damage_received = _clamp(raw_incoming - damage_mitigated + rng.gauss(0.0, 5.0), 2.0, agent.max_health * 1.45)

        # Success probability derives from power gap + stochastic variance (independent of CAPER!).
        power_ratio = (0.30 + 0.90 * skill) / max(effective_power, 0.15)
        logit = 3.2 * (power_ratio - 0.88) + noise(1.2)
        win_prob = 1.0 / (1.0 + math.exp(-_clamp(logit, -8.0, 8.0)))

        # Deterministic failure if damage exceeds lethal threshold.
        survived = (damage_received < agent.max_health) and (
            rng.random() < win_prob or damage_received < agent.max_health * 0.72
        )
        abandoned = (not survived) and (p.evasive > 0.65 and rng.random() < 0.25)
        if abandoned:
            survived = True

        completed = survived and not abandoned
        if completed:
            enemies_defeated = composition.total_enemies
            damage_dealt = total_hp * rng.uniform(0.95, 1.08)
        else:
            progress = _clamp(0.35 + 0.45 * skill + rng.uniform(-0.15, 0.15), 0.0, 0.85)
            enemies_defeated = min(
                composition.total_enemies - 1 if composition.total_enemies > 1 else 0,
                int(round(composition.total_enemies * progress)),
            )
            damage_dealt = total_hp * progress

        # Action counts consistent with player's behavioural tendency + subtle physical response to enemy roles.
        action_rate = 0.55 + 0.50 * p.aggression + 0.20 * p.evasive + 0.15 * p.defensive
        total_actions = max(4, int(round(combat_duration * action_rate)))
        weights = [
            max(0.05, p.aggression + 0.06 * guard_frac + noise(0.4)),
            max(0.05, p.defensive + 0.06 * (guard_frac + elite_frac) + noise(0.4)),
            max(0.05, p.evasive + 0.06 * scout_frac + noise(0.4)),
        ]
        w_sum = sum(weights)
        off_actions = max(1, int(round(total_actions * weights[0] / w_sum)))
        def_actions = max(0, int(round(total_actions * weights[1] / w_sum)))
        eva_actions = max(0, total_actions - off_actions - def_actions)

        # Resource consumption increases with encounter difficulty, armor strain & decreases with discipline.
        strain = _clamp((effective_power * 0.65 + (1.0 - skill) * 0.25) * armor_strain, 0.10, 1.25)
        res_ratio = _clamp(strain * (1.12 - 0.60 * p.resource_discipline) + noise(0.35), 0.05, 0.98)
        resources_consumed = agent.max_resources * res_ratio

        telemetry = EncounterTelemetry(
            encounter_id=encounter_id,
            completed=completed,
            abandoned=abandoned,
            player_survived=survived,
            combat_duration_sec=round(combat_duration, 2),
            damage_dealt=round(damage_dealt, 2),
            damage_received=round(min(damage_received, agent.max_health), 2),
            damage_mitigated=round(damage_mitigated, 2),
            offensive_actions=off_actions,
            defensive_actions=def_actions,
            evasive_actions=eva_actions,
            resources_consumed=round(resources_consumed, 2),
            resources_available=agent.max_resources,
            player_max_health=agent.max_health,
            enemies_defeated=enemies_defeated,
            total_enemies=composition.total_enemies,
            encounter_difficulty_hint=_clamp(predicted_difficulty_hint, 0.0, 1.0),
        )

        # Observed actual difficulty in [0, 1] from physical HP loss, resource strain, pacing, and failure.
        hp_loss_frac = _clamp(damage_received / agent.max_health, 0.0, 1.0)
        dur_frac = _clamp(combat_duration / 65.0, 0.0, 1.0)
        fail_term = 0.0 if completed else self.failure_bump
        actual_diff = _clamp(
            0.42 * hp_loss_frac + 0.28 * res_ratio + 0.25 * dur_frac + fail_term,
            0.0,
            1.0,
        )

        global_ideal = _clamp(0.22 + 0.63 * p.true_skill, 0.15, 0.90)
        region_ideal = _clamp(
            global_ideal,
            context.region.min_difficulty,
            context.region.max_difficulty,
        )

        # Synthetic flow/engagement proxy (strictly independent of CAPER Qb/Qn):
        challenge_fit = math.exp(-((actual_diff - region_ideal) ** 2) / (2.0 * 0.18 * 0.18))
        completion_factor = 1.0 if completed else 0.35
        satisfaction_proxy = _clamp(
            0.75 * challenge_fit * completion_factor + 0.25 * (1.0 - res_ratio * 0.5),
            0.0,
            1.0,
        )

        # Independent tactical engagement proxy based on physical combat pacing & role diversity.
        role_mix = composition.unique_archetypes / 3.0
        duration_sweetspot = math.exp(-((combat_duration - 28.0) ** 2) / (2.0 * 16.0 * 16.0))
        tactical_proxy = _clamp(
            0.45 * duration_sweetspot + 0.35 * min(1.0, role_mix) + 0.20 * (1.0 if completed else 0.2),
            0.0,
            1.0,
        )

        return SimulatedOutcome(
            telemetry=telemetry,
            actual_experienced_difficulty=actual_diff,
            true_ideal_difficulty=region_ideal,
            global_ideal_difficulty=global_ideal,
            synthetic_satisfaction_proxy=satisfaction_proxy,
            tactical_engagement_proxy=tactical_proxy,
            effective_enemy_power=_clamp(effective_power, 0.0, 1.0),
        )
