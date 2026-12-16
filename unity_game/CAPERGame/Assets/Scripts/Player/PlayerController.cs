using UnityEngine;
using UnityEngine.InputSystem;
using CAPER.Enemies;
using CAPER.UI;

namespace CAPER.Player
{
    [RequireComponent(typeof(CharacterController))]
    [RequireComponent(typeof(PlayerTelemetry))]
    public class PlayerController : MonoBehaviour
    {
        [Header("Movement & Camera")]
        [SerializeField] private float moveSpeed = 6.0f;
        [SerializeField] private float dodgeSpeed = 12.0f;
        [SerializeField] private float gravity = -18.0f;
        [SerializeField] private Transform cameraTransform;

        [Header("Combat & Resources")]
        [SerializeField] private float maxHealth = 100f;
        [SerializeField] private float maxStamina = 100f;
        [SerializeField] private float staminaRegenRate = 18f;
        [SerializeField] private float attackDamage = 28f;
        [SerializeField] private float attackRange = 2.6f;
        [SerializeField] private float attackCost = 14f;
        [SerializeField] private float blockMitigationRatio = 0.72f;
        [SerializeField] private float blockStaminaCost = 8f;
        [SerializeField] private float dodgeStaminaCost = 16f;
        [SerializeField] private LayerMask enemyLayerMask = ~0;

        [Header("Animation")]
        [SerializeField] private Animator animator;

        private CharacterController _cc;
        private PlayerTelemetry _telemetry;
        private CharacterNameplate _nameplate;
        private Vector3 _velocity;
        private float _health;
        private float _stamina;
        private bool _isBlocking;
        private float _lastAttackTime;
        private float _dodgeUntil;
        private Vector3 _dodgeDir;

        public float CurrentHealth => _health;
        public float MaxHealth => maxHealth;
        public float CurrentStamina => _stamina;
        public float MaxStamina => maxStamina;
        public bool IsAlive => _health > 0f;
        public bool IsBlocking => _isBlocking;
        public bool IsDodging => Time.time < _dodgeUntil;
        public PlayerTelemetry Telemetry => _telemetry;

        private void Awake()
        {
            _cc = GetComponent<CharacterController>();
            _telemetry = GetComponent<PlayerTelemetry>();
            if (animator == null) animator = GetComponentInChildren<Animator>();
            if (cameraTransform == null && Camera.main != null) cameraTransform = Camera.main.transform;
            if (Camera.main != null)
            {
                var tpCam = Camera.main.gameObject.GetComponent<ThirdPersonCamera>();
                if (tpCam == null)
                {
                    tpCam = Camera.main.gameObject.AddComponent<ThirdPersonCamera>();
                }
                tpCam.SetTarget(transform);
                cameraTransform = Camera.main.transform;
            }
            _health = maxHealth;
            _stamina = maxStamina;

            Color playerColor = LowPolyCharacterStyler.GetArchetypeColor("player");
            LowPolyCharacterStyler.ApplyLowPolyVisual(
                host: gameObject,
                archetypeId: "player",
                displayTitle: "CAPER RANGER",
                accentColor: playerColor,
                localFootOffsetY: -1.0f,
                nameplateOverheadY: 1.42f,
                ringRadius: 0.85f
            );
            _nameplate = GetComponent<CharacterNameplate>();
            _nameplate?.SetHealthRatio(1.0f);
        }

        private void Update()
        {
            if (!IsAlive) return;

            ReadInputs();
            MoveCharacter();
            RegenerateStamina();
        }

        private void ReadInputs()
        {
            var kb = Keyboard.current;
            var mouse = Mouse.current;
            if (kb == null) return;

            bool blockInput = (mouse != null && mouse.rightButton.isPressed) || kb.leftShiftKey.isPressed;
            if (blockInput && !_isBlocking && _stamina >= blockStaminaCost)
            {
                _isBlocking = true;
                _telemetry.RecordDefensiveAction(blockStaminaCost);
                _stamina = Mathf.Max(0f, _stamina - blockStaminaCost);
            }
            else if (!blockInput)
            {
                _isBlocking = false;
            }

            if ((mouse != null && mouse.leftButton.wasPressedThisFrame) || kb.jKey.wasPressedThisFrame)
            {
                TryAttack();
            }

            if (kb.spaceKey.wasPressedThisFrame && Time.time > _dodgeUntil && _stamina >= dodgeStaminaCost)
            {
                StartDodge(kb);
            }
        }

        private void MoveCharacter()
        {
            var kb = Keyboard.current;
            Vector2 moveInput = Vector2.zero;
            if (kb != null)
            {
                if (kb.wKey.isPressed || kb.upArrowKey.isPressed) moveInput.y += 1f;
                if (kb.sKey.isPressed || kb.downArrowKey.isPressed) moveInput.y -= 1f;
                if (kb.dKey.isPressed || kb.rightArrowKey.isPressed) moveInput.x += 1f;
                if (kb.aKey.isPressed || kb.leftArrowKey.isPressed) moveInput.x -= 1f;
            }

            Vector3 camForward = cameraTransform != null ? cameraTransform.forward : Vector3.forward;
            Vector3 camRight = cameraTransform != null ? cameraTransform.right : Vector3.right;
            camForward.y = 0f;
            camRight.y = 0f;
            camForward.Normalize();
            camRight.Normalize();

            Vector3 moveDir = (camForward * moveInput.y + camRight * moveInput.x).normalized;

            if (Time.time < _dodgeUntil)
            {
                _cc.Move(_dodgeDir * dodgeSpeed * Time.deltaTime);
            }
            else
            {
                float activeSpeed = _isBlocking ? moveSpeed * 0.55f : moveSpeed;
                _cc.Move(moveDir * activeSpeed * Time.deltaTime);
                if (moveDir.sqrMagnitude > 0.01f)
                {
                    transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(moveDir), Time.deltaTime * 12f);
                }
            }

            if (_cc.isGrounded && _velocity.y < 0f) _velocity.y = -2f;
            _velocity.y += gravity * Time.deltaTime;
            _cc.Move(_velocity * Time.deltaTime);

            if (animator != null)
            {
                animator.SetFloat("Speed", moveDir.magnitude);
                animator.SetBool("IsBlocking", _isBlocking);
            }
        }

        private void TryAttack()
        {
            if (Time.time - _lastAttackTime < 0.45f || _stamina < attackCost) return;
            _lastAttackTime = Time.time;
            _stamina = Mathf.Max(0f, _stamina - attackCost);
            _telemetry.RecordOffensiveAction(attackCost);

            // Face camera look direction when swinging so mouse aim directs attacks
            if (cameraTransform != null)
            {
                Vector3 lookFwd = cameraTransform.forward;
                lookFwd.y = 0f;
                if (lookFwd.sqrMagnitude > 0.001f)
                {
                    transform.rotation = Quaternion.LookRotation(lookFwd.normalized);
                }
            }

            if (animator != null) animator.SetTrigger("Attack");

            Collider[] hits = Physics.OverlapSphere(transform.position + transform.forward * 1.1f, attackRange, enemyLayerMask);
            foreach (var hit in hits)
            {
                var enemy = hit.GetComponentInParent<EnemyController>();
                if (enemy != null && !enemy.IsDefeated)
                {
                    enemy.TakeDamage(attackDamage);
                    _telemetry.RecordDamageDealt(attackDamage);
                }
            }
        }

        private void StartDodge(Keyboard kb)
        {
            _stamina = Mathf.Max(0f, _stamina - dodgeStaminaCost);
            _telemetry.RecordEvasiveAction(dodgeStaminaCost);
            _dodgeUntil = Time.time + 0.28f;
            _dodgeDir = transform.forward;
            if (animator != null) animator.SetTrigger("Dodge");
        }

        public void ReceiveDamage(float rawDamage)
        {
            if (!IsAlive) return;
            if (Time.time < _dodgeUntil)
            {
                // Clean dodge i-frame mitigates incoming hit.
                _telemetry.RecordDamageTaken(0f, rawDamage);
                FloatingCombatText.Spawn(transform.position + Vector3.up * 1.4f, "DODGED!", new Color(0.98f, 0.80f, 0.08f));
                return;
            }

            float mitigated = _isBlocking ? rawDamage * blockMitigationRatio : 0f;
            float applied = Mathf.Max(0f, rawDamage - mitigated);
            _health = Mathf.Max(0f, _health - applied);
            _nameplate?.SetHealthRatio(_health / Mathf.Max(1f, maxHealth));
            _telemetry.RecordDamageTaken(applied, mitigated);

            if (mitigated > 0.5f)
            {
                FloatingCombatText.Spawn(transform.position + Vector3.up * 1.4f, $"BLOCK -{applied:F0} ({mitigated:F0} blocked)", new Color(0.38f, 0.65f, 0.98f));
            }
            else
            {
                FloatingCombatText.Spawn(transform.position + Vector3.up * 1.4f, $"-{applied:F0} HP", new Color(0.95f, 0.25f, 0.25f));
            }

            if (animator != null) animator.SetTrigger("Hit");
        }

        public void ResetForEncounter()
        {
            _health = maxHealth;
            _stamina = maxStamina;
            _nameplate?.SetHealthRatio(1.0f);
        }

        private void RegenerateStamina()
        {
            if (!_isBlocking && Time.time > _dodgeUntil && _stamina < maxStamina)
            {
                float prev = _stamina;
                _stamina = Mathf.Min(maxStamina, _stamina + staminaRegenRate * Time.deltaTime);
                _telemetry.RecordResourceRegenerated(_stamina - prev);
            }
        }
    }
}
