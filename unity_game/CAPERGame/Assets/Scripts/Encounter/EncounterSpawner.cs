using System;
using System.Collections.Generic;
using UnityEngine;
using UnityEngine.AI;
using CAPER.Enemies;
using CAPER.Integration;

namespace CAPER.Encounter
{
    public class EncounterSpawner : MonoBehaviour
    {
        [Header("Configured Archetype Assets")]
        [SerializeField] private EnemyArchetype[] archetypeAssets;

        private Dictionary<string, EnemyArchetype> _archetypeLookup;

        private void Awake()
        {
            EnsureLookup();
        }

        public void SetArchetypeAssets(EnemyArchetype[] assets)
        {
            archetypeAssets = assets;
            EnsureLookup(forceRebuild: true);
        }

        private void EnsureLookup(bool forceRebuild = false)
        {
            if (_archetypeLookup != null && !forceRebuild && _archetypeLookup.Count > 0) return;

            _archetypeLookup = new Dictionary<string, EnemyArchetype>(StringComparer.OrdinalIgnoreCase);
            if (archetypeAssets != null)
            {
                foreach (var arch in archetypeAssets)
                {
                    RegisterArchetype(arch);
                }
            }

            foreach (var arch in Resources.LoadAll<EnemyArchetype>(""))
            {
                RegisterArchetype(arch);
            }

#if UNITY_EDITOR
            if (_archetypeLookup.Count == 0)
            {
                string[] guids = UnityEditor.AssetDatabase.FindAssets("t:EnemyArchetype");
                foreach (string guid in guids)
                {
                    string path = UnityEditor.AssetDatabase.GUIDToAssetPath(guid);
                    var arch = UnityEditor.AssetDatabase.LoadAssetAtPath<EnemyArchetype>(path);
                    RegisterArchetype(arch);
                }
            }
#endif
        }

        private void RegisterArchetype(EnemyArchetype arch)
        {
            if (arch != null && !string.IsNullOrEmpty(arch.archetypeId) && arch.enemyPrefab != null)
            {
                _archetypeLookup[arch.archetypeId] = arch;
            }
        }

        public List<EnemyController> SpawnEncounter(
            EncounterGenerateResponseDto plan,
            Transform[] spawnPoints,
            Transform playerTransform)
        {
            EnsureLookup();
            var spawned = new List<EnemyController>();
            if (plan == null || plan.enemies == null || spawnPoints == null || spawnPoints.Length == 0)
            {
                return spawned;
            }

            int pointIdx = 0;
            foreach (var item in plan.enemies)
            {
                if (!_archetypeLookup.TryGetValue(item.archetype_id, out var archetype) || archetype.enemyPrefab == null)
                {
                    Debug.LogWarning($"[CAPER] Missing EnemyArchetype asset or prefab for '{item.archetype_id}'.");
                    continue;
                }

                for (int i = 0; i < item.count; i++)
                {
                    Transform anchor = spawnPoints[pointIdx % spawnPoints.Length];
                    pointIdx++;

                    Vector3 offset = new Vector3(
                        UnityEngine.Random.Range(-2.2f, 2.2f),
                        0f,
                        UnityEngine.Random.Range(-2.2f, 2.2f)
                    );
                    Vector3 targetPos = anchor.position + offset;
                    if (NavMesh.SamplePosition(targetPos, out NavMeshHit hit, 6.0f, NavMesh.AllAreas))
                    {
                        targetPos = hit.position;
                    }

                    GameObject instance = Instantiate(archetype.enemyPrefab, targetPos, anchor.rotation);
                    var controller = instance.GetComponent<EnemyController>();
                    if (controller == null) controller = instance.AddComponent<EnemyController>();
                    controller.Initialize(archetype, playerTransform);
                    spawned.Add(controller);
                }
            }

            Debug.Log($"[CAPER] Spawned {spawned.Count} enemies for {plan.composition_signature} in {plan.region_id}.");
            return spawned;
        }
    }
}
