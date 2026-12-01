import * as THREE from 'three';
import { GRIP, ZONES, groundHeight, hash2, zoneSurface, type Surface, type Trail } from './trail';
import { RIDE } from './tuning';

/** Sim x is mirrored into view x so that "right" in the sim is right on screen. */
export const vx = (x: number): number => -x;

const SURFACE_COLOR: Record<Surface, number> = {
  dirt: 0x9a6a3e,
  gravel: 0x9b8f80,
  rock: 0x5f6068,
  mud: 0x4a3322,
  grass: 0x8a8f3c,
};
export const DUST_COLOR: Record<Surface, number> = {
  dirt: 0xd8ad7a,
  gravel: 0xc9bfae,
  rock: 0xb9b6b0,
  mud: 0x6b4a30,
  grass: 0xb8b46a,
};

const OFFSETS = [
  -60, -30, -16, -9, -5, -3.4, -2.2, -1.2, -0.9, -0.6, 0, 0.6, 0.9, 1.2, 2.2, 3.4, 5, 8, 14, 40,
];

function surfaceColor(s: number, d: number, out: THREE.Color): THREE.Color {
  const ad = Math.abs(d);
  const base = new THREE.Color(
    SURFACE_COLOR[zoneSurface(Math.max(0, Math.min(RIDE.trailLength - 1, s)))],
  );
  const grass = new THREE.Color(SURFACE_COLOR.grass);
  const rut = Math.abs(ad - 0.9) < 0.15 ? 0.78 : 1; // two wheel ruts
  base.multiplyScalar(rut);
  if (ad < 2.6) return out.copy(base);
  if (ad < 3.6) return out.copy(base).lerp(grass, (ad - 2.6) / 1.0);
  // hillside: greener at the bottom, golden-brown high up
  const t = Math.min(1, (ad - 3.6) / 30);
  const hi = new THREE.Color(0x7a7a38);
  return out.copy(grass).lerp(hi, t * (d < 0 ? 0.8 : 0.3));
}

/** The ground ribbon plus scenery. Everything is stock materials and primitives. */
export function buildWorld(
  scene: THREE.Scene,
  trail: Trail,
): { sky: THREE.Object3D; mountains: THREE.Object3D } {
  // --- terrain ribbon, one cross-section every 2 m ---
  const rows = Math.floor(trail.n / 2);
  const cols = OFFSETS.length;
  const pos = new Float32Array(rows * cols * 3);
  const col = new Float32Array(rows * cols * 3);
  const c = new THREE.Color();
  for (let r = 0; r < rows; r++) {
    const s = r * 2;
    const i = Math.min(trail.n - 1, s);
    for (let k = 0; k < cols; k++) {
      const d = OFFSETS[k]!;
      const px = trail.x[i]! + trail.tz[i]! * d;
      const pz = trail.z[i]! - trail.tx[i]! * d;
      const surf = zoneSurface(s);
      const rough =
        Math.abs(d) < 3.3 ? (surf === 'rock' ? 0.07 : surf === 'gravel' ? 0.04 : 0.02) : 0.25;
      const y = groundHeight(trail, s, d) + hash2(r * 31 + 5, k * 17 + 3) * rough;
      const o = (r * cols + k) * 3;
      pos[o] = vx(px);
      pos[o + 1] = y;
      pos[o + 2] = pz;
      surfaceColor(s, d, c);
      const shade = 1 + hash2(r + 91, k + 7) * (Math.abs(d) < 3.3 ? 0.06 : 0.12);
      col[o] = c.r * shade;
      col[o + 1] = c.g * shade;
      col[o + 2] = c.b * shade;
    }
  }
  const idx: number[] = [];
  for (let r = 0; r < rows - 1; r++) {
    for (let k = 0; k < cols - 1; k++) {
      const a = r * cols + k;
      const b = a + 1;
      const cc = a + cols;
      const dd = cc + 1;
      // winding so the normal points up after the x mirror
      idx.push(a, b, cc, b, dd, cc);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  const ground = new THREE.Mesh(
    g,
    new THREE.MeshLambertMaterial({ vertexColors: true, side: THREE.DoubleSide }),
  );
  scene.add(ground);

  // --- trees (instanced cones + trunks) ---
  const treePlaces: { x: number; y: number; z: number; s: number }[] = [];
  for (let s = 0; s < trail.n - 1; s += 5) {
    for (let side = 0; side < 2; side++) {
      const n = hash2(s * 3 + side, 11);
      if (n < -0.15) continue;
      const left = side === 0;
      const d = left ? -(6 + (hash2(s, 5) * 0.5 + 0.5) * 24) : 11 + (hash2(s, 9) * 0.5 + 0.5) * 22;
      const i = Math.min(trail.n - 1, s);
      const px = trail.x[i]! + trail.tz[i]! * d;
      const pz = trail.z[i]! - trail.tx[i]! * d;
      treePlaces.push({
        x: vx(px),
        y: groundHeight(trail, s, d),
        z: pz,
        s: 0.8 + (hash2(s, 2) * 0.5 + 0.5) * 1.1,
      });
    }
  }
  const cone = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.5, 4.6, 7),
    new THREE.MeshLambertMaterial({ color: 0x3b6a3a }),
    treePlaces.length,
  );
  const cone2 = new THREE.InstancedMesh(
    new THREE.ConeGeometry(1.1, 3.4, 7),
    new THREE.MeshLambertMaterial({ color: 0x4d7d3a }),
    treePlaces.length,
  );
  const trunk = new THREE.InstancedMesh(
    new THREE.CylinderGeometry(0.16, 0.22, 1.6, 6),
    new THREE.MeshLambertMaterial({ color: 0x4a3426 }),
    treePlaces.length,
  );
  const m = new THREE.Matrix4();
  treePlaces.forEach((p, i) => {
    m.compose(
      new THREE.Vector3(p.x, p.y + 0.8 * p.s + 2.3 * p.s, p.z),
      new THREE.Quaternion(),
      new THREE.Vector3(p.s, p.s, p.s),
    );
    cone.setMatrixAt(i, m);
    m.compose(
      new THREE.Vector3(p.x, p.y + 0.8 * p.s + 4.3 * p.s, p.z),
      new THREE.Quaternion(),
      new THREE.Vector3(p.s, p.s, p.s),
    );
    cone2.setMatrixAt(i, m);
    m.compose(
      new THREE.Vector3(p.x, p.y + 0.8 * p.s, p.z),
      new THREE.Quaternion(),
      new THREE.Vector3(p.s, p.s, p.s),
    );
    trunk.setMatrixAt(i, m);
  });
  scene.add(cone, cone2, trunk);

  // --- loose rocks near the trail edge ---
  const rockPlaces: { x: number; y: number; z: number; s: number; r: number }[] = [];
  for (let s = 8; s < trail.n - 1; s += 6) {
    const n = hash2(s, 77);
    const surf = zoneSurface(s);
    if (n < (surf === 'rock' ? -0.3 : surf === 'gravel' ? 0.1 : 0.5)) continue;
    const side = hash2(s, 78) > 0 ? 1 : -1;
    const d = side * (3.6 + (hash2(s, 79) * 0.5 + 0.5) * 2.5);
    const i = Math.min(trail.n - 1, s);
    rockPlaces.push({
      x: vx(trail.x[i]! + trail.tz[i]! * d),
      y: groundHeight(trail, s, d),
      z: trail.z[i]! - trail.tx[i]! * d,
      s: 0.3 + (hash2(s, 80) * 0.5 + 0.5) * (surf === 'rock' ? 1.1 : 0.6),
      r: hash2(s, 81) * 3,
    });
  }
  const rocks = new THREE.InstancedMesh(
    new THREE.IcosahedronGeometry(1, 0),
    new THREE.MeshLambertMaterial({ color: 0x77757a, flatShading: true }),
    rockPlaces.length,
  );
  rockPlaces.forEach((p, i) => {
    m.compose(
      new THREE.Vector3(p.x, p.y + p.s * 0.4, p.z),
      new THREE.Quaternion().setFromEuler(new THREE.Euler(p.r, p.r * 1.7, 0)),
      new THREE.Vector3(p.s * 1.2, p.s * 0.8, p.s),
    );
    rocks.setMatrixAt(i, m);
  });
  scene.add(rocks);

  // --- puddles in the mud zone ---
  const puddleMat = new THREE.MeshStandardMaterial({
    color: 0x8fb0c2,
    roughness: 0.08,
    metalness: 0.1,
    transparent: true,
    opacity: 0.8,
  });
  for (const z of ZONES) {
    if (z.surface !== 'mud') continue;
    for (let s = z.from + 6; s < z.to - 4; s += 11) {
      const d = hash2(s, 33) * 1.8;
      const i = Math.min(trail.n - 1, s);
      const p = new THREE.Mesh(
        new THREE.CircleGeometry(0.9 + (hash2(s, 34) * 0.5 + 0.5) * 0.8, 14),
        puddleMat,
      );
      p.rotation.x = -Math.PI / 2;
      p.scale.set(1.3, 1, 1);
      p.position.set(
        vx(trail.x[i]! + trail.tz[i]! * d),
        groundHeight(trail, s, d) + 0.05,
        trail.z[i]! - trail.tx[i]! * d,
      );
      scene.add(p);
    }
  }

  // --- prayer flags across the trail, and a stupa at the start ---
  const flagCols = [0x2f6db5, 0xf4f1e8, 0xc9372c, 0x3f9a58, 0xf2c230];
  const flagGeo = new THREE.PlaneGeometry(0.45, 0.35);
  const flagMats = flagCols.map(
    (hex) => new THREE.MeshBasicMaterial({ color: hex, side: THREE.DoubleSide }),
  );
  const poleMat = new THREE.MeshLambertMaterial({ color: 0x6a5238 });
  for (const s of [70, 300, 520, 780]) {
    const i = s;
    const dir = (d: number) =>
      new THREE.Vector3(
        vx(trail.x[i]! + trail.tz[i]! * d),
        groundHeight(trail, s, d),
        trail.z[i]! - trail.tx[i]! * d,
      );
    const a = dir(-4.6).add(new THREE.Vector3(0, 5.2, 0));
    const b = dir(4.0).add(new THREE.Vector3(0, 4.6, 0));
    for (const e of [dir(-4.6), dir(4.0)]) {
      const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 5.4, 6), poleMat);
      pole.position.copy(e).add(new THREE.Vector3(0, 2.6, 0));
      scene.add(pole);
    }
    const yawView = Math.atan2(-trail.tx[i]!, trail.tz[i]!);
    for (let k = 0; k < 16; k++) {
      const t = (k + 0.5) / 16;
      const f = new THREE.Mesh(flagGeo, flagMats[k % flagMats.length]!);
      f.position.lerpVectors(a, b, t);
      f.position.y -= Math.sin(t * Math.PI) * 0.55 + 0.2;
      f.rotation.y = yawView;
      scene.add(f);
    }
  }
  {
    const d = -7.5;
    const p = new THREE.Vector3(
      vx(trail.x[6]! + trail.tz[6]! * d),
      groundHeight(trail, 6, d),
      trail.z[6]! - trail.tx[6]! * d,
    );
    const white = new THREE.MeshLambertMaterial({ color: 0xf1ead8 });
    const gold = new THREE.MeshLambertMaterial({ color: 0xd9a233 });
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.6, 0.8, 12), white);
    base.position.copy(p).add(new THREE.Vector3(0, 0.4, 0));
    const dome = new THREE.Mesh(
      new THREE.SphereGeometry(1.9, 14, 8, 0, Math.PI * 2, 0, Math.PI / 2),
      white,
    );
    dome.position.copy(p).add(new THREE.Vector3(0, 0.8, 0));
    const harm = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.8, 1.1), gold);
    harm.position.copy(p).add(new THREE.Vector3(0, 2.9, 0));
    const spire = new THREE.Mesh(new THREE.ConeGeometry(0.55, 2.2, 10), gold);
    spire.position.copy(p).add(new THREE.Vector3(0, 4.4, 0));
    scene.add(base, dome, harm, spire);
  }

  // --- sky dome and distant Himalaya (both follow the camera) ---
  const skyGeo = new THREE.SphereGeometry(1800, 20, 12);
  const skyCol: number[] = [];
  const top = new THREE.Color(0x4f6fa8);
  const mid = new THREE.Color(0xf0b27a);
  const low = new THREE.Color(0xf6d3a0);
  const sp = skyGeo.getAttribute('position');
  const tmp = new THREE.Color();
  for (let i = 0; i < sp.count; i++) {
    const h = sp.getY(i) / 1800;
    if (h > 0.25) tmp.copy(mid).lerp(top, Math.min(1, (h - 0.25) / 0.55));
    else tmp.copy(low).lerp(mid, Math.max(0, (h + 0.1) / 0.35));
    skyCol.push(tmp.r, tmp.g, tmp.b);
  }
  skyGeo.setAttribute('color', new THREE.Float32BufferAttribute(skyCol, 3));
  const sky = new THREE.Mesh(
    skyGeo,
    new THREE.MeshBasicMaterial({
      vertexColors: true,
      side: THREE.BackSide,
      fog: false,
      depthWrite: false,
    }),
  );
  sky.renderOrder = -2;
  scene.add(sky);

  const mountains = new THREE.Group();
  const rockM = new THREE.MeshLambertMaterial({ color: 0x9486a6, flatShading: true, fog: false });
  const snowM = new THREE.MeshLambertMaterial({ color: 0xfff1e2, flatShading: true, fog: false });
  for (let k = 0; k < 11; k++) {
    const ang = (k / 11) * Math.PI * 2 + hash2(k, 4) * 0.2;
    const h = 130 + (hash2(k, 5) * 0.5 + 0.5) * 150;
    const w = 120 + (hash2(k, 6) * 0.5 + 0.5) * 90;
    const grp = new THREE.Group();
    const body = new THREE.Mesh(new THREE.ConeGeometry(w, h, 6), rockM);
    body.position.y = h / 2;
    const capH = h * 0.38;
    const cap = new THREE.Mesh(new THREE.ConeGeometry(w * (capH / h) * 1.02, capH, 6), snowM);
    cap.position.y = h - capH / 2 + 0.5;
    grp.add(body, cap);
    grp.position.set(Math.cos(ang) * 1100, -60, Math.sin(ang) * 1100);
    mountains.add(grp);
  }
  scene.add(mountains);
  return { sky, mountains };
}

/** How dusty a surface is when ridden on, 0..1. */
export function dustiness(s: Surface): number {
  return s === 'dirt' ? 0.8 : s === 'gravel' ? 1 : s === 'rock' ? 0.35 : s === 'mud' ? 0.25 : 0.2;
}

export { GRIP };
