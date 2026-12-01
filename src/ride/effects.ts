import * as THREE from 'three';

function puffTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = c.height = 32;
  const g = c.getContext('2d')!;
  const grad = g.createRadialGradient(16, 16, 1, 16, 16, 16);
  grad.addColorStop(0, 'rgba(255,255,255,0.95)');
  grad.addColorStop(1, 'rgba(255,255,255,0)');
  g.fillStyle = grad;
  g.fillRect(0, 0, 32, 32);
  return new THREE.CanvasTexture(c);
}

interface Puff {
  sprite: THREE.Sprite;
  vel: THREE.Vector3;
  life: number;
  max: number;
  size: number;
}

/** A small pool of dust and spray sprites kicked up by the rear wheel. */
export class Dust {
  private readonly puffs: Puff[] = [];
  private next = 0;

  constructor(scene: THREE.Scene, count = 70) {
    const tex = puffTexture();
    for (let i = 0; i < count; i++) {
      const mat = new THREE.SpriteMaterial({
        map: tex,
        transparent: true,
        depthWrite: false,
        opacity: 0,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.visible = false;
      scene.add(sprite);
      this.puffs.push({ sprite, vel: new THREE.Vector3(), life: 0, max: 1, size: 1 });
    }
  }

  emit(pos: THREE.Vector3, vel: THREE.Vector3, color: number, size: number, life: number): void {
    const p = this.puffs[this.next]!;
    this.next = (this.next + 1) % this.puffs.length;
    p.sprite.position.copy(pos);
    (p.sprite.material as THREE.SpriteMaterial).color.setHex(color);
    p.vel.copy(vel);
    p.life = p.max = life;
    p.size = size;
    p.sprite.visible = true;
  }

  update(dt: number): void {
    for (const p of this.puffs) {
      if (p.life <= 0) continue;
      p.life -= dt;
      if (p.life <= 0) {
        p.sprite.visible = false;
        continue;
      }
      const t = 1 - p.life / p.max;
      p.sprite.position.addScaledVector(p.vel, dt);
      p.vel.multiplyScalar(1 - 1.6 * dt);
      p.vel.y += 0.8 * dt;
      const s = p.size * (0.6 + t * 1.8);
      p.sprite.scale.set(s, s, 1);
      (p.sprite.material as THREE.SpriteMaterial).opacity = 0.55 * (1 - t) * Math.min(1, t * 8);
    }
  }
}

/** Tyre marks: a ring buffer of flat dark quads laid on the ground. */
export class Tracks {
  private readonly mesh: THREE.InstancedMesh;
  private next = 0;
  private readonly count: number;
  private readonly m = new THREE.Matrix4();

  constructor(scene: THREE.Scene, count = 420) {
    this.count = count;
    const geo = new THREE.PlaneGeometry(0.16, 0.7);
    geo.rotateX(-Math.PI / 2);
    const mat = new THREE.MeshBasicMaterial({
      color: 0x2a1c12,
      transparent: true,
      opacity: 0.2,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    });
    this.mesh = new THREE.InstancedMesh(geo, mat, count);
    this.mesh.frustumCulled = false;
    const hide = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < count; i++) this.mesh.setMatrixAt(i, hide);
    scene.add(this.mesh);
  }

  add(x: number, y: number, z: number, yawView: number, wide: number): void {
    this.m.compose(
      new THREE.Vector3(x, y + 0.04, z),
      new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), yawView),
      new THREE.Vector3(wide, 1, 1.2),
    );
    this.mesh.setMatrixAt(this.next, this.m);
    this.next = (this.next + 1) % this.count;
    this.mesh.instanceMatrix.needsUpdate = true;
  }

  clear(): void {
    const hide = new THREE.Matrix4().makeScale(0, 0, 0);
    for (let i = 0; i < this.count; i++) this.mesh.setMatrixAt(i, hide);
    this.mesh.instanceMatrix.needsUpdate = true;
  }
}
