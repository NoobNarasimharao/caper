import * as THREE from 'three';

interface FloatingEntry {
  sprite: THREE.Sprite;
  material: THREE.SpriteMaterial;
  texture: THREE.CanvasTexture;
  age: number;
  lifetime: number;
  vy: number;
}

/** World-space billboard combat feedback matching Unity's FloatingCombatText. */
export class FloatingTextManager {
  private readonly entries: FloatingEntry[] = [];

  constructor(private readonly scene: THREE.Scene) {}

  spawn(text: string, x: number, y: number, z: number, color = '#f8fafc', scale = 1.0): void {
    const canvas = document.createElement('canvas');
    canvas.width = 256;
    canvas.height = 64;
    const ctx = canvas.getContext('2d');
    if (!ctx) return;

    ctx.clearRect(0, 0, canvas.width, canvas.height);
    ctx.font = '800 32px Inter, system-ui, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.lineWidth = 6;
    ctx.strokeStyle = 'rgba(2, 6, 23, 0.92)';
    ctx.strokeText(text, 128, 34);
    ctx.fillStyle = color;
    ctx.fillText(text, 128, 34);

    const texture = new THREE.CanvasTexture(canvas);
    texture.colorSpace = THREE.SRGBColorSpace;
    const material = new THREE.SpriteMaterial({
      map: texture,
      transparent: true,
      depthTest: false,
      depthWrite: false,
    });
    const sprite = new THREE.Sprite(material);
    sprite.position.set(x + (Math.random() - 0.5) * 0.35, y, z + (Math.random() - 0.5) * 0.35);
    sprite.scale.set(2.4 * scale, 0.6 * scale, 1);
    sprite.renderOrder = 20;
    this.scene.add(sprite);

    this.entries.push({ sprite, material, texture, age: 0, lifetime: 0.95, vy: 1.55 });
  }

  update(dt: number): void {
    for (let i = this.entries.length - 1; i >= 0; i--) {
      const e = this.entries[i];
      e.age += dt;
      if (e.age >= e.lifetime) {
        this.scene.remove(e.sprite);
        e.texture.dispose();
        e.material.dispose();
        this.entries.splice(i, 1);
        continue;
      }
      e.sprite.position.y += e.vy * dt;
      e.vy *= 0.94;
      const t = e.age / e.lifetime;
      e.material.opacity = t < 0.65 ? 1 : Math.max(0, 1 - (t - 0.65) / 0.35);
    }
  }

  clear(): void {
    for (const e of this.entries) {
      this.scene.remove(e.sprite);
      e.texture.dispose();
      e.material.dispose();
    }
    this.entries.length = 0;
  }
}
