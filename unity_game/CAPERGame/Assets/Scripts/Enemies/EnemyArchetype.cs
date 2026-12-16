using System;
using UnityEngine;

namespace CAPER.Enemies
{
    [CreateAssetMenu(fileName = "EnemyArchetype", menuName = "CAPER/Enemy Archetype", order = 1)]
    public class EnemyArchetype : ScriptableObject
    {
        [Header("Identity")]
        public string archetypeId = "scout";
        public string displayName = "Outrider Scout";
        public string combatRole = "skirmisher_flanker";
        [Range(0.05f, 1.0f)] public float difficultyWeight = 0.18f;

        [Header("Combat Stats")]
        public float maxHealth = 70f;
        public float attackDamage = 11f;
        public float movementSpeed = 5.4f;
        public float attackRange = 2.2f;
        public float attackCooldown = 1.4f;
        public float detectionRadius = 16f;

        [Header("World Compatibility")]
        public string[] allowedRegions = { "northern_forest", "rocky_mountains", "village_outskirts" };
        public string[] factions = { "forest_raiders", "wild_stalkers" };

        [Header("Behaviour Configuration")]
        [Range(0f, 1f)] public float aggression = 0.72f;
        [Range(0f, 1f)] public float flankTendency = 0.85f;
        [Range(0f, 1f)] public float guardTendency = 0.15f;
        [Range(0f, 1f)] public float dodgeTendency = 0.65f;

        [Header("Prefab Reference")]
        public GameObject enemyPrefab;
    }
}
