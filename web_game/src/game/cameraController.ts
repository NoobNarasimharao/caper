import * as THREE from 'three';
import { CAMERA_CONSTANTS, type CircleObstacle } from './constants';
import { clampCameraDistanceForObstacles } from './collision';

/** Exact port of unity_game/CAPERGame/Assets/Scripts/Camera/ThirdPersonCamera.cs with drag orbit fallback. */
export class ThirdPersonCameraController {
  public yawRad = 0; // 0 => camera sits behind player (-Z looks toward +Z)
  public pitchDeg: number = CAMERA_CONSTANTS.defaultPitchDeg;
  public distance: number = CAMERA_CONSTANTS.defaultDistance;
  private smoothPos = new THREE.Vector3(0, 3.2, -5.5);
  private smoothTarget = new THREE.Vector3(0, CAMERA_CONSTANTS.targetHeightOffset, 0);
  private initialized = false;

  private isPointerLocked = false;
  private isDragging = false;
  private lastDragX = 0;
  private lastDragY = 0;

  private readonly onMouseMoveBound: (e: MouseEvent) => void;
  private readonly onMouseDownBound: (e: MouseEvent) => void;
  private readonly onMouseUpBound: () => void;
  private readonly onWheelBound: (e: WheelEvent) => void;
  private readonly onPointerLockChangeBound: () => void;

  constructor(
    public readonly camera: THREE.PerspectiveCamera,
    private readonly domElement: HTMLElement
  ) {
    this.onMouseMoveBound = (e) => this.handleMouseMove(e);
    this.onMouseDownBound = (e) => this.handleMouseDown(e);
    this.onMouseUpBound = () => { this.isDragging = false; };
    this.onWheelBound = (e) => this.handleWheel(e);
    this.onPointerLockChangeBound = () => {
      this.isPointerLocked = document.pointerLockElement === this.domElement;
    };
  }

  public active = false;

  attach(): void {
    window.addEventListener('mousemove', this.onMouseMoveBound);
    this.domElement.addEventListener('mousedown', this.onMouseDownBound);
    window.addEventListener('mouseup', this.onMouseUpBound);
    this.domElement.addEventListener('wheel', this.onWheelBound, { passive: true });
    document.addEventListener('pointerlockchange', this.onPointerLockChangeBound);
  }

  detach(): void {
    window.removeEventListener('mousemove', this.onMouseMoveBound);
    this.domElement.removeEventListener('mousedown', this.onMouseDownBound);
    window.removeEventListener('mouseup', this.onMouseUpBound);
    this.domElement.removeEventListener('wheel', this.onWheelBound);
    document.removeEventListener('pointerlockchange', this.onPointerLockChangeBound);
    this.unlockPointer();
  }

  requestPointerLock(): void {
    try {
      if (document.pointerLockElement !== this.domElement && typeof this.domElement.requestPointerLock === 'function') {
        const res = this.domElement.requestPointerLock() as unknown as Promise<void> | undefined;
        if (res && typeof res.catch === 'function') res.catch(() => {});
      }
    } catch {
      // Headless / iframe fallback cleanly uses drag orbit.
    }
  }

  unlockPointer(): void {
    try {
      if (document.pointerLockElement === this.domElement) {
        document.exitPointerLock();
      }
    } catch {
      // ignore
    }
    this.isPointerLocked = false;
    this.isDragging = false;
  }

  reset(yawRad = 0): void {
    this.yawRad = yawRad;
    this.pitchDeg = CAMERA_CONSTANTS.defaultPitchDeg;
    this.distance = CAMERA_CONSTANTS.defaultDistance;
    this.initialized = false;
  }

  get locked(): boolean {
    return this.isPointerLocked;
  }

  /** Forward XZ unit vector that camera is looking toward. */
  getForwardXZ(): { x: number; z: number } {
    return { x: Math.sin(this.yawRad), z: Math.cos(this.yawRad) };
  }

  /** Right XZ unit vector relative to camera heading. */
  getRightXZ(): { x: number; z: number } {
    // Forward = (sin yaw, cos yaw). Right in right-handed Three.js (Y-up) = forward x up = (-cos yaw, sin yaw).
    return { x: -Math.cos(this.yawRad), z: Math.sin(this.yawRad) };
  }

  private handleMouseMove(e: MouseEvent): void {
    if (!this.active) return;
    let dx = 0;
    let dy = 0;
    if (this.isPointerLocked) {
      dx = e.movementX;
      dy = e.movementY;
    } else if (this.isDragging) {
      dx = e.clientX - this.lastDragX;
      dy = e.clientY - this.lastDragY;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    } else {
      return;
    }
    const sensRad = (CAMERA_CONSTANTS.sensitivity * Math.PI) / 180;
    this.yawRad -= dx * sensRad;
    this.pitchDeg = Math.max(
      CAMERA_CONSTANTS.minPitchDeg,
      Math.min(CAMERA_CONSTANTS.maxPitchDeg, this.pitchDeg + dy * CAMERA_CONSTANTS.sensitivity)
    );
  }

  private handleMouseDown(e: MouseEvent): void {
    if (!this.active) return;
    if (e.button === 1 || (e.button === 2 && !this.isPointerLocked)) {
      this.isDragging = true;
      this.lastDragX = e.clientX;
      this.lastDragY = e.clientY;
    }
  }

  private handleWheel(e: WheelEvent): void {
    if (!this.active) return;
    const dir = Math.sign(e.deltaY);
    this.distance = Math.max(
      CAMERA_CONSTANTS.minDistance,
      Math.min(CAMERA_CONSTANTS.maxDistance, this.distance + dir * CAMERA_CONSTANTS.zoomStep)
    );
  }

  update(
    dt: number,
    playerX: number,
    playerY: number,
    playerZ: number,
    obstacles: CircleObstacle[],
    shakeIntensity = 0
  ): void {
    const pitchRad = (this.pitchDeg * Math.PI) / 180;
    const pivotX = playerX;
    const pivotY = playerY + CAMERA_CONSTANTS.targetHeightOffset;
    const pivotZ = playerZ;

    const horiz = Math.cos(pitchRad) * this.distance;
    const rawCamX = pivotX - Math.sin(this.yawRad) * horiz;
    const rawCamZ = pivotZ - Math.cos(this.yawRad) * horiz;
    const clampedDist = clampCameraDistanceForObstacles(
      pivotX,
      pivotZ,
      rawCamX,
      rawCamZ,
      this.distance,
      CAMERA_CONSTANTS.minDistance,
      obstacles
    );

    const clampedHoriz = Math.cos(pitchRad) * clampedDist;
    const desiredX = pivotX - Math.sin(this.yawRad) * clampedHoriz;
    const desiredY = Math.max(0.65, pivotY + Math.sin(pitchRad) * clampedDist);
    const desiredZ = pivotZ - Math.cos(this.yawRad) * clampedHoriz;

    if (!this.initialized) {
      this.smoothPos.set(desiredX, desiredY, desiredZ);
      this.smoothTarget.set(pivotX, pivotY, pivotZ);
      this.initialized = true;
    } else {
      const t = 1 - Math.exp(-CAMERA_CONSTANTS.followSmooth * dt);
      this.smoothPos.lerp(new THREE.Vector3(desiredX, desiredY, desiredZ), t);
      this.smoothTarget.lerp(new THREE.Vector3(pivotX, pivotY, pivotZ), t);
    }

    const sx = shakeIntensity > 0 ? (Math.random() - 0.5) * shakeIntensity : 0;
    const sy = shakeIntensity > 0 ? (Math.random() - 0.5) * shakeIntensity : 0;
    this.camera.position.set(this.smoothPos.x + sx, this.smoothPos.y + sy, this.smoothPos.z);
    this.camera.lookAt(this.smoothTarget);
  }
}
