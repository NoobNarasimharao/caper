using UnityEngine;

namespace CAPER.UI
{
    public class FloatingCombatText : MonoBehaviour
    {
        private string _text;
        private Color _color;
        private float _lifetime = 0.95f;
        private float _elapsed;
        private float _riseSpeed = 1.6f;
        private Camera _cam;
        private GUIStyle _style;

        public static void Spawn(Vector3 worldPos, string text, Color color)
        {
            var go = new GameObject("CAPER_CombatText");
            go.transform.position = worldPos + new Vector3(
                Random.Range(-0.35f, 0.35f),
                Random.Range(0.15f, 0.45f),
                Random.Range(-0.35f, 0.35f)
            );
            var fct = go.AddComponent<FloatingCombatText>();
            fct._text = text;
            fct._color = color;
        }

        private void Update()
        {
            _elapsed += Time.deltaTime;
            transform.position += Vector3.up * (_riseSpeed * Time.deltaTime);
            if (_elapsed >= _lifetime)
            {
                Destroy(gameObject);
            }
        }

        private void OnGUI()
        {
            if (_cam == null) _cam = Camera.main;
            if (_cam == null || string.IsNullOrEmpty(_text)) return;

            Vector3 screenPos = _cam.WorldToScreenPoint(transform.position);
            if (screenPos.z <= 0f) return;

            float alpha = 1f - Mathf.Clamp01(_elapsed / _lifetime);
            if (_style == null)
            {
                _style = new GUIStyle(GUI.skin.label)
                {
                    fontSize = 18,
                    fontStyle = FontStyle.Bold,
                    alignment = TextAnchor.MiddleCenter
                };
            }

            float guiY = Screen.height - screenPos.y;
            var rect = new Rect(screenPos.x - 80f, guiY - 16f, 160f, 32f);

            // Drop shadow
            _style.normal.textColor = new Color(0f, 0f, 0f, alpha * 0.9f);
            GUI.Label(new Rect(rect.x + 1.5f, rect.y + 1.5f, rect.width, rect.height), _text, _style);

            // Colored text
            _style.normal.textColor = new Color(_color.r, _color.g, _color.b, alpha);
            GUI.Label(rect, _text, _style);
        }
    }
}
