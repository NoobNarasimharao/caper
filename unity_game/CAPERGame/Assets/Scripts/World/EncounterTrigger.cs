using UnityEngine;
using CAPER.Encounter;

namespace CAPER.World
{
    [RequireComponent(typeof(Collider))]
    public class EncounterTrigger : MonoBehaviour
    {
        [Header("Zone Context")]
        [SerializeField] private string regionId = "northern_forest";
        [SerializeField] private string spawnZoneId = "nf_trail_north";
        [SerializeField] private RegionProfileSO regionProfile;
        [SerializeField] private Transform[] spawnPoints;
        [SerializeField] private float cooldownSeconds = 20f;
        [SerializeField] private bool oneShot;

        private float _lastTriggeredTime = -999f;
        private bool _consumed;

        private void Reset()
        {
            var col = GetComponent<Collider>();
            if (col != null) col.isTrigger = true;
        }

        private void OnTriggerEnter(Collider other)
        {
            if (_consumed) return;
            if (!other.CompareTag("Player")) return;
            if (Time.time - _lastTriggeredTime < cooldownSeconds) return;

            var manager = FindAnyObjectByType<EncounterManager>();
            if (manager == null || manager.IsEncounterActive) return;

            var worldCtx = FindAnyObjectByType<WorldContextManager>();
            if (worldCtx != null && regionProfile != null)
            {
                worldCtx.SetRegion(regionProfile, spawnZoneId);
            }

            _lastTriggeredTime = Time.time;
            if (oneShot) _consumed = true;

            string activeRegion = regionProfile != null ? regionProfile.regionId : regionId;
            manager.RequestAndStartEncounter(activeRegion, spawnZoneId, spawnPoints);
        }
    }
}
