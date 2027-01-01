import * as THREE from 'three';
import { ENCOUNTER_CONSTANTS, FREE_PLAY_ZONES, type CircleObstacle } from './constants';

export interface ZoneVisual {
  zoneId: string;
  regionId: string;
  ring: THREE.Mesh;
  beacon: THREE.Mesh;
  baseColor: number;
  baseOpacity: number;
}

export interface BuiltWorld {
  root: THREE.Group;
  obstacles: CircleObstacle[];
  zoneVisuals: ZoneVisual[];
  windmillBlade: THREE.Group | null;
  dispose: () => void;
}

function seededRand(seed: number): () => number {
  let s = seed >>> 0;
  return () => {
    s = (1664525 * s + 1013904223) >>> 0;
    return s / 4294967296;
  };
}

function createGroundTexture(palette: { base: string; alt: string; accent: string; grain: string }, repeat = 24): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = palette.base;
  ctx.fillRect(0, 0, 256, 256);

  const rnd = seededRand(1337);
  for (let i = 0; i < 650; i++) {
    ctx.fillStyle = i % 3 === 0 ? palette.alt : i % 3 === 1 ? palette.accent : palette.grain;
    ctx.globalAlpha = 0.14 + rnd() * 0.22;
    const r = 2 + rnd() * 14;
    ctx.beginPath();
    ctx.arc(rnd() * 256, rnd() * 256, r, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeat, repeat);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSkyDome(): THREE.Mesh {
  const c = document.createElement('canvas');
  c.width = 16;
  c.height = 256;
  const ctx = c.getContext('2d')!;
  const grad = ctx.createLinearGradient(0, 0, 0, 256);
  grad.addColorStop(0.0, '#10213d');
  grad.addColorStop(0.38, '#284a70');
  grad.addColorStop(0.62, '#6485a3');
  grad.addColorStop(0.76, '#b7c7d3');
  grad.addColorStop(1.0, '#4a5562');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 16, 256);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sky = new THREE.Mesh(
    new THREE.SphereGeometry(240, 24, 16),
    new THREE.MeshBasicMaterial({ map: tex, side: THREE.BackSide, fog: false })
  );
  return sky;
}

function addLighting(root: THREE.Group): void {
  const hemi = new THREE.HemisphereLight(0xb8d4f0, 0x3b4432, 0.92);
  root.add(hemi);

  const sun = new THREE.DirectionalLight(0xfff1d6, 1.45);
  sun.position.set(55, 78, -32);
  sun.castShadow = true;
  sun.shadow.mapSize.set(2048, 2048);
  sun.shadow.camera.near = 10;
  sun.shadow.camera.far = 210;
  const d = 88;
  sun.shadow.camera.left = -d;
  sun.shadow.camera.right = d;
  sun.shadow.camera.top = d;
  sun.shadow.camera.bottom = -d;
  sun.shadow.bias = -0.0005;
  root.add(sun);

  const rim = new THREE.DirectionalLight(0x7ca6d8, 0.42);
  rim.position.set(-45, 36, 60);
  root.add(rim);
}

function createPineTree(height: number, tint: number): THREE.Group {
  const g = new THREE.Group();
  const trunk = new THREE.Mesh(
    new THREE.CylinderGeometry(0.24, 0.36, height * 0.36, 7),
    new THREE.MeshStandardMaterial({ color: 0x543825, roughness: 0.92 })
  );
  trunk.position.y = height * 0.18;
  trunk.castShadow = true;
  trunk.receiveShadow = true;
  g.add(trunk);

  const foliageMat = new THREE.MeshStandardMaterial({ color: tint, roughness: 0.88, flatShading: true });
  for (let i = 0; i < 3; i++) {
    const r = (2.1 - i * 0.5) * (height / 7.5);
    const ch = height * (0.34 - i * 0.05);
    const cone = new THREE.Mesh(new THREE.ConeGeometry(r, ch, 7), foliageMat);
    cone.position.y = height * (0.36 + i * 0.22);
    cone.castShadow = true;
    cone.receiveShadow = true;
    g.add(cone);
  }
  return g;
}

function createBoulder(radius: number, stretchY: number, colorHex: number): THREE.Mesh {
  const geo = new THREE.DodecahedronGeometry(radius, 0);
  const rock = new THREE.Mesh(
    geo,
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.9, flatShading: true })
  );
  rock.scale.set(1.0 + Math.sin(radius * 3) * 0.18, stretchY, 1.0);
  rock.position.y = radius * stretchY * 0.42;
  rock.rotation.set(radius * 0.5, radius * 1.1, 0);
  rock.castShadow = true;
  rock.receiveShadow = true;
  return rock;
}

function createRuinedPillar(height: number): THREE.Group {
  const g = new THREE.Group();
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0x8a8796, roughness: 0.85, flatShading: true });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.45, 1.5), stoneMat);
  base.position.y = 0.225;
  base.castShadow = true;
  base.receiveShadow = true;
  g.add(base);

  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.54, height, 8), stoneMat);
  shaft.position.y = 0.45 + height * 0.5;
  shaft.castShadow = true;
  shaft.receiveShadow = true;
  g.add(shaft);

  if (height > 4.2) {
    const cap = new THREE.Mesh(new THREE.BoxGeometry(1.38, 0.35, 1.38), stoneMat);
    cap.position.y = 0.45 + height + 0.175;
    cap.castShadow = true;
    g.add(cap);
  }
  return g;
}

function createCottage(): THREE.Group {
  const g = new THREE.Group();
  const plaster = new THREE.MeshStandardMaterial({ color: 0xd6c7b2, roughness: 0.9 });
  const timber = new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.88 });
  const roofMat = new THREE.MeshStandardMaterial({ color: 0x7c2d12, roughness: 0.82, flatShading: true });

  const wall = new THREE.Mesh(new THREE.BoxGeometry(4.8, 3.1, 4.0), plaster);
  wall.position.y = 1.55;
  wall.castShadow = true;
  wall.receiveShadow = true;
  g.add(wall);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.1, 2.2, 4), roofMat);
  roof.position.y = 4.15;
  roof.rotation.y = Math.PI / 4;
  roof.castShadow = true;
  g.add(roof);

  const door = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.7, 0.16), timber);
  door.position.set(0, 0.85, 2.02);
  g.add(door);

  const winMat = new THREE.MeshBasicMaterial({ color: 0xfde68a });
  const win = new THREE.Mesh(new THREE.BoxGeometry(0.8, 0.72, 0.12), winMat);
  win.position.set(1.4, 1.75, 2.02);
  g.add(win);
  return g;
}

function createLanternPost(): THREE.Group {
  const g = new THREE.Group();
  const wood = new THREE.MeshStandardMaterial({ color: 0x452b18, roughness: 0.9 });
  const post = new THREE.Mesh(new THREE.CylinderGeometry(0.08, 0.12, 3.3, 6), wood);
  post.position.y = 1.65;
  post.castShadow = true;
  g.add(post);

  const arm = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.1, 0.1), wood);
  arm.position.set(0.32, 3.15, 0);
  g.add(arm);

  const glow = new THREE.Mesh(
    new THREE.BoxGeometry(0.28, 0.36, 0.28),
    new THREE.MeshBasicMaterial({ color: 0xfcd34d })
  );
  glow.position.set(0.62, 2.86, 0);
  g.add(glow);
  return g;
}

function makeBiomePatch(x: number, z: number, radius: number, colorHex: number): THREE.Mesh {
  const patch = new THREE.Mesh(
    new THREE.CircleGeometry(radius, 36),
    new THREE.MeshStandardMaterial({ color: colorHex, roughness: 0.98, polygonOffset: true, polygonOffsetFactor: -1 })
  );
  patch.rotation.x = -Math.PI / 2;
  patch.position.set(x, 0.012, z);
  patch.receiveShadow = true;
  return patch;
}

function makeRoadStrip(x1: number, z1: number, x2: number, z2: number, width = 3.2): THREE.Mesh {
  const len = Math.hypot(x2 - x1, z2 - z1);
  const mesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, len),
    new THREE.MeshStandardMaterial({ color: 0x8b7355, roughness: 0.96, polygonOffset: true, polygonOffsetFactor: -2 })
  );
  mesh.rotation.x = -Math.PI / 2;
  mesh.rotation.z = Math.atan2(x2 - x1, z2 - z1);
  mesh.position.set((x1 + x2) / 2, 0.018, (z1 + z2) / 2);
  mesh.receiveShadow = true;
  return mesh;
}

function makeLabelSprite(text: string, color: string): THREE.Sprite {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 96;
  const ctx = c.getContext('2d')!;
  ctx.font = '800 32px Inter, system-ui, sans-serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.lineWidth = 7;
  ctx.strokeStyle = 'rgba(2, 6, 23, 0.88)';
  ctx.strokeText(text, 256, 48);
  ctx.fillStyle = color;
  ctx.fillText(text, 256, 48);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthTest: false }));
  sp.scale.set(9.5, 1.8, 1);
  return sp;
}

/** Build the full explorable 4-region Free Play world matching Unity zone layout. */
export function buildFreePlayWorld(): BuiltWorld {
  const root = new THREE.Group();
  const obstacles: CircleObstacle[] = [];
  const zoneVisuals: ZoneVisual[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  root.add(createSkyDome());
  addLighting(root);

  const groundTex = createGroundTexture({ base: '#455c37', alt: '#374c2c', accent: '#536b42', grain: '#2e3e24' }, 28);
  disposables.push(groundTex);
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({ map: groundTex, roughness: 0.96 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.receiveShadow = true;
  root.add(ground);

  // Distinct regional biome floor patches
  root.add(makeBiomePatch(20, 20, 28, 0x334d2c)); // Northern Forest mossy floor
  root.add(makeBiomePatch(60, 40, 29, 0x62666e)); // Rocky Mountains slate highland
  root.add(makeBiomePatch(-40, 45, 27, 0x676473)); // Ancient Ruins weathered stone
  root.add(makeBiomePatch(5, -35, 26, 0x6a6e43)); // Village Outskirts dry meadow

  // Cobblestone / dirt trails connecting central spawn (0,0) to each zone
  for (const z of FREE_PLAY_ZONES) {
    root.add(makeRoadStrip(0, 0, z.center.x, z.center.z, 3.0));
  }
  root.add(makeRoadStrip(20, 20, 60, 40, 2.6));

  // Spawn courtyard flagstones
  const centerPlate = new THREE.Mesh(
    new THREE.CylinderGeometry(6.5, 7.0, 0.08, 24),
    new THREE.MeshStandardMaterial({ color: 0x737373, roughness: 0.92 })
  );
  centerPlate.position.set(0, 0.03, 0);
  centerPlate.receiveShadow = true;
  root.add(centerPlate);

  // Zone trigger rings + beacons + world-space signifiers
  for (const z of FREE_PLAY_ZONES) {
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(z.triggerRadius - 0.35, z.triggerRadius, 48),
      new THREE.MeshBasicMaterial({ color: z.accentHex, transparent: true, opacity: 0.62, side: THREE.DoubleSide, depthWrite: false })
    );
    ring.rotation.x = -Math.PI / 2;
    ring.position.set(z.center.x, 0.05, z.center.z);
    root.add(ring);

    const beacon = new THREE.Mesh(
      new THREE.CylinderGeometry(0.18, 0.38, 12, 12, 1, true),
      new THREE.MeshBasicMaterial({ color: z.accentHex, transparent: true, opacity: 0.14, side: THREE.DoubleSide, depthWrite: false })
    );
    beacon.position.set(z.center.x, 6, z.center.z);
    root.add(beacon);

    const lbl = makeLabelSprite(z.label.toUpperCase(), `#${z.accentHex.toString(16).padStart(6, '0')}`);
    lbl.position.set(z.center.x, 6.2, z.center.z);
    root.add(lbl);

    zoneVisuals.push({ zoneId: z.zoneId, regionId: z.regionId, ring, beacon, baseColor: z.accentHex, baseOpacity: 0.62 });
  }

  const nearZone = (x: number, z: number, pad: number): boolean => {
    if (Math.hypot(x, z) < 9.5) return true;
    for (const zn of FREE_PLAY_ZONES) {
      if (Math.hypot(x - zn.center.x, z - zn.center.z) < zn.triggerRadius + pad) return true;
    }
    return false;
  };

  const rnd = seededRand(4242);

  // 1. Northern Forest pines
  for (let i = 0; i < 42; i++) {
    const x = -6 + rnd() * 54;
    const z = -6 + rnd() * 58;
    if (nearZone(x, z, 5.5)) continue;
    const h = 6.2 + rnd() * 4.2;
    const tint = i % 3 === 0 ? 0x1e4620 : i % 3 === 1 ? 0x2a5c2c : 0x224b33;
    const tree = createPineTree(h, tint);
    tree.position.set(x, 0, z);
    root.add(tree);
    obstacles.push({ x, z, radius: 0.68, height: h, kind: 'tree' });
  }

  // 2. Rocky Mountains boulders & crag spires
  for (let i = 0; i < 34; i++) {
    const x = 36 + rnd() * 54;
    const z = 14 + rnd() * 56;
    if (nearZone(x, z, 6.5)) continue;
    const rad = 1.2 + rnd() * 2.1;
    const stretch = 0.8 + rnd() * 1.1;
    const rock = createBoulder(rad, stretch, i % 2 === 0 ? 0x64748b : 0x475569);
    rock.position.x = x;
    rock.position.z = z;
    root.add(rock);
    obstacles.push({ x, z, radius: rad * 0.9, height: rad * stretch * 1.2, kind: 'rock' });
  }
  // Distant highland mountain silhouette ridge
  for (let i = 0; i < 12; i++) {
    const ang = (i / 12) * Math.PI * 2;
    const peak = new THREE.Mesh(
      new THREE.ConeGeometry(18 + rnd() * 14, 24 + rnd() * 22, 6),
      new THREE.MeshStandardMaterial({ color: 0x3b4454, roughness: 0.95, flatShading: true })
    );
    peak.position.set(Math.cos(ang) * 116, 10, Math.sin(ang) * 116);
    root.add(peak);
  }

  // 3. Ancient Ruins monolithic colonnade & broken arch
  const ruinAngles = [0, 0.72, 1.45, 2.35, 3.1, 3.85, 4.72, 5.55];
  for (let i = 0; i < ruinAngles.length; i++) {
    const a = ruinAngles[i];
    const px = -40 + Math.cos(a) * 14.5;
    const pz = 45 + Math.sin(a) * 14.5;
    const h = i % 2 === 0 ? 5.1 : 3.2 + (i % 3) * 0.7;
    const pillar = createRuinedPillar(h);
    pillar.position.set(px, 0, pz);
    root.add(pillar);
    obstacles.push({ x: px, z: pz, radius: 0.88, height: h + 0.5, kind: 'pillar' });
  }
  // Ruin arch lintel
  const lintel = new THREE.Mesh(
    new THREE.BoxGeometry(8.5, 0.85, 1.4),
    new THREE.MeshStandardMaterial({ color: 0x7a7688, roughness: 0.88, flatShading: true })
  );
  lintel.position.set(-40, 6.0, 59.2);
  lintel.castShadow = true;
  root.add(lintel);

  // 4. Village Outskirts cottages, lantern posts & windmill
  const cottageCoords: Array<[number, number, number]> = [
    [-10, -48, 0.4],
    [22, -49, -0.55],
    [24, -28, -1.6],
  ];
  for (const [cx, cz, rot] of cottageCoords) {
    const c = createCottage();
    c.position.set(cx, 0, cz);
    c.rotation.y = rot;
    root.add(c);
    obstacles.push({ x: cx, z: cz, radius: 3.1, height: 4.5, kind: 'cottage' });
  }

  // Lantern posts along main paths
  const lanterns: Array<[number, number]> = [
    [6, 5], [14, 15], [3, -10], [4, -24], [-13, 14], [-28, 32], [38, 29],
  ];
  for (const [lx, lz] of lanterns) {
    const post = createLanternPost();
    post.position.set(lx, 0, lz);
    root.add(post);
    obstacles.push({ x: lx, z: lz, radius: 0.28, height: 3.3, kind: 'lantern' });
  }

  // Spinning windmill landmark near Village Outskirts
  const millGroup = new THREE.Group();
  millGroup.position.set(-18, 0, -24);
  const millTower = new THREE.Mesh(
    new THREE.CylinderGeometry(1.7, 2.7, 9.0, 8),
    new THREE.MeshStandardMaterial({ color: 0xc2b29f, roughness: 0.9, flatShading: true })
  );
  millTower.position.y = 4.5;
  millTower.castShadow = true;
  millGroup.add(millTower);
  const millCap = new THREE.Mesh(
    new THREE.ConeGeometry(2.3, 2.3, 8),
    new THREE.MeshStandardMaterial({ color: 0x5c3a21, roughness: 0.85 })
  );
  millCap.position.y = 10.1;
  millGroup.add(millCap);
  const windmillBlade = new THREE.Group();
  windmillBlade.position.set(0, 7.6, 2.15);
  const bladeMat = new THREE.MeshStandardMaterial({ color: 0xede3d2, roughness: 0.8 });
  for (let i = 0; i < 4; i++) {
    const b = new THREE.Mesh(new THREE.BoxGeometry(0.42, 4.4, 0.08), bladeMat);
    b.position.y = 2.2;
    const arm = new THREE.Group();
    arm.rotation.z = (i * Math.PI) / 2;
    arm.add(b);
    windmillBlade.add(arm);
  }
  millGroup.add(windmillBlade);
  root.add(millGroup);
  obstacles.push({ x: -18, z: -24, radius: 2.9, height: 10.0, kind: 'cottage' });

  // Outer perimeter pines framing the world
  for (let i = 0; i < 36; i++) {
    const ang = (i / 36) * Math.PI * 2;
    const r = 88 + (i % 3) * 4;
    const t = createPineTree(8.5 + (i % 4), 0x1c3a22);
    t.position.set(Math.cos(ang) * r, 0, Math.sin(ang) * r);
    root.add(t);
  }

  return {
    root,
    obstacles,
    zoneVisuals,
    windmillBlade,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}

/**
 * Isolated symmetrical Stone Courtyard Arena used across ALL three Research Study conditions
 * so visual aesthetics never confound between Condition A, B, and C.
 */
export function buildStudyArenaWorld(): BuiltWorld {
  const root = new THREE.Group();
  const obstacles: CircleObstacle[] = [];
  const disposables: Array<{ dispose: () => void }> = [];

  root.add(createSkyDome());
  addLighting(root);

  const stoneTex = createGroundTexture({ base: '#525963', alt: '#454c54', accent: '#646c78', grain: '#3a4047' }, 14);
  disposables.push(stoneTex);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(ENCOUNTER_CONSTANTS.studyArenaRadius + 2.5, 48),
    new THREE.MeshStandardMaterial({ map: stoneTex, roughness: 0.9 })
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  root.add(floor);

  const outerMeadow = new THREE.Mesh(
    new THREE.PlaneGeometry(240, 240),
    new THREE.MeshStandardMaterial({ color: 0x35492e, roughness: 0.98 })
  );
  outerMeadow.rotation.x = -Math.PI / 2;
  outerMeadow.position.y = -0.05;
  root.add(outerMeadow);

  // Subtle carved combat ring
  const innerRing = new THREE.Mesh(
    new THREE.RingGeometry(ENCOUNTER_CONSTANTS.studyArenaRadius - 0.5, ENCOUNTER_CONSTANTS.studyArenaRadius, 64),
    new THREE.MeshBasicMaterial({ color: 0x94a3b8, transparent: true, opacity: 0.55, side: THREE.DoubleSide })
  );
  innerRing.rotation.x = -Math.PI / 2;
  innerRing.position.y = 0.03;
  root.add(innerRing);

  // 8 symmetrical boundary columns
  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2;
    const x = Math.cos(ang) * (ENCOUNTER_CONSTANTS.studyArenaRadius + 0.6);
    const z = Math.sin(ang) * (ENCOUNTER_CONSTANTS.studyArenaRadius + 0.6);
    const p = createRuinedPillar(i % 2 === 0 ? 5.2 : 3.9);
    p.position.set(x, 0, z);
    root.add(p);
    obstacles.push({ x, z, radius: 1.0, height: 5.5, kind: 'pillar' });
  }

  // 4 inner low-cover pillars symmetrical to center
  for (let i = 0; i < 4; i++) {
    const ang = Math.PI / 4 + (i * Math.PI) / 2;
    const x = Math.cos(ang) * 11.5;
    const z = Math.sin(ang) * 11.5;
    const p = createRuinedPillar(2.9);
    p.position.set(x, 0, z);
    root.add(p);
    obstacles.push({ x, z, radius: 0.9, height: 3.3, kind: 'pillar' });
  }

  // Perimeter trees framing horizon identically across all conditions
  for (let i = 0; i < 24; i++) {
    const ang = (i / 24) * Math.PI * 2;
    const t = createPineTree(8.5, 0x214426);
    t.position.set(Math.cos(ang) * 44, 0, Math.sin(ang) * 44);
    root.add(t);
  }

  return {
    root,
    obstacles,
    zoneVisuals: [],
    windmillBlade: null,
    dispose: () => {
      for (const d of disposables) d.dispose();
    },
  };
}
