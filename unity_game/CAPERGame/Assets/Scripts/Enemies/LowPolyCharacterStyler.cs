using UnityEngine;
using CAPER.UI;

namespace CAPER.Enemies
{
    public static class LowPolyCharacterStyler
    {
        public static Color GetArchetypeColor(string archetypeId)
        {
            if (string.IsNullOrEmpty(archetypeId)) return Color.white;
            switch (archetypeId.ToLowerInvariant())
            {
                case "scout": return new Color(0.98f, 0.80f, 0.08f);      // Yellow
                case "guard": return new Color(0.23f, 0.51f, 0.96f);      // Blue
                case "elite": return new Color(0.98f, 0.35f, 0.12f);      // Red-Orange
                case "commander": return new Color(0.85f, 0.27f, 0.94f);  // Magenta
                case "player": return new Color(0.13f, 0.83f, 0.93f);     // Cyan
                default: return Color.white;
            }
        }

        public static string GetModelAssetPath(string archetypeId)
        {
            switch ((archetypeId ?? "").ToLowerInvariant())
            {
                case "player": return "Assets/Models/Player_Adventurer.obj";
                case "scout": return "Assets/Models/Enemy_Scout.obj";
                case "guard": return "Assets/Models/Enemy_Guard.obj";
                case "elite": return "Assets/Models/Enemy_Elite.obj";
                case "commander": return "Assets/Models/Enemy_Commander.obj";
                default: return "Assets/Models/Enemy_Guard.obj";
            }
        }

        public static bool ApplyLowPolyVisual(
            GameObject host,
            string archetypeId,
            string displayTitle,
            Color accentColor,
            float localFootOffsetY,
            float nameplateOverheadY,
            float ringRadius)
        {
            // Hide legacy capsule renderer if present on root
            var rootRenderer = host.GetComponent<MeshRenderer>();
            if (rootRenderer != null) rootRenderer.enabled = false;

            Transform existingVisual = host.transform.Find("CAPER_LowPolyVisual");
            Mesh mesh = null;
#if UNITY_EDITOR
            mesh = UnityEditor.AssetDatabase.LoadAssetAtPath<Mesh>(GetModelAssetPath(archetypeId));
#endif
            bool usedObjMesh = mesh != null;

            if (existingVisual == null)
            {
                var visualGo = new GameObject("CAPER_LowPolyVisual");
                visualGo.transform.SetParent(host.transform, false);
                visualGo.transform.localPosition = new Vector3(0f, localFootOffsetY, 0f);
                visualGo.transform.localRotation = Quaternion.identity;

                if (usedObjMesh)
                {
                    var mf = visualGo.AddComponent<MeshFilter>();
                    mf.sharedMesh = mesh;
                    var mr = visualGo.AddComponent<MeshRenderer>();
                    mr.sharedMaterial = CreateAccentMaterial(accentColor);

                    // Colored 3D cel-outline border around the low-poly silhouette (Cull Front shader)
                    Shader outlineShader = Shader.Find("CAPER/InvertedOutline");
                    if (outlineShader != null)
                    {
                        var outlineGo = new GameObject("SilhouetteBorder");
                        outlineGo.transform.SetParent(visualGo.transform, false);
                        var omf = outlineGo.AddComponent<MeshFilter>();
                        omf.sharedMesh = mesh;
                        var omr = outlineGo.AddComponent<MeshRenderer>();
                        var outlineMat = new Material(outlineShader);
                        outlineMat.SetColor("_Color", accentColor);
                        outlineMat.SetFloat("_OutlineWidth", 0.022f);
                        omr.sharedMaterial = outlineMat;
                        omr.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
                    }
                }
                else
                {
                    // Fallback: show root capsule renderer tinted in accentColor
                    if (rootRenderer != null)
                    {
                        rootRenderer.enabled = true;
                        rootRenderer.sharedMaterial = CreateAccentMaterial(accentColor);
                    }
                    DestroyOrKeepEmpty(visualGo);
                }
            }

            var plate = host.GetComponent<CharacterNameplate>();
            if (plate == null)
            {
                plate = host.AddComponent<CharacterNameplate>();
            }
            plate.Configure(displayTitle, accentColor, nameplateOverheadY, localFootOffsetY, ringRadius);
            return usedObjMesh;
        }

        private static void DestroyOrKeepEmpty(GameObject go)
        {
            if (Application.isPlaying) Object.Destroy(go);
            else Object.DestroyImmediate(go);
        }

        public static Material CreateAccentMaterial(Color color)
        {
            Shader shader = Shader.Find("Universal Render Pipeline/Lit");
            if (shader == null) shader = Shader.Find("Standard");
            if (shader == null) shader = Shader.Find("Diffuse");
            var mat = new Material(shader);
            mat.color = color;
            if (mat.HasProperty("_EmissionColor"))
            {
                mat.EnableKeyword("_EMISSION");
                mat.SetColor("_EmissionColor", color * 0.16f);
            }
            return mat;
        }

        public static Material CreateOutlineMaterial(Color borderColor)
        {
            Shader shader = Shader.Find("Unlit/Color");
            if (shader == null) shader = Shader.Find("Sprites/Default");
            var mat = new Material(shader);
            mat.color = borderColor;
            // Cull front faces if shader supports _Cull; otherwise subtle tinted shell
            return mat;
        }
    }
}
