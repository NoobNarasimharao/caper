import type { CircleObstacle } from './constants';

export interface MovableBody {
  x: number;
  z: number;
  radius: number;
}

/** Resolve circle-vs-circle collisions against static environment obstacles and world bounds. */
export function resolveWorldCollisions(
  body: MovableBody,
  obstacles: CircleObstacle[],
  worldHalfExtent: number,
  arenaCenter?: { x: number; z: number; radius: number }
): void {
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    const dx = body.x - obs.x;
    const dz = body.z - obs.z;
    const minDist = body.radius + obs.radius;
    const dSq = dx * dx + dz * dz;
    if (dSq < minDist * minDist) {
      if (dSq < 1e-8) {
        body.x += minDist;
      } else {
        const d = Math.sqrt(dSq);
        const push = minDist - d;
        body.x += (dx / d) * push;
        body.z += (dz / d) * push;
      }
    }
  }

  if (arenaCenter) {
    const dx = body.x - arenaCenter.x;
    const dz = body.z - arenaCenter.z;
    const maxR = Math.max(2, arenaCenter.radius - body.radius);
    const dSq = dx * dx + dz * dz;
    if (dSq > maxR * maxR) {
      const d = Math.sqrt(dSq);
      body.x = arenaCenter.x + (dx / d) * maxR;
      body.z = arenaCenter.z + (dz / d) * maxR;
    }
  } else {
    const lim = Math.max(5, worldHalfExtent - body.radius);
    if (body.x > lim) body.x = lim;
    if (body.x < -lim) body.x = -lim;
    if (body.z > lim) body.z = lim;
    if (body.z < -lim) body.z = -lim;
  }
}

/** Pairwise separation between two dynamic actors (player/enemy or enemy/enemy). */
export function separateActors(a: MovableBody, b: MovableBody, aWeight = 0.5): void {
  const dx = a.x - b.x;
  const dz = a.z - b.z;
  const minDist = a.radius + b.radius;
  const dSq = dx * dx + dz * dz;
  if (dSq < minDist * minDist) {
    const nx = dSq < 1e-8 ? 1 : dx / Math.sqrt(dSq);
    const nz = dSq < 1e-8 ? 0 : dz / Math.sqrt(dSq);
    const overlap = minDist - Math.sqrt(Math.max(dSq, 0));
    a.x += nx * overlap * aWeight;
    a.z += nz * overlap * aWeight;
    b.x -= nx * overlap * (1 - aWeight);
    b.z -= nz * overlap * (1 - aWeight);
  }
}

/** Clamp camera distance when a tall obstacle sits between pivot and desired camera position. */
export function clampCameraDistanceForObstacles(
  pivotX: number,
  pivotZ: number,
  camX: number,
  camZ: number,
  desiredDist: number,
  minDist: number,
  obstacles: CircleObstacle[]
): number {
  const segX = camX - pivotX;
  const segZ = camZ - pivotZ;
  const segLenSq = segX * segX + segZ * segZ;
  if (segLenSq < 1e-6) return desiredDist;

  let bestDist = desiredDist;
  for (let i = 0; i < obstacles.length; i++) {
    const obs = obstacles[i];
    if (obs.height < 1.6) continue;
    const t = Math.max(0, Math.min(1, ((obs.x - pivotX) * segX + (obs.z - pivotZ) * segZ) / segLenSq));
    const closestX = pivotX + segX * t;
    const closestZ = pivotZ + segZ * t;
    const dx = obs.x - closestX;
    const dz = obs.z - closestZ;
    const hitR = obs.radius + 0.35;
    if (dx * dx + dz * dz < hitR * hitR) {
      const hitDist = Math.max(minDist, t * desiredDist - hitR * 0.5);
      if (hitDist < bestDist) bestDist = hitDist;
    }
  }
  return bestDist;
}

/** Deterministic angle-normalized difference in [-PI, PI]. */
export function angleDiff(target: number, current: number): number {
  let d = (target - current) % (Math.PI * 2);
  if (d > Math.PI) d -= Math.PI * 2;
  if (d < -Math.PI) d += Math.PI * 2;
  return d;
}

export function normalize2D(x: number, z: number): { x: number; z: number; len: number } {
  const len = Math.hypot(x, z);
  if (len < 1e-6) return { x: 0, z: 0, len: 0 };
  return { x: x / len, z: z / len, len };
}
