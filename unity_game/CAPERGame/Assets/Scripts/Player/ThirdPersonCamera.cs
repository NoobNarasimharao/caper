using UnityEngine;
using UnityEngine.InputSystem;

namespace CAPER.Player
{
    public class ThirdPersonCamera : MonoBehaviour
    {
        [SerializeField] private Transform target;
        [SerializeField] private float distance = 5.5f;
        [SerializeField] private float minDistance = 2.8f;
        [SerializeField] private float maxDistance = 12.0f;
        [SerializeField] private float sensitivity = 0.16f;
        [SerializeField] private float minPitch = -15f;
        [SerializeField] private float maxPitch = 65f;
        [SerializeField] private float followSmooth = 16f;
        [SerializeField] private bool lockCursorOnStart = true;

        private float _yaw;
        private float _pitch = 18f;
        private bool _cursorLocked;

        public void SetTarget(Transform targetTransform)
        {
            target = targetTransform;
        }

        private void Start()
        {
            if (lockCursorOnStart)
            {
                SetCursorLock(true);
            }
        }

        private void LateUpdate()
        {
            if (target == null) return;

            var kb = Keyboard.current;
            var mouse = Mouse.current;

            if (kb != null && (kb.escapeKey.wasPressedThisFrame || kb.leftAltKey.wasPressedThisFrame))
            {
                SetCursorLock(false);
            }
            else if (mouse != null && !_cursorLocked && mouse.leftButton.wasPressedThisFrame)
            {
                SetCursorLock(true);
            }

            if (mouse != null)
            {
                bool shouldOrbit = _cursorLocked || mouse.middleButton.isPressed || mouse.rightButton.isPressed;
                if (shouldOrbit)
                {
                    Vector2 delta = mouse.delta.ReadValue();
                    _yaw += delta.x * sensitivity;
                    _pitch = Mathf.Clamp(_pitch - delta.y * sensitivity, minPitch, maxPitch);
                }

                float scrollY = mouse.scroll.ReadValue().y;
                if (Mathf.Abs(scrollY) > 0.01f)
                {
                    distance = Mathf.Clamp(distance - scrollY * 0.005f, minDistance, maxDistance);
                }
            }

            Quaternion rot = Quaternion.Euler(_pitch, _yaw, 0f);
            Vector3 desiredPos = target.position + Vector3.up * 1.4f + rot * new Vector3(0f, 0f, -distance);
            transform.position = Vector3.Lerp(transform.position, desiredPos, 1f - Mathf.Exp(-followSmooth * Time.deltaTime));
            transform.LookAt(target.position + Vector3.up * 1.3f);
        }

        private void SetCursorLock(bool locked)
        {
            _cursorLocked = locked;
            Cursor.lockState = locked ? CursorLockMode.Locked : CursorLockMode.None;
            Cursor.visible = !locked;
        }

        private void OnDisable()
        {
            if (_cursorLocked)
            {
                Cursor.lockState = CursorLockMode.None;
                Cursor.visible = true;
            }
        }
    }
}
