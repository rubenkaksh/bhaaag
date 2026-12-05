// Painted backdrop (owner decision 2026-11-18, replaces the procedural mountain rings and sea).
// Loaded lazily by scene.ts (dynamic import), so none of this is in the initial chunk. scene.ts rebuilds it when
// the graphics tier changes (each tier has its own textures). Textures are
// built by tools/backdrop-build.mjs into public/assets/textures/backdrop/ and listed per tier in
// textureManifest.ts. Stock unfogged MeshBasicMaterial only, no shaders.
//   plate  full 360 degree cylinder (R 900 m) with the snow range at golden hour; the image is
//          seam-blended so it wraps, and repeated twice round the horizon to keep it from
//          stretching. The plate is lifted by PLATE_LIFT so the snow clears the terrain rim in landscape.
//   far    hazy foothills card at 700 m, near  pine hill with houses at 450 m (alpha cards).
//          The card images are horizontally tileable (tools/tile_cards.py), so they use plain RepeatWrapping (no
//          mirrored valley) with a different u offset per layer. Low tier: plate + near only.
//   ground ring + skirt + river (T511): a camera-centred ground disc and a cylinder wall that close the gap between the
//          end of the terrain and the near card's opaque rows, so no sky shows below the horizon. See below.
// All three follow the camera POSITION every frame (never its rotation or the parent's offset), so
// they parallax like very distant scenery and the long descent never leaves them behind.
import {
  BackSide,
  BufferGeometry,
  Color,
  CylinderGeometry,
  DoubleSide,
  Float32BufferAttribute,
  Group,
  MeshBasicMaterial,
  MeshLambertMaterial,
  Mesh,
  RepeatWrapping,
  SRGBColorSpace,
  TextureLoader,
  type Fog,
  type PerspectiveCamera,
  type Texture,
} from 'three';
import { FOG_HAZE, renderConfigFor } from './graphicsTier';
import { NEAR_BASE_TINT, NEAR_CARD_EYE_ROW, NEAR_CARD_HEIGHT, skirtTopOffset } from './textureManifest';
import { TERRAIN_HALF_X, TERRAIN_Z_MAX, terrainY, terrainZMin } from './terrain';

export type BackdropTier = 'low' | 'medium' | 'high';

export type BackdropSpec = {
  name: 'plate' | 'far' | 'near';
  radius: number;
  /** Cylinder height in metres. */
  height: number;
  /** Fraction of the image height, from the top, that sits at the camera eye height. */
  eyeRow: number;
  /** Image repeats round the circle. */
  repeat: number;
  /** Image u (0..1) that faces the run direction (-Z); the plate puts its massif there. */
  u0: number;
  /** Pull towards the fog colour (0 = untouched). */
  fogTint: number;
  renderOrder: number;
};

const TAU = Math.PI * 2;
const PLATE_ASPECT = 1800 / 667; // seam-trimmed plate (tools/backdrop-build.mjs)
const FAR_ASPECT = 2000 / 667;
const PLATE_R = 900;
const FAR_R = 700;
const NEAR_R = 450;
const PLATE_REPEAT = 2;
const CARD_REPEAT = 3;
/** Card height is sized as if the image repeated 4 times (the old mirrored layout): going to 3 repeats keeps the
 *  ridge heights and only widens the ridges by a third. */
const CARD_HEIGHT_REPEAT = 4;
/** Vertical squash of the plate: a true 360 degree wrap would make the peaks absurdly tall. */
const PLATE_SQUASH = 0.5;
/**
 * Height factor of the far snow range and slate ridges (owner 2026-11-18: "50% more height"). 1 = the original
 * plate. The plate is scaled about PLATE_ANCHOR (the image row where the ridges meet the foothills), not about
 * the horizon: the snow peaks sit at eye level, so a horizon-anchored stretch would not lift them at all.
 */
export const FAR_PEAK_SCALE = 1.5;
/** Plate image row (fraction from the top) that keeps its world height when FAR_PEAK_SCALE changes. */
const PLATE_ANCHOR = 0.62;
const PLATE_EYE_ROW_1 = 0.6; // eyeRow of the unscaled plate (see buildLayer: the eye sits 0.4 of the height below the top)
/**
 * Lift of the whole plate in image heights (2026-11-19). The camera looks down at the hero, so in landscape the
 * frame top is only ~5-10 degrees above the horizon and the snow (0-4 degrees) hid behind the terrain rim.
 */
export const PLATE_LIFT = -0.17; // landscape nudged up a tad (owner 2026-11-20)
/** Extra plate height in portrait (owner 2026-11-20: taller mountains). Blends in below aspect 1.2, full at 0.6. */
export const PORTRAIT_PLATE_STRETCH = 0.4;
export function plateStretch(aspect: number): number {
  const t = Math.min(1, Math.max(0, (1.2 - aspect) / 0.6));
  return 1 + PORTRAIT_PLATE_STRETCH * t;
}
const plateEyeRow = (s: number): number =>
  1 - PLATE_ANCHOR - (1 - PLATE_EYE_ROW_1 - PLATE_ANCHOR) / s - PLATE_LIFT;
const tile = (r: number, n: number): number => (TAU * r) / n;

export const BACKDROP_SPECS: Record<BackdropSpec['name'], BackdropSpec> = {
  plate: {
    name: 'plate',
    radius: PLATE_R,
    height: (tile(PLATE_R, PLATE_REPEAT) / PLATE_ASPECT) * PLATE_SQUASH * FAR_PEAK_SCALE,
    eyeRow: plateEyeRow(FAR_PEAK_SCALE),
    repeat: PLATE_REPEAT,
    u0: 0.42,
    fogTint: 0,
    renderOrder: -1.8,
  },
  far: {
    name: 'far',
    radius: FAR_R,
    height: (tile(FAR_R, CARD_HEIGHT_REPEAT) / FAR_ASPECT) * 0.8,
    eyeRow: 0.82,
    repeat: CARD_REPEAT,
    u0: 0,
    fogTint: 0.3,
    renderOrder: -1.7,
  },
  near: {
    name: 'near',
    radius: NEAR_R,
    height: NEAR_CARD_HEIGHT, // textureManifest.ts: shared with the haze peak and the skirt top
    eyeRow: NEAR_CARD_EYE_ROW,
    repeat: CARD_REPEAT,
    u0: 0.37, // differs from far (0) so the two ridge lines never line up
    fogTint: 0.12,
    renderOrder: -1.6,
  },
};

/** Which layers a tier shows, far to near. Low: plate plus one card. */
export const BACKDROP_LAYERS: Record<BackdropTier, readonly BackdropSpec['name'][]> = {
  low: ['plate', 'near'],
  medium: ['plate', 'far', 'near'],
  high: ['plate', 'far', 'near'],
};

/** The ground (ring + skirt, one merged mesh) and the river: two more draws on every tier. */
const GROUND_DRAWS = 2;

/** Draw calls the backdrop adds on a tier (one per layer, plus the ground and the river). */
export function backdropDraws(tier: BackdropTier): number {
  return BACKDROP_LAYERS[tier].length + GROUND_DRAWS;
}

export function backdropFile(name: BackdropSpec['name'], tier: BackdropTier): string {
  return `backdrop/${name}_${tier}.webp`;
}

const whiteTint = new Color(1, 1, 1);

function buildLayer(spec: BackdropSpec, map: Texture | null): Mesh {
  const geo = new CylinderGeometry(spec.radius, spec.radius, spec.height, 48, 1, true);
  // seen from inside the cylinder the u axis runs the wrong way round: mirror it
  const uv = geo.getAttribute('uv');
  for (let i = 0; i < uv.count; i++) uv.setX(i, 1 - uv.getX(i));
  if (map !== null) {
    map.colorSpace = SRGBColorSpace;
    map.wrapS = RepeatWrapping;
    map.repeat.set(spec.repeat, 1);
    map.offset.set(spec.u0, 0);
    map.needsUpdate = true;
  }
  const mat = new MeshBasicMaterial({
    map,
    color: '#ffffff',
    fog: false,
    transparent: true,
    side: BackSide,
    depthWrite: false,
  });
  const mesh = new Mesh(geo, mat);
  mesh.name = `backdrop_${spec.name}`;
  mesh.frustumCulled = false;
  mesh.renderOrder = spec.renderOrder;
  mesh.userData.cast = false;
  // eye height row: mesh centre sits (0.5 - eyeRow) of the height below the camera
  const dy = (0.5 - spec.eyeRow) * spec.height;
  mesh.onBeforeRender = (_r, scene, camera) => {
    // ride on the camera position only (ignores the parent group's offset and any rotation)
    mesh.matrixWorld.makeTranslation(camera.position.x, camera.position.y + dy, camera.position.z);
    if (spec.name === 'plate') {
      // portrait: stretch the plate upward, keeping its bottom edge (hidden behind the terrain) fixed
      const sy = plateStretch((camera as PerspectiveCamera).aspect ?? 1);
      mesh.matrixWorld.elements[13] += ((sy - 1) * spec.height) / 2;
      mesh.matrixWorld.elements[5] = sy;
    }
    if (spec.fogTint > 0) {
      const fog = scene.fog as Fog | null;
      mat.color.copy(whiteTint);
      if (fog !== null) mat.color.lerp(fog.color, spec.fogTint);
    }
  };
  return mesh;
}

// ---- Ground ring, skirt and river (T511, design B4) ----------------------------------------------------------------
// The terrain ends well above the near card's bottom sightline (the ring edge sits ~19 degrees below the horizon, the card
// bottom ~15), and the card itself fades to transparent over its last rows, so the sky dome and the far card used to
// show through. A camera-centred ring (flat disc, vertex-colour gradient) and a skirt (cylinder wall from the card's last
// opaque row down to the ring) close that by geometry. Both end on NEAR_BASE_TINT, the card's own colour there.

/** Ring and skirt radius: just inside the near card (450 m), so the skirt draws in front of the card's fade rows. */
export const RING_R = 449;
const RING_RINGS = 8;
const RING_SEGMENTS = 64;
/** Ring sits this far below the lowest ground vertex, so terrain hides it wherever terrain exists. */
const RING_DROP = 4;
/** Valley meadow colour the ring starts from (it meets the fogged terrain), fogged with the tier's fog ramp. */
const VALLEY = '#5f7a43';
/** Radius at which the ring colour is the fogged valley; it blends to the skirt's bottom colour by RING_R. */
const RING_VALLEY_R = 250;
/** How far the skirt's bottom row is hazed from NEAR_BASE_TINT towards the fog colour (about the terrain's fog
 *  fraction at 449 m: (449-75)/(620-75) = 0.69 on Medium/High, 0.64 on Low). Tuned against the shots. */
export const SKIRT_HAZE = 0.6;
const RIVER_WIDTH = 30;
const RIVER_HALF_LENGTH = 600;
const RIVER_BEHIND_END = 40; // the river lies this far past the downhill terrain end
const RIVER_COLOR = '#7fa3a8';
const RIVER_GLINT = 0.25; // emissive intensity of the haze-coloured sky glint
/** Below this camera height above the ring the skirt wall collapses (the chase camera falls past a stale terrain). */
const RING_MIN_CLEARANCE = 30;

/** Lowest drawn ground height right now: a coarse sample over the terrain extent (terrain.ts state, per level). */
export function groundMinY(): number {
  const zMin = terrainZMin();
  let m = Infinity;
  for (let i = 0; i <= 8; i++) {
    const x = -TERRAIN_HALF_X + (TERRAIN_HALF_X * 2 * i) / 8;
    for (let j = 0; j <= 8; j++) m = Math.min(m, terrainY(x, zMin + ((TERRAIN_Z_MAX - zMin) * j) / 8));
  }
  return m;
}

const ringFog = new Color(FOG_HAZE);
const ringValley = new Color(VALLEY);

/** Skirt bottom-row colour: NEAR_BASE_TINT hazed towards the fog colour. The ring's outer edge is the same colour. */
export function skirtBottomColor(tier: BackdropTier, out: Color): Color {
  return out.set(NEAR_BASE_TINT[tier]).lerp(ringFog, SKIRT_HAZE);
}

/** Ring vertex colour at radius r: fogged valley out to RING_VALLEY_R, then a blend to the skirt bottom at RING_R. */
export function ringColorAt(r: number, tier: BackdropTier, out: Color): Color {
  const fog = renderConfigFor(tier, false).fog;
  const rr = Math.min(r, RING_VALLEY_R);
  out.copy(ringValley).lerp(ringFog, Math.min(1, Math.max(0, (rr - fog.near) / (fog.far - fog.near))));
  if (r > RING_VALLEY_R) out.lerp(skirtBottomColor(tier, new Color()), (r - RING_VALLEY_R) / (RING_R - RING_VALLEY_R));
  return out;
}

/**
 * Ring (flat disc at y = 0) and skirt wall (unit height: bottom row y = 0, top row y = 1) in one geometry, so the
 * ring ignores the mesh's y scale and the wall takes it. The wall's top row is NEAR_BASE_TINT (it meets the card's
 * last opaque row); its bottom row is hazed, and equals the ring's outer vertices.
 */
function buildGroundGeometry(tier: BackdropTier): BufferGeometry {
  const pos: number[] = [];
  const col: number[] = [];
  const idx: number[] = [];
  const c = new Color();
  for (let k = 0; k <= RING_RINGS; k++) {
    const r = (RING_R * k) / RING_RINGS;
    ringColorAt(r, tier, c);
    for (let s = 0; s < RING_SEGMENTS; s++) {
      const a = (s / RING_SEGMENTS) * TAU;
      pos.push(r * Math.cos(a), 0, r * Math.sin(a));
      col.push(c.r, c.g, c.b);
    }
  }
  for (let k = 0; k < RING_RINGS; k++) {
    for (let s = 0; s < RING_SEGMENTS; s++) {
      const a = k * RING_SEGMENTS + s;
      const d = k * RING_SEGMENTS + ((s + 1) % RING_SEGMENTS);
      idx.push(a, d, a + RING_SEGMENTS, a + RING_SEGMENTS, d, d + RING_SEGMENTS);
    }
  }
  // wall: bottom row then top row
  const base = pos.length / 3;
  const bottom = skirtBottomColor(tier, new Color());
  const top = new Color(NEAR_BASE_TINT[tier]);
  for (const [y, k] of [[0, bottom], [1, top]] as const) {
    for (let s = 0; s < RING_SEGMENTS; s++) {
      const a = (s / RING_SEGMENTS) * TAU;
      pos.push(RING_R * Math.cos(a), y, RING_R * Math.sin(a));
      col.push(k.r, k.g, k.b);
    }
  }
  for (let s = 0; s < RING_SEGMENTS; s++) {
    const a = base + s;
    const d = base + ((s + 1) % RING_SEGMENTS);
    idx.push(a, d, a + RING_SEGMENTS, a + RING_SEGMENTS, d, d + RING_SEGMENTS);
  }
  const geo = new BufferGeometry();
  geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
  geo.setAttribute('color', new Float32BufferAttribute(col, 3));
  geo.setIndex(idx);
  return geo;
}

/** Level-dependent ground state shared by the ground and the river, refreshed when terrain.ts changes level (terrainZMin
 *  differs) and every GROUND_REFRESH draws as a backstop. */
type GroundState = { ringY: number; zMin: number; calls: number };
const GROUND_REFRESH = 90;

function refreshGround(g: GroundState): void {
  const zMin = terrainZMin();
  if (zMin === g.zMin && g.calls++ % GROUND_REFRESH !== 0) return;
  g.zMin = zMin;
  g.ringY = groundMinY() - RING_DROP;
}

function buildGround(tier: BackdropTier): Mesh[] {
  const g: GroundState = { ringY: groundMinY() - RING_DROP, zMin: terrainZMin(), calls: 1 };
  const place = (m: Mesh): void => {
    m.frustumCulled = false;
    m.userData.cast = false;
  };

  const ground = new Mesh(
    buildGroundGeometry(tier),
    new MeshBasicMaterial({ vertexColors: true, fog: false, side: DoubleSide }),
  );
  ground.name = 'backdrop_ground';
  place(ground);
  const topRel = skirtTopOffset(tier);
  ground.onBeforeRender = (_r, _s, camera) => {
    refreshGround(g);
    const h = camera.position.y + topRel - g.ringY;
    // too close to (or below) the ring: collapse the wall rather than draw it inside out; the ring stays
    const sy = camera.position.y - g.ringY < RING_MIN_CLEARANCE ? 0.001 : h;
    // camera below the ring (a fall past a stale terrain): the DoubleSide disc would cover the sky overhead, so draw nothing
    const k = camera.position.y < g.ringY ? 0 : 1;
    ground.matrixWorld.makeScale(k, sy * k, k).setPosition(camera.position.x, g.ringY, camera.position.z);
  };

  const rv = new BufferGeometry();
  const hw = RIVER_WIDTH / 2;
  rv.setAttribute(
    'position',
    new Float32BufferAttribute(
      [-RIVER_HALF_LENGTH, 0, -hw, RIVER_HALF_LENGTH, 0, -hw, RIVER_HALF_LENGTH, 0, hw, -RIVER_HALF_LENGTH, 0, hw],
      3,
    ),
  );
  rv.setAttribute('normal', new Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0, 0, 1, 0], 3));
  rv.setIndex([0, 3, 1, 1, 3, 2]);
  const river = new Mesh(
    rv,
    new MeshLambertMaterial({ color: RIVER_COLOR, emissive: FOG_HAZE, emissiveIntensity: RIVER_GLINT }),
  );
  river.name = 'backdrop_river';
  place(river);
  // world-fixed: just past the downhill terrain end, 0.2 m above the ring
  river.onBeforeRender = (_r, _s, camera) => {
    refreshGround(g);
    river.matrixWorld.makeTranslation(0, g.ringY + 0.2, g.zMin - RIVER_BEHIND_END);
    if (camera.position.y - g.ringY < RING_MIN_CLEARANCE) river.matrixWorld.elements[5] = 0;
  };
  return [ground, river];
}

/** Layers for a tier from already-loaded textures (null maps give flat white: node tests). */
export function buildBackdrop(
  tier: BackdropTier,
  maps: Partial<Record<BackdropSpec['name'], Texture>> = {},
): Group {
  const g = new Group();
  g.name = 'backdrop';
  for (const n of BACKDROP_LAYERS[tier]) g.add(buildLayer(BACKDROP_SPECS[n], maps[n] ?? null));
  for (const m of buildGround(tier)) g.add(m);
  return g;
}

function loadTexture(url: string): Promise<Texture> {
  return new Promise((resolve, reject) => {
    new TextureLoader().load(url, resolve, undefined, reject);
  });
}

/** Fetches the tier's textures, then builds the layers. Rejects if any file fails to load. */
export async function loadBackdrop(tier: BackdropTier): Promise<Group> {
  const base = `${import.meta.env.BASE_URL}assets/textures/`;
  const names = BACKDROP_LAYERS[tier];
  const tex = await Promise.all(names.map((n) => loadTexture(base + backdropFile(n, tier))));
  const maps: Partial<Record<BackdropSpec['name'], Texture>> = {};
  names.forEach((n, i) => (maps[n] = tex[i]));
  return buildBackdrop(tier, maps);
}
