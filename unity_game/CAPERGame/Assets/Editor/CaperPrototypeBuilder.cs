#if UNITY_EDITOR
using System.IO;
using Unity.AI.Navigation;
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using UnityEngine.AI;
using CAPER.Encounter;
using CAPER.Enemies;
using CAPER.Integration;
using CAPER.Player;
using CAPER.UI;
using CAPER.World;

namespace CAPER.EditorTools
{
    public static class CaperPrototypeBuilder
    {
        [MenuItem("CAPER/Build Prototype Assets & Scene")]
        public static void BuildPrototype()
        {
            EnsureFolders();

            var scout = CreateArchetype("scout", "Outrider Scout", "skirmisher_flanker", 0.18f, 70f, 11f, 5.4f, 2.2f, LowPolyCharacterStyler.GetArchetypeColor("scout"), new Vector3(0.8f, 1.6f, 0.8f));
            var guard = CreateArchetype("guard", "Vanguard Guard", "frontline_guard", 0.28f, 115f, 15f, 3.8f, 2.4f, LowPolyCharacterStyler.GetArchetypeColor("guard"), new Vector3(1.0f, 1.9f, 1.0f));
            var elite = CreateArchetype("elite", "Oathbreaker Elite", "heavy_tank", 0.42f, 185f, 24f, 3.5f, 2.8f, LowPolyCharacterStyler.GetArchetypeColor("elite"), new Vector3(1.25f, 2.2f, 1.25f));
            var commander = CreateArchetype("commander", "Warband Commander", "tactical_commander", 0.56f, 240f, 28f, 4.1f, 3.0f, LowPolyCharacterStyler.GetArchetypeColor("commander"), new Vector3(1.3f, 2.35f, 1.3f));
            AssetDatabase.SaveAssets();

            var forest = CreateRegion("northern_forest", "Northern Forest", "temperate_forest", new[] { "scout", "guard", "elite" });
            var mountains = CreateRegion("rocky_mountains", "Rocky Mountains", "alpine_highland", new[] { "scout", "guard", "elite", "commander" });
            var ruins = CreateRegion("ancient_ruins", "Ancient Ruins", "monolithic_ruins", new[] { "guard", "elite", "commander" });
            var village = CreateRegion("village_outskirts", "Village Outskirts", "rural_settlement_border", new[] { "scout", "guard" });

            var scene = EditorSceneManager.NewScene(NewSceneSetup.DefaultGameObjects, NewSceneMode.Single);

            // Ground plane with NavMeshSurface baked automatically
            var ground = GameObject.CreatePrimitive(PrimitiveType.Plane);
            ground.name = "WorldGround";
            ground.transform.localScale = new Vector3(30f, 1f, 30f);
            var navSurface = ground.AddComponent<NavMeshSurface>();

            // Player object with low-poly mesh, cyan outline/ring, and bordered overhead title
            var playerGo = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            playerGo.name = "CAPER_Player";
            playerGo.tag = "Player";
            playerGo.transform.position = new Vector3(0f, 1f, 0f);
            Object.DestroyImmediate(playerGo.GetComponent<Collider>());
            playerGo.AddComponent<CharacterController>();
            playerGo.AddComponent<PlayerTelemetry>();
            var playerCtrl = playerGo.AddComponent<PlayerController>();
            LowPolyCharacterStyler.ApplyLowPolyVisual(
                host: playerGo,
                archetypeId: "player",
                displayTitle: "CAPER RANGER",
                accentColor: LowPolyCharacterStyler.GetArchetypeColor("player"),
                localFootOffsetY: -1.0f,
                nameplateOverheadY: 1.42f,
                ringRadius: 0.85f
            );

            // Wire ThirdPersonCamera onto Main Camera
            var mainCam = Camera.main;
            if (mainCam != null)
            {
                var tpCam = mainCam.gameObject.GetComponent<ThirdPersonCamera>();
                if (tpCam == null)
                {
                    tpCam = mainCam.gameObject.AddComponent<ThirdPersonCamera>();
                }
                tpCam.SetTarget(playerGo.transform);
                var playerSo = new SerializedObject(playerCtrl);
                playerSo.FindProperty("cameraTransform").objectReferenceValue = mainCam.transform;
                playerSo.ApplyModifiedPropertiesWithoutUndo();
            }

            // Manager object
            var sysGo = new GameObject("CAPER_System");
            var worldMgr = sysGo.AddComponent<WorldContextManager>();
            var client = sysGo.AddComponent<CaperClient>();
            var spawner = sysGo.AddComponent<EncounterSpawner>();
            var encMgr = sysGo.AddComponent<EncounterManager>();
            var hud = sysGo.AddComponent<GameHUD>();

            spawner.SetArchetypeAssets(new[] { scout, guard, elite, commander });
            EditorUtility.SetDirty(spawner);

            var encSo = new SerializedObject(encMgr);
            encSo.FindProperty("player").objectReferenceValue = playerCtrl;
            encSo.FindProperty("caperClient").objectReferenceValue = client;
            encSo.FindProperty("spawner").objectReferenceValue = spawner;
            encSo.FindProperty("hud").objectReferenceValue = hud;
            encSo.ApplyModifiedPropertiesWithoutUndo();

            var hudSo = new SerializedObject(hud);
            hudSo.FindProperty("player").objectReferenceValue = playerCtrl;
            hudSo.FindProperty("worldContext").objectReferenceValue = worldMgr;
            hudSo.ApplyModifiedPropertiesWithoutUndo();

            // Create 4 encounter zones (Forest, Mountains, Ruins, Village)
            CreateEncounterZone("Zone_NorthernForest", new Vector3(20f, 0f, 20f), new Color(0.15f, 0.55f, 0.2f), forest, "nf_trail_north");
            CreateEncounterZone("Zone_RockyMountains", new Vector3(60f, 0f, 40f), new Color(0.45f, 0.45f, 0.5f), mountains, "rm_ridge_pass");
            CreateEncounterZone("Zone_AncientRuins", new Vector3(-40f, 0f, 45f), new Color(0.55f, 0.45f, 0.3f), ruins, "ar_courtyard");
            CreateEncounterZone("Zone_VillageOutskirts", new Vector3(5f, 0f, -35f), new Color(0.65f, 0.6f, 0.35f), village, "vo_south_road");

            // Bake NavMesh and save scene + Build Settings
            navSurface.BuildNavMesh();
            string scenePath = "Assets/Scenes/CAPER_Prototype.unity";
            EditorSceneManager.SaveScene(scene, scenePath);
            EditorBuildSettings.scenes = new[] { new EditorBuildSettingsScene(scenePath, true) };
            AssetDatabase.SaveAssets();
            AssetDatabase.Refresh();
            Debug.Log("[CAPER] Prototype assets, NavMesh, and scene generated cleanly at " + scenePath);
        }

        private static Shader ResolveDefaultShader()
        {
            Shader s = Shader.Find("Universal Render Pipeline/Lit");
            if (s == null) s = Shader.Find("Standard");
            if (s == null) s = Shader.Find("Diffuse");
            return s;
        }

        private static void EnsureFolders()
        {
            string[] folders = { "Assets/ScriptableObjects", "Assets/Prefabs/Enemies", "Assets/Scenes" };
            foreach (var f in folders)
            {
                if (!Directory.Exists(f)) Directory.CreateDirectory(f);
            }
        }

        private static EnemyArchetype CreateArchetype(
            string id, string displayName, string role, float weight,
            float hp, float dmg, float speed, float range, Color color, Vector3 scale)
        {
            var prefabGo = GameObject.CreatePrimitive(PrimitiveType.Capsule);
            prefabGo.name = $"Enemy_{char.ToUpper(id[0]) + id.Substring(1)}";
            var shader = ResolveDefaultShader();
            if (shader != null)
            {
                var mat = new Material(shader) { color = color };
                AssetDatabase.CreateAsset(mat, $"Assets/Prefabs/Enemies/Mat_{id}.mat");
                prefabGo.GetComponent<Renderer>().sharedMaterial = mat;
            }
            var agent = prefabGo.AddComponent<NavMeshAgent>();
            prefabGo.AddComponent<EnemyController>();

            float overheadY = id == "commander" ? 2.85f : (id == "elite" ? 2.55f : 2.30f);
            bool usedObj = LowPolyCharacterStyler.ApplyLowPolyVisual(
                host: prefabGo,
                archetypeId: id,
                displayTitle: displayName.ToUpperInvariant(),
                accentColor: color,
                localFootOffsetY: 0.0f,
                nameplateOverheadY: overheadY,
                ringRadius: (id == "commander" || id == "elite") ? 1.05f : 0.85f
            );
            if (!usedObj)
            {
                prefabGo.transform.localScale = scale;
            }
            agent.baseOffset = usedObj ? 0.0f : 1.0f;

            string prefabPath = $"Assets/Prefabs/Enemies/{prefabGo.name}.prefab";
            var prefabAsset = PrefabUtility.SaveAsPrefabAsset(prefabGo, prefabPath);
            Object.DestroyImmediate(prefabGo);

            var so = ScriptableObject.CreateInstance<EnemyArchetype>();
            so.archetypeId = id;
            so.displayName = displayName;
            so.combatRole = role;
            so.difficultyWeight = weight;
            so.maxHealth = hp;
            so.attackDamage = dmg;
            so.movementSpeed = speed;
            so.attackRange = range;
            so.enemyPrefab = prefabAsset;

            AssetDatabase.CreateAsset(so, $"Assets/ScriptableObjects/Archetype_{id}.asset");
            return so;
        }

        private static RegionProfileSO CreateRegion(string id, string displayName, string envType, string[] archetypes)
        {
            var so = ScriptableObject.CreateInstance<RegionProfileSO>();
            so.regionId = id;
            so.displayName = displayName;
            so.environmentType = envType;
            so.allowedArchetypes = archetypes;
            AssetDatabase.CreateAsset(so, $"Assets/ScriptableObjects/Region_{id}.asset");
            return so;
        }

        private static void CreateEncounterZone(string name, Vector3 pos, Color tint, RegionProfileSO region, string spawnZoneId)
        {
            var zone = new GameObject(name);
            zone.transform.position = pos;

            var marker = GameObject.CreatePrimitive(PrimitiveType.Cylinder);
            marker.transform.SetParent(zone.transform, false);
            marker.transform.localScale = new Vector3(12f, 0.05f, 12f);
            var col = marker.GetComponent<Collider>();
            Object.DestroyImmediate(col);
            var shader = ResolveDefaultShader();
            if (shader != null)
            {
                var mat = new Material(shader) { color = tint };
                AssetDatabase.CreateAsset(mat, $"Assets/Prefabs/Enemies/Mat_{name}.mat");
                marker.GetComponent<Renderer>().sharedMaterial = mat;
            }

            var triggerCol = zone.AddComponent<SphereCollider>();
            triggerCol.isTrigger = true;
            triggerCol.radius = 7f;

            var sp1 = new GameObject("SpawnPoint_1");
            sp1.transform.SetParent(zone.transform, false);
            sp1.transform.localPosition = new Vector3(-3f, 0f, 3f);

            var sp2 = new GameObject("SpawnPoint_2");
            sp2.transform.SetParent(zone.transform, false);
            sp2.transform.localPosition = new Vector3(3f, 0f, 3f);

            var trig = zone.AddComponent<EncounterTrigger>();
            var trigSo = new SerializedObject(trig);
            trigSo.FindProperty("regionId").stringValue = region.regionId;
            trigSo.FindProperty("spawnZoneId").stringValue = spawnZoneId;
            trigSo.FindProperty("regionProfile").objectReferenceValue = region;
            var spProp = trigSo.FindProperty("spawnPoints");
            spProp.arraySize = 2;
            spProp.GetArrayElementAtIndex(0).objectReferenceValue = sp1.transform;
            spProp.GetArrayElementAtIndex(1).objectReferenceValue = sp2.transform;
            trigSo.ApplyModifiedPropertiesWithoutUndo();
        }
    }
}
#endif
