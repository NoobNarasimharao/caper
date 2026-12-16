using System;
using UnityEngine;

namespace CAPER.World
{
    [CreateAssetMenu(fileName = "RegionProfile", menuName = "CAPER/Region Profile", order = 2)]
    public class RegionProfileSO : ScriptableObject
    {
        public string regionId = "northern_forest";
        public string displayName = "Northern Forest";
        public string environmentType = "temperate_forest";
        public string[] allowedArchetypes = { "scout", "guard", "elite" };
        public string[] availableFactions = { "forest_raiders", "wild_stalkers" };
    }

    public class WorldContextManager : MonoBehaviour
    {
        [Header("Active World Context")]
        [SerializeField] private RegionProfileSO currentRegion;
        [SerializeField] private string currentSpawnZoneId = "nf_trail_north";

        public string CurrentRegionId => currentRegion != null ? currentRegion.regionId : "northern_forest";
        public string CurrentRegionDisplayName => currentRegion != null ? currentRegion.displayName : "Northern Forest";
        public string CurrentSpawnZoneId => currentSpawnZoneId;

        public void SetRegion(RegionProfileSO region, string spawnZoneId)
        {
            currentRegion = region;
            currentSpawnZoneId = spawnZoneId;
        }
    }
}
