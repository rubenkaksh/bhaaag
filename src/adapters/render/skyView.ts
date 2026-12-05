import {
  AdditiveBlending,
  BackSide,
  BufferGeometry,
  CircleGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  Mesh,
  MeshBasicMaterial,
  NormalBlending,
  Object3D,
  Points,
  PointsMaterial,
  Quaternion,
  SphereGeometry,
  Vector3,
} from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { mulberry32 } from './decor/placeDecor';
import type { GraphicsTier } from './graphicsTier';
import { NEAR_BASE_TINT, skirtTopOffset } from './textureManifest';

// ADR 0005 D4: sunset sky, visible sun, clouds (the mountain rings live in backdrop.ts). Stock materials,
// vertex colours, no textures, no per-frame allocation. Fog is off for every piece here
// because the colours are already pre-fogged towards HAZE.

export const HAZE = '#eaa978';
const SKY_RADIUS = 500;
const SKY_SEED = 7;
const DEG = Math.PI / 180;
const FORWARD = new Vector3(0, 0, 1);

/** Sun direction: 32 degrees right of -Z and 8 degrees up (ADR 0006 L-SKY, was 5°). Decoupled from the key light. */
export const SUN_EL_DEG = 8;
export const SUN_AZ_DEG = 32;
const SUN_EL = SUN_EL_DEG * DEG;
const SUN_AZ = SUN_AZ_DEG * DEG;
export const SUN_DIR = new Vector3(
  Math.sin(SUN_AZ) * Math.cos(SUN_EL),
  Math.sin(SUN_EL),
  -Math.cos(SUN_AZ) * Math.cos(SUN_EL),
);
/** Horizontal sun direction in the (x, z) plane, unit length. Used by the valley carve and the haze. */
const SUN_H = { x: Math.sin(SUN_AZ), z: -Math.cos(SUN_AZ) };
const SUN_DIST = 470;
const CLOUD_DIST = 440;
const CLOUD_COUNT = 7;

/** Fallback below-horizon colour for skyColorAt callers that pass none; the dome itself uses NEAR_BASE_TINT[tier]. */
const BELOW_HORIZON = new Color('#e6a77a');
const SUN_BOOST = new Color('#ffd890');
// Stops by normalised height h (sphere radius 500, so h = dir.y).
const SKY_STOPS: [number, Color][] = [
  [0, new Color(HAZE)],
  [0.12, new Color('#f0b47a')],
  [0.264, new Color('#afa1b4')], // mean colour of the plate's first opaque row (backdrop-build 'plateTop'), sin 15.3 deg
  [0.45, new Color('#e2a46e')],
  [0.7, new Color('#b7765a')],
];

/** Sky colour for normalised height h. Writes into `out` and returns it. */
export function skyColorAt(h: number, out: Color): Color {
  if (h < 0) return out.copy(BELOW_HORIZON);
  let prevH = SKY_STOPS[0][0];
  let prevC = SKY_STOPS[0][1];
  for (let i = 1; i < SKY_STOPS.length; i++) {
    const [nh, nc] = SKY_STOPS[i];
    if (h <= nh) return out.copy(prevC).lerp(nc, (h - prevH) / (nh - prevH));
    prevH = nh;
    prevC = nc;
  }
  return out.copy(prevC);
}

/** Warms the sky on the sun side. Writes into `c` and returns it. */
export function sunBoost(dir: Vector3, c: Color): Color {
  const d = Math.max(0, dir.dot(SUN_DIR));
  return c.lerp(SUN_BOOST, 0.5 * d * d * d * d);
}

/** Writes the dome's vertex colours: the gradient above the horizon, NEAR_BASE_TINT (no sun boost) below it. */
function paintDome(geo: SphereGeometry, tier: GraphicsTier): void {
  const pos = geo.attributes.position;
  const colors: number[] = [];
  const dir = new Vector3();
  const c = new Color();
  const below = new Color(NEAR_BASE_TINT[tier]);
  for (let i = 0; i < pos.count; i++) {
    dir.fromBufferAttribute(pos, i).normalize();
    if (dir.y < 0) c.copy(below);
    else sunBoost(dir, skyColorAt(dir.y, c));
    colors.push(c.r, c.g, c.b);
  }
  geo.setAttribute('color', new Float32BufferAttribute(colors, 3));
}

function buildDome(tier: GraphicsTier): Mesh {
  const geo = new SphereGeometry(SKY_RADIUS, 32, 16);
  paintDome(geo, tier);
  const mesh = new Mesh(
    geo,
    new MeshBasicMaterial({ vertexColors: true, side: BackSide, depthWrite: false, fog: false }),
  );
  mesh.name = 'skyDome';
  // ADR 0006 L-SKY draw order: dome first (-2), then the core (-1), then the backdrop rings (-1.8..-1.3, backdrop.ts).
  mesh.renderOrder = -2;
  return mesh;
}

/** Re-paints the dome below the horizon for a new graphics tier (each tier has its own near card base colour). */
export function setSkyTier(sky: Group, tier: GraphicsTier): void {
  const dome = sky.getObjectByName('skyDome') as Mesh | undefined;
  if (dome !== undefined) paintDome(dome.geometry as SphereGeometry, tier);
  const haze = sky.getObjectByName('horizonHaze');
  if (haze !== undefined) haze.position.y = skirtTopOffset(tier);
}

/** Sun disc and additive glow, both at SUN_DIST along SUN_DIR, facing the group origin. */
function buildSun(): Group {
  const g = new Group();
  const glowGeo = new CircleGeometry(170, 32);
  const glowCol = new Color('#ffc070');
  const gc: number[] = [];
  // CircleGeometry index 0 is the centre: alpha 0.5 there, 0 on the rim.
  for (let i = 0; i < glowGeo.attributes.position.count; i++) {
    gc.push(glowCol.r, glowCol.g, glowCol.b, i === 0 ? 0.65 : 0);
  }
  glowGeo.setAttribute('color', new Float32BufferAttribute(gc, 4));
  const glow = new Mesh(
    glowGeo,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: AdditiveBlending,
      depthWrite: false,
      fog: false,
    }),
  );
  glow.name = 'sunGlow';
  const core = new Mesh(
    new CircleGeometry(9, 24),
    new MeshBasicMaterial({ color: '#fff1c4', depthWrite: false, fog: false }),
  );
  core.name = 'sunCore';
  // ADR 0006 L-SKY: the opaque core draws after the dome; the backdrop rings sit in between.
  core.renderOrder = -1;
  const facing = SUN_DIR.clone().negate();
  for (const m of [glow, core]) {
    m.position.copy(SUN_DIR).multiplyScalar(SUN_DIST);
    m.quaternion.setFromUnitVectors(FORWARD, facing);
    g.add(m);
  }
  return g;
}

/**
 * Graphics overhaul P4: five soft god-ray wedges fanning up from the sun, one merged mesh with
 * normal (not additive) blending so the additive-mesh cap stays untouched. Alpha is highest at
 * the sun end and fades to 0 at the tip and on both edges.
 */
function buildRays(): Mesh {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new Color('#ffcf8a');
  const fan = [-0.5, -0.25, 0.0, 0.3, 0.55];
  for (let i = 0; i < fan.length; i++) {
    const a = fan[i];
    const len = 260 + 40 * (i % 2);
    const half = 14 + 4 * (i % 3);
    const b = pos.length / 3;
    // local space: +Y up the ray, +X across; origin at the sun
    pos.push(-half * 0.3, 0, 0, half * 0.3, 0, 0, -half, len, 0, half, len, 0);
    col.push(c.r, c.g, c.b, 0.0, c.r, c.g, c.b, 0.0, c.r, c.g, c.b, 0.0, c.r, c.g, c.b, 0.0);
    // centre fade: add a mid vertex row instead of a texture
    const m = pos.length / 3;
    pos.push(0, 0, 0, 0, len * 0.55, 0);
    col.push(c.r, c.g, c.b, 0.16, c.r, c.g, c.b, 0.07);
    idx.push(
      b,
      b + 1,
      m,
      b,
      m,
      b + 2,
      b + 1,
      b + 3,
      m + 1,
      b + 2,
      b + 3,
      m + 1,
      m,
      m + 1,
      b,
      m,
      m + 1,
      b + 1,
    );
    // rotate this wedge about the sun-facing axis by `a` radians
    const cs = Math.cos(a);
    const sn = Math.sin(a);
    for (let v = b; v < pos.length / 3; v++) {
      const x = pos[v * 3];
      const y = pos[v * 3 + 1];
      pos[v * 3] = x * cs - y * sn;
      pos[v * 3 + 1] = x * sn + y * cs;
    }
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 4));
  geo.setIndex(idx);
  const mesh = new Mesh(
    geo,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      depthWrite: false,
      fog: false,
      side: DoubleSide,
    }),
  );
  mesh.name = 'godRays';
  mesh.position.copy(SUN_DIR).multiplyScalar(SUN_DIST - 4);
  mesh.quaternion.setFromUnitVectors(FORWARD, SUN_DIR.clone().negate());
  mesh.renderOrder = 1;
  return mesh;
}

/** Seven flat cloud cards, merged into one mesh, placed on a ring around the sky group. */
function buildClouds(
  rand: () => number,
  opts: {
    azLo: number;
    azHi: number;
    count: number;
    elLo: number;
    elHi: number;
    wLo: number;
    wHi: number;
    opacity: number;
    name: string;
  } = {
    azLo: -40,
    azHi: 60,
    count: CLOUD_COUNT,
    elLo: 4,
    elHi: 14,
    wLo: 60,
    wHi: 140,
    opacity: 0.85,
    name: 'clouds',
  },
): Mesh {
  const parts: BufferGeometry[] = [];
  const top = new Color('#f7b98a');
  const under = new Color('#ffd9a0');
  const dir = new Vector3();
  const q = new Quaternion();
  const lerp = (a: number, b: number, t: number): number => a + (b - a) * t;
  for (let k = 0; k < opts.count; k++) {
    const az = lerp(opts.azLo, opts.azHi, rand()) * DEG;
    const el = lerp(opts.elLo, opts.elHi, rand()) * DEG;
    const w = lerp(opts.wLo, opts.wHi, rand());
    const h = lerp(8, 14, rand());
    dir.set(Math.sin(az) * Math.cos(el), Math.sin(el), -Math.cos(az) * Math.cos(el));
    const g = new CircleGeometry(1, 16);
    g.deleteAttribute('normal');
    g.deleteAttribute('uv');
    g.scale(w, h, 1);
    const cols: number[] = [];
    const pos = g.attributes.position;
    for (let i = 0; i < pos.count; i++) {
      const c = pos.getY(i) > 0 ? top : under;
      cols.push(c.r, c.g, c.b);
    }
    g.setAttribute('color', new Float32BufferAttribute(cols, 3));
    q.setFromUnitVectors(FORWARD, dir.clone().negate());
    g.applyQuaternion(q);
    g.translate(dir.x * CLOUD_DIST, dir.y * CLOUD_DIST, dir.z * CLOUD_DIST);
    parts.push(g);
  }
  const merged = mergeGeometries(parts, false);
  for (const p of parts) p.dispose();
  if (merged === null) throw new Error('cloud merge failed: attribute mismatch');
  const mesh = new Mesh(
    merged,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      opacity: opts.opacity,
      side: DoubleSide,
      depthWrite: false,
      fog: false,
    }),
  );
  mesh.name = opts.name;
  return mesh;
}

/** Haze ring radius: just inside the near ridge card (450 m, backdrop.ts). */
const HAZE_R = 440;
// The haze peak sits at the skirt top (textureManifest.skirtTopOffset(tier)): where the ground meets the near card.
/** Rows span +3 degrees above and -2 degrees below the peak, at HAZE_R. */
const HAZE_TOP = HAZE_R * Math.tan(3 * DEG);
const HAZE_BOTTOM = -HAZE_R * Math.tan(2 * DEG);

/**
 * T511 (design B3): horizon haze. Open cylinder band centred on the camera (the sky group rides the camera
 * position every frame), r 440 m, peak row at the near card's bottom edge, normal blending so it lays a warm
 * veil over the ground-to-card seam instead of an additive white stripe. Vertex alpha by row (top 0, peak 0.28,
 * bottom 0), scaled towards the sun azimuth.
 */
function buildHaze(tier: GraphicsTier): Mesh {
  const geo = new CylinderGeometry(HAZE_R, HAZE_R, 38, 48, 2, true);
  const pos = geo.attributes.position;
  const c = new Color(HAZE);
  const cols: number[] = [];
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const z = pos.getZ(i);
    const len = Math.hypot(x, z) || 1;
    const toward = Math.max(0, (x / len) * SUN_H.x + (z / len) * SUN_H.z);
    // heightSegments 2 -> three rows: top, middle (peak), bottom.
    const y0 = pos.getY(i);
    const mid = Math.abs(y0) < 10;
    pos.setY(i, mid ? 0 : y0 > 0 ? HAZE_TOP : HAZE_BOTTOM);
    cols.push(c.r, c.g, c.b, (mid ? 0.28 : 0) * (0.4 + 0.6 * toward * toward));
  }
  geo.setAttribute('color', new Float32BufferAttribute(cols, 4));
  const mesh = new Mesh(
    geo,
    new MeshBasicMaterial({
      vertexColors: true,
      transparent: true,
      blending: NormalBlending,
      depthWrite: false,
      depthTest: true,
      fog: false,
      side: BackSide,
    }),
  );
  mesh.name = 'horizonHaze';
  mesh.position.y = skirtTopOffset(tier);
  return mesh;
}

/** Sky group (dome, sun, clouds, horizon haze). The caller moves it to the camera position each frame. */
export function buildSkyView(tier: GraphicsTier = 'medium'): Group {
  const g = new Group();
  g.add(buildDome(tier));
  g.add(buildSun());
  g.add(buildHaze(tier));
  g.add(buildRays());
  g.add(buildClouds(mulberry32(SKY_SEED)));
  // Medium/High only (scene.ts toggles by name): a higher, paler second layer.
  g.add(
    buildClouds(mulberry32(SKY_SEED + 7), {
      azLo: -60,
      azHi: 80,
      count: 9,
      elLo: 16,
      elHi: 34,
      wLo: 90,
      wHi: 200,
      opacity: 0.55,
      name: 'cloudsHigh',
    }),
  );
  return g;
}

const DRIFT_PERIOD = 90; // seconds per cloud sway
const GLOW_PERIOD = 45; // seconds per haze breath

/**
 * Gentle sky life, one call per frame, no allocation: clouds sway a few degrees, the high layer
 * the other way, the horizon haze breathes. `t` in seconds; pass a constant for reduced motion.
 */
export function updateSky(sky: Group, t: number): void {
  const a = (Math.sin((t / DRIFT_PERIOD) * Math.PI * 2) * 3 * Math.PI) / 180;
  const lo = (sky.userData.lo ??= sky.getObjectByName('clouds') ?? null) as Object3D | null;
  if (lo !== null) lo.rotation.y = a;
  const hi = (sky.userData.hi ??= sky.getObjectByName('cloudsHigh') ?? null) as Object3D | null;
  if (hi !== null) hi.rotation.y = -0.7 * a;
  const haze = (sky.userData.haze ??= sky.getObjectByName('horizonHaze') ?? null) as Mesh | null;
  if (haze !== null) {
    // normal blending clamps opacity at 1, so breathe between 0.75 and 1
    (haze.material as MeshBasicMaterial).opacity =
      0.875 + 0.125 * Math.sin((t / GLOW_PERIOD) * Math.PI * 2);
  }
}

export const DUST_COUNT = 90;
const DUST_BOX = [36, 14, 36];

/** Dust motes: warm additive points in a box around the camera (Medium/High). Positions are set by updateDust. */
export function buildDust(): Points {
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(new Float32Array(DUST_COUNT * 3), 3));
  const mat = new PointsMaterial({
    color: '#d8c9b4',
    size: 0.09,
    transparent: true,
    opacity: 0.4,
    depthWrite: false,
    blending: AdditiveBlending,
    fog: false,
  });
  const pts = new Points(geo, mat);
  pts.name = 'dust';
  pts.frustumCulled = false;
  return pts;
}

const DUST_R = new Float32Array(DUST_COUNT * 3);
for (let i = 0; i < DUST_COUNT; i++) {
  for (let k = 0; k < 3; k++) {
    const h = Math.sin(i * [12.9898, 78.233, 39.425][k]) * [43758.5453, 12345.6789, 24681.357][k];
    DUST_R[i * 3 + k] = h - Math.floor(h);
  }
}
const wrap = (v: number, size: number): number => v - size * Math.floor(v / size);

/** Wraps each mote into the box around the camera and drifts it slowly; 90 points, no per-frame allocation. */
export function updateDust(pts: Points, cx: number, cy: number, cz: number, t: number): void {
  const a = pts.geometry.getAttribute('position');
  for (let i = 0; i < DUST_COUNT; i++) {
    const r1 = DUST_R[i * 3];
    const r2 = DUST_R[i * 3 + 1];
    const r3 = DUST_R[i * 3 + 2];
    const x = wrap(r1 * DUST_BOX[0] + t * 0.25 * (0.5 + r2), DUST_BOX[0]) - DUST_BOX[0] / 2;
    const y = wrap(r2 * DUST_BOX[1] - t * 0.12 * (0.5 + r3), DUST_BOX[1]) - DUST_BOX[1] / 2;
    const z = wrap(r3 * DUST_BOX[2] + t * 0.18 * (0.5 + r1), DUST_BOX[2]) - DUST_BOX[2] / 2;
    a.setXYZ(i, cx + x, cy + y, cz + z);
  }
  a.needsUpdate = true;
}
