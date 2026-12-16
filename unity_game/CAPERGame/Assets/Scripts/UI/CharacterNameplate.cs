using UnityEngine;
using UnityEngine.UI;

namespace CAPER.UI
{
    public class CharacterNameplate : MonoBehaviour
    {
        [Header("Display")]
        [SerializeField] private string titleText = "CHARACTER";
        [SerializeField] private Color accentColor = Color.cyan;
        [SerializeField] private float heightOffset = 2.25f;
        [SerializeField] private float ringRadius = 0.85f;
        [SerializeField] private float groundOffsetY = 0.0f;

        private Transform _billboardRoot;
        private Image _hpFill;
        private Text _titleLabel;
        private Image[] _borderEdges;
        private LineRenderer _groundRing;
        private Camera _mainCamera;

        public void Configure(
            string title,
            Color color,
            float overheadHeight,
            float footGroundOffsetY = 0.0f,
            float ringSize = 0.85f)
        {
            titleText = title;
            accentColor = color;
            heightOffset = overheadHeight;
            groundOffsetY = footGroundOffsetY;
            ringRadius = ringSize;
            BuildOrRefresh();
        }

        public void SetHealthRatio(float ratio)
        {
            if (_hpFill != null)
            {
                _hpFill.fillAmount = Mathf.Clamp01(ratio);
            }
        }

        private void Awake()
        {
            BuildOrRefresh();
        }

        private void LateUpdate()
        {
            if (_mainCamera == null) _mainCamera = Camera.main;
            if (_billboardRoot != null && _mainCamera != null)
            {
                _billboardRoot.rotation = Quaternion.LookRotation(
                    _billboardRoot.position - _mainCamera.transform.position
                );
            }
        }

        private void BuildOrRefresh()
        {
            if (_billboardRoot == null)
            {
                var existing = transform.Find("CAPER_Nameplate");
                if (existing != null)
                {
                    Destroy(existing.gameObject);
                }
                CreateNameplateCanvas();
            }

            if (_titleLabel != null)
            {
                _titleLabel.text = titleText;
                _titleLabel.color = accentColor;
            }
            if (_borderEdges != null)
            {
                foreach (var edge in _borderEdges)
                {
                    if (edge != null) edge.color = accentColor;
                }
            }
            if (_hpFill != null)
            {
                _hpFill.color = accentColor;
            }

            CreateOrUpdateGroundRing();
        }

        private void CreateNameplateCanvas()
        {
            var rootGo = new GameObject("CAPER_Nameplate");
            rootGo.transform.SetParent(transform, false);
            rootGo.transform.localPosition = new Vector3(0f, heightOffset, 0f);
            rootGo.transform.localScale = Vector3.one * 0.0115f;
            _billboardRoot = rootGo.transform;

            var canvas = rootGo.AddComponent<Canvas>();
            canvas.renderMode = RenderMode.WorldSpace;
            var rect = rootGo.GetComponent<RectTransform>();
            rect.sizeDelta = new Vector2(220f, 52f);

            // Dark slate backdrop
            var bgGo = new GameObject("Background");
            bgGo.transform.SetParent(rootGo.transform, false);
            var bgImg = bgGo.AddComponent<Image>();
            bgImg.color = new Color(0.05f, 0.08f, 0.14f, 0.90f);
            var bgRect = bgGo.GetComponent<RectTransform>();
            bgRect.anchorMin = Vector2.zero;
            bgRect.anchorMax = Vector2.one;
            bgRect.offsetMin = Vector2.zero;
            bgRect.offsetMax = Vector2.zero;

            // Crisp 4-edge colored border around the title card
            _borderEdges = new Image[4];
            float borderThickness = 3.5f;
            _borderEdges[0] = CreateEdge("BorderTop", rootGo.transform, new Vector2(0f, 1f), new Vector2(1f, 1f), new Vector2(0f, -borderThickness), Vector2.zero);
            _borderEdges[1] = CreateEdge("BorderBottom", rootGo.transform, new Vector2(0f, 0f), new Vector2(1f, 0f), Vector2.zero, new Vector2(0f, borderThickness));
            _borderEdges[2] = CreateEdge("BorderLeft", rootGo.transform, new Vector2(0f, 0f), new Vector2(0f, 1f), Vector2.zero, new Vector2(borderThickness, 0f));
            _borderEdges[3] = CreateEdge("BorderRight", rootGo.transform, new Vector2(1f, 0f), new Vector2(1f, 1f), new Vector2(-borderThickness, 0f), Vector2.zero);

            // Colored title label
            var txtGo = new GameObject("TitleText");
            txtGo.transform.SetParent(rootGo.transform, false);
            _titleLabel = txtGo.AddComponent<Text>();
            _titleLabel.font = ResolveBuiltinFont();
            _titleLabel.fontSize = 20;
            _titleLabel.fontStyle = FontStyle.Bold;
            _titleLabel.alignment = TextAnchor.MiddleCenter;
            _titleLabel.horizontalOverflow = HorizontalWrapMode.Overflow;
            _titleLabel.color = accentColor;
            _titleLabel.text = titleText;

            var outline = txtGo.AddComponent<Outline>();
            outline.effectColor = new Color(0f, 0f, 0f, 0.95f);
            outline.effectDistance = new Vector2(1.2f, -1.2f);

            var txtRect = txtGo.GetComponent<RectTransform>();
            txtRect.anchorMin = new Vector2(0.04f, 0.34f);
            txtRect.anchorMax = new Vector2(0.96f, 0.94f);
            txtRect.offsetMin = Vector2.zero;
            txtRect.offsetMax = Vector2.zero;

            // Compact HP bar inside the bordered plate
            var hpBgGo = new GameObject("HpBackground");
            hpBgGo.transform.SetParent(rootGo.transform, false);
            var hpBgImg = hpBgGo.AddComponent<Image>();
            hpBgImg.color = new Color(0.15f, 0.20f, 0.28f, 0.95f);
            var hpBgRect = hpBgGo.GetComponent<RectTransform>();
            hpBgRect.anchorMin = new Vector2(0.08f, 0.14f);
            hpBgRect.anchorMax = new Vector2(0.92f, 0.28f);
            hpBgRect.offsetMin = Vector2.zero;
            hpBgRect.offsetMax = Vector2.zero;

            var hpFillGo = new GameObject("HpFill");
            hpFillGo.transform.SetParent(hpBgGo.transform, false);
            _hpFill = hpFillGo.AddComponent<Image>();
            _hpFill.color = accentColor;
            _hpFill.type = Image.Type.Filled;
            _hpFill.fillMethod = Image.FillMethod.Horizontal;
            _hpFill.fillAmount = 1.0f;
            var hpFillRect = hpFillGo.GetComponent<RectTransform>();
            hpFillRect.anchorMin = Vector2.zero;
            hpFillRect.anchorMax = Vector2.one;
            hpFillRect.offsetMin = Vector2.zero;
            hpFillRect.offsetMax = Vector2.zero;
        }

        private Image CreateEdge(
            string name,
            Transform parent,
            Vector2 anchorMin,
            Vector2 anchorMax,
            Vector2 offsetMin,
            Vector2 offsetMax)
        {
            var go = new GameObject(name);
            go.transform.SetParent(parent, false);
            var img = go.AddComponent<Image>();
            img.color = accentColor;
            var r = go.GetComponent<RectTransform>();
            r.anchorMin = anchorMin;
            r.anchorMax = anchorMax;
            r.offsetMin = offsetMin;
            r.offsetMax = offsetMax;
            return img;
        }

        private void CreateOrUpdateGroundRing()
        {
            var existing = transform.Find("CAPER_GroundRing");
            GameObject ringGo = existing != null ? existing.gameObject : new GameObject("CAPER_GroundRing");
            if (existing == null)
            {
                ringGo.transform.SetParent(transform, false);
            }
            ringGo.transform.localPosition = new Vector3(0f, groundOffsetY + 0.04f, 0f);

            _groundRing = ringGo.GetComponent<LineRenderer>();
            if (_groundRing == null)
            {
                _groundRing = ringGo.AddComponent<LineRenderer>();
            }
            _groundRing.useWorldSpace = false;
            _groundRing.loop = true;
            _groundRing.startWidth = 0.08f;
            _groundRing.endWidth = 0.08f;
            _groundRing.shadowCastingMode = UnityEngine.Rendering.ShadowCastingMode.Off;
            _groundRing.receiveShadows = false;

            var shader = Shader.Find("Sprites/Default");
            if (shader == null) shader = Shader.Find("Unlit/Color");
            if (shader != null)
            {
                var mat = new Material(shader) { color = accentColor };
                _groundRing.sharedMaterial = mat;
            }
            _groundRing.startColor = accentColor;
            _groundRing.endColor = accentColor;

            const int segments = 36;
            _groundRing.positionCount = segments;
            for (int i = 0; i < segments; i++)
            {
                float angle = (i / (float)segments) * Mathf.PI * 2f;
                _groundRing.SetPosition(i, new Vector3(Mathf.Cos(angle) * ringRadius, 0f, Mathf.Sin(angle) * ringRadius));
            }
        }

        private static Font ResolveBuiltinFont()
        {
            Font f = Resources.GetBuiltinResource<Font>("LegacyRuntime.ttf");
            if (f != null) return f;
            return Resources.GetBuiltinResource<Font>("Arial.ttf");
        }
    }
}
