using System;
using UnityEngine;
using UnityEngine.AI;
using CAPER.UI;

namespace CAPER.Enemies
{
    [RequireComponent(typeof(NavMeshAgent))]
    public class EnemyController : MonoBehaviour
    {
        public enum EnemyState { Idle, Chase, Attack, Staggered, Defeated }

        [Header("Configuration")]
        [SerializeField] private EnemyArchetype archetype;
        [SerializeField] private Animator animator;

        private NavMeshAgent _agent;
        private Transform _playerTarget;
        private CharacterNameplate _nameplate;
        private float _currentHealth;
        private float _lastAttackTime;
        private float _flankPhaseOffset;
        private EnemyState _state = EnemyState.Idle;

        public event Action<EnemyController> OnEnemyDefeated;
        public event Action<float> OnDamageDealtToPlayer;

        public EnemyArchetype Archetype => archetype;
        public bool IsDefeated => _state == EnemyState.Defeated;

        public void Initialize(EnemyArchetype assignedArchetype, Transform playerTransform)
        {
            archetype = assignedArchetype;
            _playerTarget = playerTransform;
            ApplyArchetypeStats();
        }

        private void Awake()
        {
            _agent = GetComponent<NavMeshAgent>();
            if (animator == null)
            {
                animator = GetComponentInChildren<Animator>();
            }
            _flankPhaseOffset = UnityEngine.Random.Range(0f, Mathf.PI * 2f);
            ApplyArchetypeStats();
        }

        private void ApplyArchetypeStats()
        {
            if (archetype == null) return;
            _currentHealth = archetype.maxHealth;

            Color archColor = LowPolyCharacterStyler.GetArchetypeColor(archetype.archetypeId);
            float overheadY = archetype.archetypeId == "commander" ? 2.85f : (archetype.archetypeId == "elite" ? 2.55f : 2.30f);
            bool usedLowPolyObj = LowPolyCharacterStyler.ApplyLowPolyVisual(
                host: gameObject,
                archetypeId: archetype.archetypeId,
                displayTitle: archetype.displayName.ToUpperInvariant(),
                accentColor: archColor,
                localFootOffsetY: 0.0f,
                nameplateOverheadY: overheadY,
                ringRadius: archetype.archetypeId == "commander" || archetype.archetypeId == "elite" ? 1.05f : 0.85f
            );
            _nameplate = GetComponent<CharacterNameplate>();
            _nameplate?.SetHealthRatio(1.0f);

            if (_agent != null)
            {
                _agent.speed = archetype.movementSpeed;
                _agent.stoppingDistance = Mathf.Max(1.2f, archetype.attackRange * 0.85f);
                _agent.baseOffset = usedLowPolyObj ? 0.0f : 1.0f;
            }
        }

        private void Update()
        {
            if (_state == EnemyState.Defeated || _playerTarget == null || archetype == null) return;

            float dist = Vector3.Distance(transform.position, _playerTarget.position);

            if (dist <= archetype.attackRange)
            {
                _state = EnemyState.Attack;
                if (_agent != null && _agent.isOnNavMesh) _agent.isStopped = true;
                FaceTarget();
                TryAttack();
            }
            else if (dist <= archetype.detectionRadius)
            {
                _state = EnemyState.Chase;
                if (_agent != null && _agent.isOnNavMesh)
                {
                    _agent.isStopped = false;
                    Vector3 destination = _playerTarget.position;
                    if (archetype.flankTendency > 0.6f)
                    {
                        Vector3 lateral = Vector3.Cross(Vector3.up, (_playerTarget.position - transform.position).normalized);
                        destination += lateral * (Mathf.Sin(Time.time * 1.3f + _flankPhaseOffset) * 1.5f);
                    }
                    _agent.SetDestination(destination);
                }
            }
            else
            {
                _state = EnemyState.Idle;
                if (_agent != null && _agent.isOnNavMesh) _agent.isStopped = true;
            }

            UpdateAnimator();
        }

        private void FaceTarget()
        {
            Vector3 dir = _playerTarget.position - transform.position;
            dir.y = 0f;
            if (dir.sqrMagnitude > 0.001f)
            {
                transform.rotation = Quaternion.Slerp(transform.rotation, Quaternion.LookRotation(dir), Time.deltaTime * 8f);
            }
        }

        private void TryAttack()
        {
            if (Time.time - _lastAttackTime < archetype.attackCooldown) return;
            _lastAttackTime = Time.time;

            if (animator != null) animator.SetTrigger("Attack");

            var playerHealth = _playerTarget.GetComponent<CAPER.Player.PlayerController>();
            if (playerHealth != null)
            {
                playerHealth.ReceiveDamage(archetype.attackDamage);
                OnDamageDealtToPlayer?.Invoke(archetype.attackDamage);
            }
        }

        public void TakeDamage(float amount)
        {
            if (_state == EnemyState.Defeated) return;
            float dmg = Mathf.Max(0f, amount);
            _currentHealth -= dmg;
            FloatingCombatText.Spawn(transform.position + Vector3.up * 1.8f, $"-{dmg:F0}", new Color(1.0f, 0.88f, 0.25f));
            if (archetype != null && archetype.maxHealth > 0f)
            {
                _nameplate?.SetHealthRatio(_currentHealth / archetype.maxHealth);
            }
            if (animator != null) animator.SetTrigger("Hit");

            if (_currentHealth <= 0f)
            {
                Die();
            }
        }

        private void Die()
        {
            _state = EnemyState.Defeated;
            if (_agent != null && _agent.isOnNavMesh)
            {
                _agent.isStopped = true;
                _agent.enabled = false;
            }
            if (animator != null) animator.SetBool("IsDead", true);
            OnEnemyDefeated?.Invoke(this);
            Destroy(gameObject, 2.0f);
        }

        private void UpdateAnimator()
        {
            if (animator == null || _agent == null) return;
            animator.SetFloat("Speed", _agent.velocity.magnitude);
        }
    }
}
