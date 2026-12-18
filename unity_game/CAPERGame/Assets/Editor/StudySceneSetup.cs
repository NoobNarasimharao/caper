#if UNITY_EDITOR
using UnityEditor;
using UnityEditor.SceneManagement;
using UnityEngine;
using CAPER.Study;

namespace CAPER.Editor
{
    public static class StudySceneSetup
    {
        [MenuItem("CAPER/Attach Phase 4 Study Workflow")]
        public static void AttachStudyWorkflow()
        {
            const string scenePath = "Assets/Scenes/CAPER_Prototype.unity";
            var scene = EditorSceneManager.OpenScene(scenePath, OpenSceneMode.Single);
            var existing = Object.FindAnyObjectByType<StudyFlowController>();
            if (existing == null)
            {
                var host = GameObject.Find("CAPER_Systems");
                if (host == null)
                {
                    host = new GameObject("CAPER_StudyWorkflow");
                }
                if (host.GetComponent<StudyApiClient>() == null)
                {
                    host.AddComponent<StudyApiClient>();
                }
                host.AddComponent<StudyFlowController>();
                EditorSceneManager.MarkSceneDirty(scene);
                EditorSceneManager.SaveScene(scene);
                Debug.Log("[CAPER] Attached StudyApiClient and StudyFlowController to scene.");
            }
            else
            {
                Debug.Log("[CAPER] StudyFlowController already present in CAPER_Prototype.unity.");
            }
        }
    }
}
#endif
