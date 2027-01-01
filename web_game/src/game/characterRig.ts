import * as THREE from 'three';
import { OBJLoader } from 'three/examples/jsm/loaders/OBJLoader.js';
import { CHARACTER_ACCENTS, ENCOUNTER_CONSTANTS } from './constants';

const objCache = new Map<string, Promise<THREE.Group | null>>();

function loadSharedObj(modelFile: string): Promise<THREE.Group | null> {
  const existing = objCache.get(modelFile);
  if (existing) return existing;
  const base = import.meta.env.BASE_URL || './';
  const loader = new OBJLoader();
  const promise = new Promise<THREE.Group | null>((resolve) => {
    loader.load(
      `${base}models/${modelFile}`,
      (group) => resolve(group),
      undefined,
      () => resolve(null)
    );
  });
  objCache.set(modelFile, promise);
  return promise;
}

function buildFallbackMesh(roleKey: string, accentHex: number): THREE.Group {
  const g = new THREE.Group();
  const h = roleKey === 'commander' ? 2.15 : roleKey === 'elite' ? 1.98 : roleKey === 'scout' ? 1.68 : 1.8;
  const w = roleKey === 'elite' ? 0.56 : roleKey === 'commander' ? 0.5 : 0.42;

  const mat = new THREE.MeshStandardMaterial({ color: roleKey === 'player' ? 0x334155 : 0x3b3532, roughness: 0.72, metalness: 0.15 });
  const accentMat = new THREE.MeshStandardMaterial({ color: accentHex, emissive: accentHex, emissiveIntensity: 0.25, roughness: 0.45 });

  const body = new THREE.Mesh(new THREE.BoxGeometry(w * 1.4, h * 0.48, w * 0.85), mat);
  body.position.y = h * 0.56;
  body.castShadow = true;
  g.add(body);

  const head = new THREE.Mesh(new THREE.BoxGeometry(w * 0.8, w * 0.8, w * 0.8), accentMat);
  head.position.y = h * 0.9;
  head.castShadow = true;
  g.add(head);

  const cloak = new THREE.Mesh(new THREE.BoxGeometry(w * 1.25, h * 0.34, 0.14), accentMat);
  cloak.position.set(0, h * 0.52, -w * 0.46);
  g.add(cloak);

  const legGeo = new THREE.BoxGeometry(w * 0.45, h * 0.36, w * 0.45);
  const legL = new THREE.Mesh(legGeo, mat);
  legL.position.set(-w * 0.32, h * 0.18, 0);
  const legR = new THREE.Mesh(legGeo, mat);
  legR.position.set(w * 0.32, h * 0.18, 0);
  g.add(legL, legR);
  return g;
}

function applyStylizedMaterialsAndOutline(
  source: THREE.Group,
  roleKey: string,
  accentHex: number
): { bodyGroup: THREE.Group; baseMaterials: THREE.MeshStandardMaterial[] } {
  const bodyGroup = new THREE.Group();
  const baseMaterials: THREE.MeshStandardMaterial[] = [];

  const bodyColor = roleKey === 'player' ? 0x1e293b : roleKey === 'commander' ? 0x2e1065 : roleKey === 'elite' ? 0x431407 : roleKey === 'guard' ? 0x172554 : 0x3f3f46;
  const trimMix = roleKey === 'player' ? 0x334155 : bodyColor;

  const outlineMat = new THREE.MeshBasicMaterial({
    color: 0x05080f,
    side: THREE.BackSide,
  });

  let meshIdx = 0;
  source.traverse((child) => {
    if (!(child instanceof THREE.Mesh)) return;
    meshIdx += 1;
    const isTrim = meshIdx % 2 === 0;
    const col = isTrim ? accentHex : trimMix;
    const mat = new THREE.MeshStandardMaterial({
      color: col,
      emissive: isTrim ? accentHex : 0x000000,
      emissiveIntensity: isTrim ? (roleKey === 'player' ? 0.16 : 0.22) : 0,
      roughness: isTrim ? 0.42 : 0.72,
      metalness: isTrim ? 0.35 : 0.15,
    });
    const clone = new THREE.Mesh(child.geometry, mat);
    clone.position.copy(child.position);
    clone.rotation.copy(child.rotation);
    clone.scale.copy(child.scale);
    clone.castShadow = true;
    clone.receiveShadow = true;
    bodyGroup.add(clone);
    baseMaterials.push(mat);

    // Inverted-hull cel outline matching Unity CAPER_Outline.shader (width ~0.022)
    const outline = new THREE.Mesh(child.geometry, outlineMat);
    outline.position.copy(child.position);
    outline.rotation.copy(child.rotation);
    outline.scale.copy(child.scale).multiplyScalar(1.032);
    bodyGroup.add(outline);
  });

  return { bodyGroup, baseMaterials };
}

export interface CharacterRigOptions {
  roleKey: string; // 'player' | 'scout' | 'guard' | 'elite' | 'commander'
  label: string;
  showOverheadBar: boolean;
}

/** Visual rig combining original Unity OBJ mesh, cel outline, weapon arc, ground ring & overhead HP bar. */
export class CharacterRig {
  public readonly root = new THREE.Group();
  private readonly modelPivot = new THREE.Group();
  private readonly weaponPivot = new THREE.Group();
  private readonly slashArc: THREE.Mesh;
  private readonly shieldMesh: THREE.Mesh;
  private readonly groundRing: THREE.Mesh;
  private readonly auraRing: THREE.Mesh | null = null;
  private readonly overheadSprite: THREE.Sprite | null = null;
  private readonly overheadCanvas: HTMLCanvasElement | null = null;
  private readonly overheadTex: THREE.CanvasTexture | null = null;
  private bodyMaterials: THREE.MeshStandardMaterial[] = [];
  private disposed = false;
  private lastHpRatio = -1;
  private lastBuffState = false;
  private lastStateTag = '';
  private readonly accentHex: number;
  private readonly accentCss: string;

  constructor(private readonly options: CharacterRigOptions) {
    const info = CHARACTER_ACCENTS[options.roleKey] ?? CHARACTER_ACCENTS.guard;
    this.accentHex = info.hex;
    this.accentCss = info.css;

    this.root.add(this.modelPivot);

    // Ground accent ring
    const ringGeo = new THREE.RingGeometry(0.58, 0.72, 28);
    ringGeo.rotateX(-Math.PI / 2);
    const ringMat = new THREE.MeshBasicMaterial({
      color: this.accentHex,
      transparent: true,
      opacity: options.roleKey === 'player' ? 0.55 : 0.42,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.groundRing = new THREE.Mesh(ringGeo, ringMat);
    this.groundRing.position.y = 0.03;
    this.root.add(this.groundRing);

    // Commander aura pulsing ring
    if (options.roleKey === 'commander') {
      const auraGeo = new THREE.RingGeometry(ENCOUNTER_CONSTANTS.commanderAuraRadius - 0.16, ENCOUNTER_CONSTANTS.commanderAuraRadius, 48);
      auraGeo.rotateX(-Math.PI / 2);
      const auraMat = new THREE.MeshBasicMaterial({
        color: 0xd945f0,
        transparent: true,
        opacity: 0.24,
        side: THREE.DoubleSide,
        depthWrite: false,
      });
      this.auraRing = new THREE.Mesh(auraGeo, auraMat);
      this.auraRing.position.y = 0.04;
      this.root.add(this.auraRing);
    }

    // Weapon blade + slash arc
    const bladeLen = options.roleKey === 'elite' ? 1.55 : options.roleKey === 'commander' ? 1.48 : options.roleKey === 'scout' ? 0.92 : 1.15;
    const bladeGeo = new THREE.BoxGeometry(0.11, 0.11, bladeLen);
    const bladeMat = new THREE.MeshStandardMaterial({
      color: options.roleKey === 'player' ? 0xe2e8f0 : 0x94a3b8,
      emissive: this.accentHex,
      emissiveIntensity: 0.18,
      metalness: 0.75,
      roughness: 0.25,
    });
    const blade = new THREE.Mesh(bladeGeo, bladeMat);
    blade.position.set(0, 0, bladeLen * 0.5);
    blade.castShadow = true;
    this.weaponPivot.add(blade);
    this.weaponPivot.position.set(0.46, 1.08, 0.22);
    this.modelPivot.add(this.weaponPivot);

    const arcGeo = new THREE.RingGeometry(0.9, 2.0, 20, 1, -Math.PI * 0.42, Math.PI * 0.84);
    arcGeo.rotateX(-Math.PI / 2);
    arcGeo.rotateY(Math.PI / 2);
    const arcMat = new THREE.MeshBasicMaterial({
      color: this.accentHex,
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
      depthWrite: false,
    });
    this.slashArc = new THREE.Mesh(arcGeo, arcMat);
    this.slashArc.position.set(0, 1.05, 0.35);
    this.root.add(this.slashArc);

    // Shield indicator (visible when blocking/guarding)
    const shieldGeo = new THREE.BoxGeometry(0.75, 0.95, 0.12);
    const shieldMat = new THREE.MeshStandardMaterial({
      color: options.roleKey === 'player' ? 0x38bdf8 : this.accentHex,
      emissive: options.roleKey === 'player' ? 0x0ea5e9 : this.accentHex,
      emissiveIntensity: 0.32,
      transparent: true,
      opacity: 0.85,
      roughness: 0.35,
      metalness: 0.5,
    });
    this.shieldMesh = new THREE.Mesh(shieldGeo, shieldMat);
    this.shieldMesh.position.set(0, 1.12, 0.62);
    this.shieldMesh.visible = false;
    this.modelPivot.add(this.shieldMesh);

    // Start with procedural fallback instantly so characters are always visible on frame 1
    this.attachBody(buildFallbackMesh(options.roleKey, this.accentHex));

    // Swap in original Unity OBJ mesh when loaded
    void loadSharedObj(info.modelFile).then((loaded) => {
      if (!loaded || this.disposed) return;
      const styled = applyStylizedMaterialsAndOutline(loaded, options.roleKey, this.accentHex);
      styled.bodyGroup.scale.setScalar(info.scale);
      this.clearModelPivotBody();
      this.modelPivot.add(styled.bodyGroup);
      this.bodyMaterials = styled.baseMaterials;
    });

    // Overhead nameplate & HP bar
    if (options.showOverheadBar) {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 68;
      this.overheadCanvas = canvas;
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      this.overheadTex = tex;
      const sMat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false, depthWrite: false });
      const sprite = new THREE.Sprite(sMat);
      sprite.position.set(0, info.overheadY, 0);
      sprite.scale.set(2.15, 0.56, 1);
      sprite.renderOrder = 15;
      this.overheadSprite = sprite;
      this.root.add(sprite);
      this.drawOverheadBar(1, false, '');
    }
  }

  private bodyNode: THREE.Group | null = null;

  private clearModelPivotBody(): void {
    if (this.bodyNode) {
      this.modelPivot.remove(this.bodyNode);
      this.bodyNode = null;
    }
    this.bodyMaterials = [];
  }

  private attachBody(group: THREE.Group): void {
    this.clearModelPivotBody();
    group.traverse((c) => {
      if (c instanceof THREE.Mesh && c.material instanceof THREE.MeshStandardMaterial) {
        this.bodyMaterials.push(c.material);
      }
    });
    this.bodyNode = group;
    this.modelPivot.add(group);
  }

  private drawOverheadBar(hpRatio: number, buffed: boolean, stateTag: string): void {
    if (!this.overheadCanvas || !this.overheadTex) return;
    const ctx = this.overheadCanvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, 256, 68);

    const label = stateTag ? `${this.options.label} · ${stateTag}` : this.options.label;
    ctx.font = '700 18px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 4;
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.9)';
    ctx.strokeText(label, 128, 22);
    ctx.fillStyle = buffed ? '#f0abfc' : '#f1f5f9';
    ctx.fillText(label, 128, 22);

    // Health bar background
    const bx = 36;
    const by = 34;
    const bw = 184;
    const bh = 16;
    ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
    ctx.fillRect(bx, by, bw, bh);

    // Fill
    const clamped = Math.max(0, Math.min(1, hpRatio));
    ctx.fillStyle = this.accentCss;
    ctx.fillRect(bx + 2, by + 2, Math.max(0, (bw - 4) * clamped), bh - 4);

    // Border
    ctx.strokeStyle = buffed ? '#e879f9' : 'rgba(226, 232, 240, 0.55)';
    ctx.lineWidth = 2;
    ctx.strokeRect(bx, by, bw, bh);

    this.overheadTex.needsUpdate = true;
  }

  updatePose(params: {
    x: number;
    y: number;
    z: number;
    yawRad: number;
    moveSpeed: number;
    stridePhase: number;
    attackTimer: number;
    windupActive?: boolean;
    isBlockingOrGuarding: boolean;
    isDodging: boolean;
    hitFlashTimer: number;
    isDead: boolean;
    deathTimer?: number;
    hpRatio: number;
    isBuffed?: boolean;
    stateTag?: string;
    time: number;
  }): void {
    this.root.position.set(params.x, params.y, params.z);
    this.root.rotation.y = params.yawRad;

    if (params.isDead) {
      const fall = Math.min(1, (params.deathTimer ?? 0) * 2.8);
      this.modelPivot.rotation.x = fall * (Math.PI * 0.48);
      this.modelPivot.position.y = -fall * 0.35;
      this.shieldMesh.visible = false;
      (this.slashArc.material as THREE.MeshBasicMaterial).opacity = 0;
      if (this.overheadSprite) this.overheadSprite.visible = false;
      if (this.auraRing) this.auraRing.visible = false;
      return;
    }

    if (this.overheadSprite) this.overheadSprite.visible = true;
    const bob = params.moveSpeed > 0.2 ? Math.abs(Math.sin(params.stridePhase)) * 0.1 : Math.sin(params.time * 2.6) * 0.025;
    const lean = params.isDodging ? 0.48 : params.moveSpeed > 0.2 ? 0.12 : 0;
    this.modelPivot.position.y = bob;
    this.modelPivot.rotation.x = lean;
    this.modelPivot.rotation.z = params.moveSpeed > 0.2 ? Math.sin(params.stridePhase) * 0.05 : 0;

    // Weapon swing & windup telegraph
    if (params.windupActive) {
      this.weaponPivot.rotation.set(-0.95, 0.85, 0.2);
      this.weaponPivot.position.set(0.55, 1.38, 0.05);
    } else if (params.attackTimer > 0) {
      const p = 1 - Math.min(1, params.attackTimer / 0.24);
      this.weaponPivot.rotation.set(0.25, -1.55 + p * 3.1, 0);
      this.weaponPivot.position.set(0.46, 1.08, 0.3);
      (this.slashArc.material as THREE.MeshBasicMaterial).opacity = (1 - p) * 0.72;
      this.slashArc.rotation.y = -0.35 + p * 0.9;
    } else {
      this.weaponPivot.rotation.set(0.18, 0, 0);
      this.weaponPivot.position.set(0.46, 1.08, 0.22);
      (this.slashArc.material as THREE.MeshBasicMaterial).opacity = 0;
    }

    this.shieldMesh.visible = params.isBlockingOrGuarding;

    // Hit flash emissive pulse
    const flashing = params.hitFlashTimer > 0;
    for (const mat of this.bodyMaterials) {
      if (flashing) {
        mat.emissive.setHex(0xffffff);
        mat.emissiveIntensity = 0.85;
      } else {
        const isWindup = Boolean(params.windupActive);
        mat.emissive.setHex(isWindup ? 0xef4444 : this.accentHex);
        mat.emissiveIntensity = isWindup ? 0.48 : 0.14;
      }
    }

    // Commander aura pulse
    if (this.auraRing) {
      const mat = this.auraRing.material as THREE.MeshBasicMaterial;
      mat.opacity = 0.16 + 0.09 * Math.sin(params.time * 3.2);
    }

    // Overhead HP bar update (only redraw canvas when values change meaningfully)
    const buff = Boolean(params.isBuffed);
    const tag = params.stateTag ?? '';
    if (
      Math.abs(params.hpRatio - this.lastHpRatio) > 0.008 ||
      buff !== this.lastBuffState ||
      tag !== this.lastStateTag
    ) {
      this.lastHpRatio = params.hpRatio;
      this.lastBuffState = buff;
      this.lastStateTag = tag;
      this.drawOverheadBar(params.hpRatio, buff, tag);
    }
  }

  dispose(): void {
    this.disposed = true;
    this.overheadTex?.dispose();
  }
}
