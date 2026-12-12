// House kit v2 renderer (ADR 0013 section 1.4, T311). Draws HouseSpec[] + PropSpec[] into the
// existing instanced decor kit. It never reads solids: the same spec feeds houseKit.emitHouse for
// the sim and this module for the look, through the shared helpers in houseSpec.ts.
import { Color, Group } from 'three';
import { DecorKit, HOME_CLAY_PIECE, RAIL_LEN, TANK_UNIT_H, mulberry32 } from './kit';
import type { PieceId } from './kit';
import { FLAGS } from './placeDecor';
import {
  HK,
  balconyDoor,
  balconyPosts,
  balconyRails,
  balconyWidth,
  deckY,
  faceNormal,
  faceRect,
  facePoint,
  parapetHeight,
  parapetSegments,
  poleAnchor,
  shopOpenings,
  stairsHighS,
  windowSlots,
} from '../../../content/house/houseSpec';
import type { Face, HouseSpec, Opening, PropSpec, Rect } from '../../../content/house/houseSpec';
import { DOOR_HALF_W, doorwayBoxes } from '../doorway';

const WIN_D = 0.118; // window depth unit (same as kit v1): sticks out 1.6 x this
const SHUTTERS_PER_HOUSE = 5; // kit cap is 6 per house; keep the 90 % margin

const PLASTER = ['#d8c7a6', '#cfb892', '#e0cfae', '#c9a98a', '#d9b99a', '#bfb59f'];
const BRICK = '#9c5640';
const STONE = '#b3a58f';
const WOOD = ['#4a2c1c', '#5a3622'];
const SHUTTER = ['#4a2c1c', '#7c3e2e', '#2e6b47'];
const TERRACOTTA = '#c0603a'; // 1.2 m parapets: not vaultable
const CONCRETE = '#a99a88'; // 0.45 m parapets
const AWNING = ['#b8432f', '#2f62b8', '#d0a12e', '#2e6b47'];
const CREAM = '#e6d9a8'; // safe: crates, boxes, hay, tramp mat
const HAY = '#e2c872';
const TRAMP_RIM = '#3a2c24';
const POLE = '#4a3424';

// look 'home' (home-assets handoff H4+): flat tints only, no textures. None of them is the gold
// affordance, cream (safe) or terracotta (danger); tests/adapters/palette.test.ts checks.
const HOME_TIN = '#8c949a'; // desaturated corrugated tin / tarp
const HOME_CLAY = '#8b6a58'; // worn clay tile: a dull brown, well clear of the terracotta danger colour
const HOME_STRAW = '#b8975a'; // straw bands on a hay stack
const HOME_TANK = ['#26282c', '#2e6b47']; // black and green plastic drums (as the v1 tanks)

/** Prayer-flag colours: the v1 FLAGS minus the gold one, so no flag reads as the gold affordance. */
const GOLD_FLAG = '#d0a12e';
export const HOME_FLAG_COLOURS: readonly string[] = FLAGS.filter((f) => f !== GOLD_FLAG);
const FLAG_CHANCE = 0.6;
const FLAG_COUNT = 8;
const FLAG_POST_H = 2.3;
const FLAG_INSET = 0.5; // line and posts stand this far inside the deck edge

// look 'home' crop dressing: muted dried-crop tones, none of them gold, cream or terracotta.
const CROP_CORN = '#c2a04e';
const CROP_CHILI = '#6e2f26';
const BANANA_STEM = '#6b7a3a';
const BANANA_LEAF = '#4e7d35';
const CROP_FACE_CHANCE = 0.5;
const BANANA_CHANCE = 0.4;
const BANANA_REACH = 0.8; // plant centre this far out from the wall; leaves reach 0.7 m round it

const TANK_SCALE = 1.2; // v1 tank unit is 1.0 m of platform and 2.18 m tall
const TANK_HALF = 0.8; // conservative half footprint of a scaled tank (ladder included), m
const TANK_CHANCE = 0.5;
const TANK_RUN_UP = 3.2; // no tank within this depth of a takeoff, runout or party edge

/** Per-level look. 'home' is the opt-in Kathmandu hill-house dressing; absent keeps v1 output exactly. */
export interface HouseDecorOptions {
  look?: 'home';
  /**
   * Strategy levels whose deck is a bare collider (nagarkot-home): no rooftop tanks or flag lines, and parapets only on
   * the faces a house lists in `guard` (render-only; the sim has no solid for them). Walls,
   * windows, balconies' doors and crop dressing stay. Default false (kit levels unchanged).
   */
  deckClear?: boolean;
}

export interface HouseDecorStats {
  houses: number;
  windows: number;
  shops: number;
  doors: number;
  /** Adds refused because a piece's capacity was spent (must stay 0). */
  refused: number;
  used: Record<string, number>;
}

export interface HouseDecorBox {
  kind: string;
  min: [number, number, number];
  max: [number, number, number];
  house?: number;
}

const c = (hex: string): Color => new Color(hex);

class Out {
  readonly kit: DecorKit;
  readonly boxes: HouseDecorBox[] = [];
  readonly home: boolean;
  constructor(houses: number, home = false) {
    this.home = home;
    this.kit = new DecorKit(houses, home);
  }
  box(
    piece: PieceId,
    kind: string,
    x0: number,
    y0: number,
    z0: number,
    x1: number,
    y1: number,
    z1: number,
    col: Color,
    house?: number,
  ): void {
    const ok = this.kit.add(
      piece,
      (x0 + x1) / 2,
      y0,
      (z0 + z1) / 2,
      x1 - x0,
      y1 - y0,
      z1 - z0,
      0,
      col,
    );
    if (!ok) return;
    const b: HouseDecorBox = { kind, min: [x0, y0, z0], max: [x1, y1, z1] };
    if (house !== undefined) b.house = house;
    this.boxes.push(b);
  }
  rect(
    piece: PieceId,
    kind: string,
    r: Rect,
    y0: number,
    y1: number,
    col: Color,
    house?: number,
  ): void {
    this.box(piece, kind, r.x0, y0, r.z0, r.x1, y1, r.z1, col, house);
  }
}

function yawOf(f: Face): number {
  const n = faceNormal(f);
  return Math.atan2(n[0], n[1]);
}

/** Window-style piece on a wall: (x, z) on the wall plane, y the base, +z of the unit points out. */
function onWall(
  o: Out,
  piece: 'window' | 'shutter',
  kind: string,
  f: Face,
  x: number,
  y: number,
  z: number,
  w: number,
  h: number,
  col: Color,
  house: number,
): void {
  const n = faceNormal(f);
  const off = piece === 'window' ? 0.5 * WIN_D : 0;
  const depth = piece === 'window' ? WIN_D : 1;
  const sw = piece === 'window' ? w : 1;
  const sh = piece === 'window' ? h : 1;
  const ox = x + n[0] * off;
  const oz = z + n[1] * off;
  if (!o.kit.add(piece, ox, y, oz, sw, sh, depth, yawOf(f), col)) return;
  const reach = piece === 'window' ? 1.6 * WIN_D : 0.04;
  const half = piece === 'window' ? 0.6 * w : 0.93;
  const t = faceNormal(f);
  const ax = Math.abs(t[0]); // wall normal on x: the opening runs along z
  const x0 = ax === 1 ? Math.min(x, x + n[0] * reach) : x - half;
  const x1 = ax === 1 ? Math.max(x, x + n[0] * reach) : x + half;
  const z0 = ax === 1 ? z - half : Math.min(z, z + n[1] * reach);
  const z1 = ax === 1 ? z + half : Math.max(z, z + n[1] * reach);
  o.boxes.push({
    kind,
    min: [x0, y, z0],
    max: [x1, y + (piece === 'window' ? h : 1.3), z1],
    house,
  });
}

function opening(o: Out, kind: string, op: Opening, col: Color, house: number): void {
  onWall(o, 'window', kind, op.face, op.x, op.y, op.z, op.w, op.h, col, house);
}

function dressHouse(
  o: Out,
  h: HouseSpec,
  seed: number,
  shutterIdx: { n: number },
  home: boolean,
  deckClear: boolean,
): void {
  const rng = mulberry32((h.id * 7919 + seed) >>> 0);
  const g = h.groundY;
  const deck = deckY(h);
  const k = HK.half;
  const plaster = c(PLASTER[Math.min(PLASTER.length - 1, Math.floor(rng() * PLASTER.length))]);
  const wood = c(WOOD[Math.floor(rng() * WOOD.length)]);

  // Shell: brick plinth (sunk so a sloping street shows no gap) and plaster walls to the deck.
  o.box(
    'wallBrick',
    'plinth',
    h.cx - k - 0.05,
    g - (h.below ?? 1.0),
    h.cz - k - 0.05,
    h.cx + k + 0.05,
    g + HK.plinth,
    h.cz + k + 0.05,
    c(BRICK),
    h.id,
  );
  if (home && h.storeys === 2) {
    // look 'home' facade tile is one storey tall: stack two wall pieces split at the storey band,
    // so the tile never stretches (T323). One decor box for the whole body, as before.
    const y0 = g + HK.plinth;
    const mid = g + HK.balconyTop - 0.2;
    const ok1 = o.kit.add('wallPlaster', h.cx, y0, h.cz, 2 * k, mid - y0, 2 * k, 0, plaster);
    const ok2 = o.kit.add('wallPlaster', h.cx, mid, h.cz, 2 * k, deck - mid, 2 * k, 0, plaster);
    if (ok1 && ok2) {
      o.boxes.push({
        kind: 'body',
        min: [h.cx - k, y0, h.cz - k],
        max: [h.cx + k, deck, h.cz + k],
        house: h.id,
      });
    }
  } else {
    o.box(
      'wallPlaster',
      'body',
      h.cx - k,
      g + HK.plinth,
      h.cz - k,
      h.cx + k,
      deck,
      h.cz + k,
      plaster,
      h.id,
    );
  }

  // Storey band at the first-floor line and a cornice at the roof edge.
  const band = k + 0.15;
  if (h.storeys === 2) {
    const y = g + HK.balconyTop - 0.2;
    o.box(
      'cornice',
      'cornice',
      h.cx - band,
      y,
      h.cz - band,
      h.cx + band,
      y + 0.15,
      h.cz + band,
      c(STONE),
      h.id,
    );
  }
  o.box(
    'cornice',
    'cornice',
    h.cx - band,
    deck - 0.3,
    h.cz - band,
    h.cx + band,
    deck - 0.12,
    h.cz + band,
    c(STONE),
    h.id,
  );

  // Parapets.
  for (let f = 0; f < 4; f++) {
    if (deckClear && (h.guard === undefined || h.guard.indexOf(f as Face) < 0)) continue;
    const segs = parapetSegments(h, f as Face);
    const hgt = parapetHeight(h, f as Face);
    const col = c(hgt > 1 ? TERRACOTTA : CONCRETE);
    for (let i = 0; i < segs.length; i++) {
      const r = faceRect(h, f as Face, segs[i][0], segs[i][1], k - HK.parapetThick, k);
      o.rect('parapet', hgt > 1 ? 'parapetTall' : 'parapet', r, deck, deck + hgt, col, h.id);
    }
  }

  // Windows on every visible wall, shutters on a few.
  const slots = windowSlots(h);
  let shutters = 0;
  for (let i = 0; i < slots.length; i++) {
    const sl = slots[i];
    onWall(o, 'window', 'window', sl.face, sl.x, sl.y, sl.z, sl.w, sl.h, wood, h.id);
    shutterIdx.n++;
    if (shutters < SHUTTERS_PER_HOUSE && shutterIdx.n % 2 === 0) {
      shutters++;
      onWall(
        o,
        'shutter',
        'shutter',
        sl.face,
        sl.x,
        sl.y,
        sl.z,
        1,
        1,
        c(SHUTTER[Math.floor(rng() * SHUTTER.length)]),
        h.id,
      );
    }
  }
  const shops = shopOpenings(h);
  for (let i = 0; i < shops.length; i++) opening(o, 'shop', shops[i], c('#2a1f18'), h.id);
  const door = balconyDoor(h);
  if (door !== null) opening(o, 'door', door, wood, h.id);

  // Balcony deck and rails.
  if (h.balcony !== -1) {
    const b = h.balcony;
    const hw = balconyWidth(h) / 2;
    const top = g + HK.balconyTop;
    o.rect(
      'deck',
      'balcony',
      faceRect(h, b, -hw, hw, k, k + HK.balconyD),
      top - HK.balconyThick,
      top,
      c(STONE),
      h.id,
    );
    const rails = balconyRails(h);
    for (let i = 0; i < rails.length; i++) {
      const rr = rails[i];
      const r = faceRect(h, b, rr.s0, rr.s1, rr.d0, rr.d1);
      const alongZ = r.z1 - r.z0 > r.x1 - r.x0;
      const len = alongZ ? r.z1 - r.z0 : r.x1 - r.x0;
      if (len < 0.5) continue; // a 0.1 m post: solid only
      const cx = (r.x0 + r.x1) / 2;
      const cz = (r.z0 + r.z1) / 2;
      if (o.kit.add('guard', cx, top, cz, len / RAIL_LEN, 1, 1, alongZ ? Math.PI / 2 : 0, wood)) {
        o.boxes.push({
          kind: 'rail',
          min: [r.x0, top, r.z0],
          max: [r.x1, top + HK.railH, r.z1],
          house: h.id,
        });
      }
    }
  }

  // Verandah posts of a full-width balcony (wood, same rects as the solids).
  if (h.balcony !== -1) {
    const posts = balconyPosts(h);
    for (let i = 0; i < posts.length; i++) {
      const pp = posts[i];
      const r = faceRect(h, h.balcony, pp.s0, pp.s1, pp.d0, pp.d1);
      o.rect('body', 'post', r, g, g + HK.balconyTop - HK.balconyThick, wood, h.id);
    }
  }

  if (h.eave === true && h.roof !== 'gable') eaveSkirt(o, h);
  if (h.roof === 'gable') gableRoof(o, h, plaster, home);
  if (h.ladder !== undefined) ladderDecor(o, h, h.ladder);

  // Outside stairs: 16 tread blocks along the ramp (tops on the ramp surface at mid-tread).
  if (h.stairs !== null) {
    const sh = stairsHighS(h);
    const n = HK.stairTreads;
    const run = HK.stairRun / n;
    for (let i = 0; i < n; i++) {
      // tread 0 is the lowest (far end); its top is the ramp height at its middle
      const s0 = sh + HK.stairRun - (i + 1) * run;
      const r = faceRect(h, h.stairs.face, s0, s0 + run, k, k + HK.stairW);
      const top = ((i + 0.5) * HK.stairRise) / n;
      o.rect('stair', 'stair', r, g, g + top, c(i % 2 === 0 ? STONE : '#a89b86'), h.id);
    }
  }

  // Awnings: tilted slabs over the shop opening, high edge at the wall.
  for (let i = 0; i < h.awnings.length; i++) {
    const f = h.awnings[i];
    const n = faceNormal(f);
    const len = Math.hypot(HK.awningD, HK.awningHigh - HK.awningLow);
    const pitch = Math.atan2(HK.awningHigh - HK.awningLow, HK.awningD);
    const d = k + HK.awningD / 2;
    const midY = g + (HK.awningHigh + HK.awningLow) / 2 - 0.04;
    const ok = o.kit.add(
      // look 'home': the tin piece (takes the corrugated tile on Medium/High, flat tint on Low)
      home ? 'homeTin' : 'cornice',
      h.cx + n[0] * d,
      midY,
      h.cz + n[1] * d,
      HK.awningW,
      0.08,
      len,
      yawOf(f),
      // look 'home': corrugated tin, a flat desaturated tint (the kit's awning is the canopy piece)
      c(home ? HOME_TIN : AWNING[(h.id + i) % AWNING.length]),
      pitch,
    );
    if (ok) {
      const r = faceRect(h, f, -HK.awningW / 2, HK.awningW / 2, k, k + HK.awningD);
      o.boxes.push({
        kind: 'awning',
        min: [r.x0, g + HK.awningLow, r.z0],
        max: [r.x1, g + HK.awningHigh, r.z1],
        house: h.id,
      });
    }
  }

  if (home) {
    if (!deckClear) {
      roofTank(o, h, seed);
      flagLine(o, h, seed);
    }
    cropDress(o, h, seed);
  }

  // Zipline pole: an open doorway (two side posts, lintel at the anchor) so the hero lands and
  // runs through it. The rope arrives along the pole face normal.
  if (h.pole) {
    const a = poleAnchor(h);
    const n = faceNormal(h.poleFace ?? 2);
    const col = c(POLE);
    for (const b of doorwayBoxes(a[0], a[2], deck, a[1], n[0], n[1], DOOR_HALF_W, 0.16)) {
      o.box('trim', 'pole', b[0], b[1], b[2], b[3], b[4], b[5], col, h.id);
    }
  }
}

const EAVE_OUT = 0.5; // skirt hangs this far out and down from the deck edge
const GABLE_OVERHANG = 0.3;

/**
 * Render only: a clay-tiled skirt, a 45 degree slab hanging 0.5 m out and down from each non-party
 * deck edge, below the parapet. No collider, so it never reads as standable above the deck height.
 * The clay map goes on the skirt only, never on the walkable deck (terracotta means danger).
 */
function eaveSkirt(o: Out, h: HouseSpec): void {
  const k = HK.half;
  const deck = deckY(h);
  const len = Math.hypot(EAVE_OUT, EAVE_OUT);
  for (let f = 0; f < 4; f++) {
    if (h.party[f]) continue;
    const face = f as Face;
    const n = faceNormal(face);
    const d = k + EAVE_OUT / 2;
    const ok = o.kit.add(
      // the clay piece takes the clay tile (look 'home'); other looks keep a flat tint
      o.home ? HOME_CLAY_PIECE : 'cornice',
      h.cx + n[0] * d,
      deck - 0.12 - EAVE_OUT / 2 - 0.04,
      h.cz + n[1] * d,
      2 * k + 2 * EAVE_OUT,
      0.08,
      len,
      yawOf(face),
      c(HOME_CLAY),
      Math.PI / 4,
    );
    if (ok) {
      const r = faceRect(h, face, -k - EAVE_OUT, k + EAVE_OUT, k, k + EAVE_OUT);
      o.boxes.push({
        kind: 'eave',
        min: [r.x0, deck - 0.12 - EAVE_OUT, r.z0],
        max: [r.x1, deck - 0.12, r.z1],
        house: h.id,
      });
    }
  }
}

/** Render only: the gable roof (two clay slabs, ridge along x) and the stepped plaster gable ends. */
function gableRoof(o: Out, h: HouseSpec, plaster: Color, home: boolean): void {
  const k = HK.half;
  const deck = deckY(h);
  const rise = HK.gableRise;
  const len = Math.hypot(k, rise) + GABLE_OVERHANG;
  const pitch = Math.atan2(rise, k);
  for (const face of [2, 3] as Face[]) {
    const n = faceNormal(face);
    const d = k / 2 + GABLE_OVERHANG / 2;
    const ok = o.kit.add(
      home ? HOME_CLAY_PIECE : 'cornice',
      h.cx + n[0] * d,
      deck + (rise * (k - d)) / k - 0.04,
      h.cz + n[1] * d,
      2 * k + 0.6,
      0.08,
      len,
      yawOf(face),
      c(HOME_CLAY),
      pitch,
    );
    if (ok) {
      const r = faceRect(h, face, -k - 0.3, k + 0.3, 0, k + GABLE_OVERHANG);
      o.boxes.push({
        kind: 'gable',
        min: [r.x0, deck, r.z0],
        max: [r.x1, deck + rise, r.z1],
        house: h.id,
      });
    }
  }
  // gable ends: three stepped slabs filling the triangle under the roof (both x ends are walls)
  for (let i = 0; i < 3; i++) {
    const hw = k * (1 - (i + 1) / 3);
    o.box(
      'body',
      'gableEnd',
      h.cx - k,
      deck + (rise * i) / 3,
      h.cz - hw,
      h.cx + k,
      deck + (rise * (i + 1)) / 3,
      h.cz + hw,
      plaster,
      h.id,
    );
  }
}

/** Render only: a ladder on a wall face, two rails and rungs up to the deck. No collider. */
function ladderDecor(o: Out, h: HouseSpec, f: Face): void {
  const k = HK.half;
  const g = h.groundY;
  const top = deckY(h) - 0.2;
  const wood = c(WOOD[1]);
  for (const s of [-0.28, 0.28]) {
    const r = faceRect(h, f, s - 0.03, s + 0.03, k + 0.02, k + 0.1);
    o.rect('body', 'ladderRail', r, g, top, wood, h.id);
  }
  for (let y = g + 0.4; y < top; y += 0.4) {
    const r = faceRect(h, f, -0.25, 0.25, k + 0.04, k + 0.08);
    o.rect('body', 'ladderRung', r, y, y + 0.04, wood, h.id);
  }
}

/**
 * Rects (world xz) of a deck where a render-only rooftop tank must not stand: a strip along every
 * takeoff, run-out and party edge, the zipline launch zone (3 x 3 m, 2 m toward -z of the centre,
 * with a margin) and the foot of the pole.
 */
export function tankKeepOut(h: HouseSpec): Rect[] {
  const k = HK.half;
  const out: Rect[] = [];
  for (let f = 0; f < 4; f++) {
    const face = f as Face;
    const run = h.runout !== undefined && h.runout.some((r) => r.face === face);
    if (h.party[f] || h.takeoff.indexOf(face) >= 0 || run) {
      out.push(faceRect(h, face, -k, k, k - TANK_RUN_UP, k));
    }
  }
  if (h.runout !== undefined && h.runout.length > 0) {
    out.push({ x0: h.cx - 1.75, x1: h.cx + 1.75, z0: h.cz - 3.75, z1: h.cz - 0.25 });
  }
  if (h.pole) {
    const a = poleAnchor(h);
    out.push({ x0: a[0] - 1.5, x1: a[0] + 1.5, z0: a[2] - 1.5, z1: a[2] + 1.5 });
  }
  return out;
}

/** look 'home': a water tank in one free deck corner of some 2-storey houses (seeded). Render only. */
function roofTank(o: Out, h: HouseSpec, seed: number): void {
  if (h.storeys !== 2 || h.roof === 'gable') return;
  const rng = mulberry32((h.id * 104729 + seed * 31 + 7) >>> 0);
  const roll = rng();
  const start = Math.floor(rng() * 4);
  const col = c(HOME_TANK[Math.floor(rng() * HOME_TANK.length)]);
  const yaw = Math.floor(rng() * 4) * (Math.PI / 2);
  if (roll >= TANK_CHANCE) return;
  const keep = tankKeepOut(h);
  const inset = HK.half - HK.parapetThick - TANK_HALF - 0.1;
  const deck = deckY(h);
  for (let i = 0; i < 4; i++) {
    const q = (start + i) % 4;
    const x = h.cx + (q % 2 === 0 ? -inset : inset);
    const z = h.cz + (q < 2 ? -inset : inset);
    const r: Rect = { x0: x - TANK_HALF, x1: x + TANK_HALF, z0: z - TANK_HALF, z1: z + TANK_HALF };
    const clear = keep.every((k) => r.x1 <= k.x0 || r.x0 >= k.x1 || r.z1 <= k.z0 || r.z0 >= k.z1);
    if (!clear) continue;
    if (o.kit.add('homeTank', x, deck, z, TANK_SCALE, TANK_SCALE, TANK_SCALE, yaw, col)) {
      o.boxes.push({
        kind: 'tank',
        min: [r.x0, deck, r.z0],
        max: [r.x1, deck + TANK_UNIT_H * TANK_SCALE, r.z1],
        house: h.id,
      });
    }
    return;
  }
}

/**
 * look 'home': one prayer-flag line along a free deck edge (Medium/High only: posts, string and
 * flags are the `trim` and `flag` pieces, both hidden on Low). Never on a takeoff, run-out, party
 * or roof-stairs edge, and never within 3 m of the zipline pole anchor.
 */
function flagLine(o: Out, h: HouseSpec, seed: number): void {
  if (h.roof === 'gable') return;
  const rng = mulberry32((h.id * 15485863 + seed * 17 + 3) >>> 0);
  const roll = rng();
  const start = Math.floor(rng() * 4);
  if (roll >= FLAG_CHANCE) return;
  const k = HK.half;
  const deck = deckY(h);
  const y = deck + FLAG_POST_H;
  const reach = k - FLAG_INSET; // half length of the line and its depth from the centre
  for (let i = 0; i < 4; i++) {
    const f = ((start + i) % 4) as Face;
    const run = h.runout !== undefined && h.runout.some((r) => r.face === f);
    if (h.party[f] || h.takeoff.indexOf(f) >= 0 || run) continue;
    if (h.stairs !== null && h.stairs.face === f) continue;
    const a = facePoint(h, f, -reach, reach);
    const b = facePoint(h, f, reach, reach);
    if (h.pole) {
      const an = poleAnchor(h);
      // distance from the anchor to the horizontal string
      const dx = Math.max(Math.min(an[0], Math.max(a[0], b[0])), Math.min(a[0], b[0])) - an[0];
      const dz = Math.max(Math.min(an[2], Math.max(a[1], b[1])), Math.min(a[1], b[1])) - an[2];
      if (Math.hypot(dx, dz, y - an[1]) < 3) continue;
    }
    const alongZ = Math.abs(b[1] - a[1]) > Math.abs(b[0] - a[0]);
    const len = 2 * reach;
    const post = c(POLE);
    for (const e of [a, b]) {
      o.box(
        'trim',
        'flagPost',
        e[0] - 0.05,
        deck,
        e[1] - 0.05,
        e[0] + 0.05,
        y,
        e[1] + 0.05,
        post,
        h.id,
      );
    }
    const mx = (a[0] + b[0]) / 2;
    const mz = (a[1] + b[1]) / 2;
    o.kit.add('trim', mx, y - 0.03, mz, len, 0.03, 0.03, alongZ ? Math.PI / 2 : 0, post);
    for (let n = 0; n < FLAG_COUNT; n++) {
      const u = (n + 0.5) / FLAG_COUNT - 0.5;
      const fx = mx + (b[0] - a[0]) * u;
      const fz = mz + (b[1] - a[1]) * u;
      const col = c(HOME_FLAG_COLOURS[n % HOME_FLAG_COLOURS.length]);
      o.kit.add('flag', fx, y - 0.25, fz, 1.3, 1.3, 1.3, yawOf(f) + (n % 2) * Math.PI, col);
    }
    o.boxes.push({
      kind: 'flagLine',
      min: [Math.min(a[0], b[0]) - 0.05, y - 0.5, Math.min(a[1], b[1]) - 0.05],
      max: [Math.max(a[0], b[0]) + 0.05, y, Math.max(a[1], b[1]) + 0.05],
      house: h.id,
    });
    return;
  }
}

/**
 * look 'home': dried-crop bundles hung under the roof cornice on some walls and a banana plant at
 * the foot of one. Only on walls without a party side, and not on a balcony, awning or stairs wall
 * (those are busy). Built from `trim` and `canopy`, both hidden on Low; render only.
 */
function cropDress(o: Out, h: HouseSpec, seed: number): void {
  const rng = mulberry32((h.id * 49979687 + seed * 13 + 11) >>> 0);
  const k = HK.half;
  const deck = deckY(h);
  const free: Face[] = [];
  for (let f = 0; f < 4; f++) {
    const face = f as Face;
    if (h.party[f] || h.balcony === face || h.awnings.indexOf(face) >= 0) continue;
    if (h.stairs !== null && h.stairs.face === face) continue;
    free.push(face);
  }
  for (let i = 0; i < free.length; i++) {
    if (rng() >= CROP_FACE_CHANCE) continue;
    const lens = [0.9, 1.1, 0.8];
    for (let n = 0; n < 3; n++) {
      const s = (n - 1) * 0.45;
      const r = faceRect(h, free[i], s - 0.11, s + 0.11, k, k + 0.12);
      const col = c(n === 1 ? CROP_CHILI : CROP_CORN);
      o.rect('trim', 'cropHang', r, deck - 0.32 - lens[n], deck - 0.32, col, h.id);
    }
  }
  if (free.length > 0 && rng() < BANANA_CHANCE) {
    const f = free[Math.floor(rng() * free.length)];
    const sgn = rng() < 0.5 ? -1 : 1;
    const p = facePoint(h, f, sgn * 3.3, k + BANANA_REACH);
    const g = h.groundY;
    o.box(
      'trim',
      'bananaStem',
      p[0] - 0.07,
      g,
      p[1] - 0.07,
      p[0] + 0.07,
      g + 1.7,
      p[1] + 0.07,
      c(BANANA_STEM),
      h.id,
    );
    o.kit.add('canopy', p[0], g + 1.9, p[1], 0.7, 0.3, 0.7, 0, c(BANANA_LEAF));
    o.kit.add('canopy', p[0], g + 1.6, p[1], 0.55, 0.22, 0.55, 0.8, c(BANANA_LEAF));
    o.boxes.push({
      kind: 'banana',
      min: [p[0] - 0.7, g, p[1] - 0.7],
      max: [p[0] + 0.7, g + 2.2, p[1] + 0.7],
      house: h.id,
    });
  }
}

/**
 * Section landmarks (v2, 2026-12-12): five stacks of kit boxes, one per section, standing off the route.
 * Brick, clay and tin only (cream means safe, gold interactive, terracotta danger). Render only: no collider,
 * so the hero never touches one. Each stack shares one centre; `sink` runs the base below the plinth so a slope never shows a gap.
 */
const LANDMARKS: ReadonlyArray<ReadonlyArray<readonly [string, number, number, number]>> = [
  // 0 timber watch tower at the spawn: legs, platform, cabin, tin roof
  [
    ['clay', 3, 6, 3],
    ['brick', 4.2, 0.4, 4.2],
    ['brick', 3, 2.2, 3],
    ['tin', 4.4, 0.5, 4.4],
  ],
  // 1 small shrine roof
  [
    ['brick', 3, 1.4, 3],
    ['clay', 2, 2.2, 2],
    ['tin', 3.6, 0.4, 3.6],
    ['tin', 0.3, 1, 0.3],
  ],
  // 2 market terrace with a cloth canopy
  [
    ['clay', 8, 1.2, 6],
    ['brick', 0.4, 3, 0.4],
    ['brick', 8.4, 0.25, 6.4],
    ['tin', 8.8, 0.3, 6.8],
  ],
  // 3 stepped brick tower
  [
    ['brick', 6, 4, 6],
    ['clay', 4.6, 4, 4.6],
    ['brick', 3.2, 4, 3.2],
    ['clay', 1.8, 2, 1.8],
    ['tin', 2.6, 0.4, 2.6],
  ],
  // 4 multi-tier pagoda at the goal
  [
    ['brick', 5, 2.5, 5],
    ['tin', 7, 0.4, 7],
    ['clay', 4, 2.2, 4],
    ['tin', 5.6, 0.4, 5.6],
    ['clay', 3, 2, 3],
    ['tin', 4.2, 0.4, 4.2],
    ['clay', 2, 1.8, 2],
    ['tin', 2.8, 0.4, 2.8],
    ['tin', 0.3, 2.5, 0.3],
  ],
];
function dressLandmark(o: Out, p: PropSpec): void {
  const stack = LANDMARKS[p.lm ?? 0];
  if (stack === undefined) return;
  const sink = 3;
  let y = p.groundY - sink;
  for (let i = 0; i < stack.length; i++) {
    const [mat, w, h, d] = stack[i];
    const hh = i === 0 ? h + sink : h;
    const col = mat === 'brick' ? BRICK : mat === 'clay' ? HOME_CLAY : HOME_TIN;
    // the canopy posts of the market (2) are four corner posts, not one centre block
    if (p.lm === 2 && i === 1) {
      for (const sx of [-1, 1])
        for (const sz of [-1, 1])
          o.kit.add('crate', p.x + sx * 3.8, y, p.z + sz * 2.8, w, h, d, 0, c(col));
    } else {
      o.kit.add(mat === 'tin' ? 'homeTin' : 'crate', p.x, y, p.z, w, hh, d, 0, c(col));
    }
    y += hh;
  }
}

function dressProp(o: Out, p: PropSpec, home: boolean): void {
  const g = p.groundY;
  const sq = (size: number): Rect => ({
    x0: p.x - size / 2,
    x1: p.x + size / 2,
    z0: p.z - size / 2,
    z1: p.z + size / 2,
  });
  switch (p.kind) {
    case 'landmark':
      dressLandmark(o, p);
      return;
    case 'crate': {
      const r = sq(HK.crate);
      if (o.kit.add('crate', p.x, g, p.z, HK.crate, HK.crate, HK.crate, p.yaw, c(CREAM))) {
        o.boxes.push({ kind: 'crate', min: [r.x0, g, r.z0], max: [r.x1, g + HK.crate, r.z1] });
      }
      return;
    }
    case 'boxPile': {
      // two stacked-looking crate blocks side by side under the 1.6 x 1.6 cushion slab
      const sz = HK.boxPileSize;
      const t = HK.boxPileTop;
      for (let i = 0; i < 2; i++) {
        const z = p.z + (i === 0 ? -sz / 4 : sz / 4);
        if (!o.kit.add('crate', p.x, g, z, sz, t, sz / 2, p.yaw, c(i === 0 ? CREAM : '#d3bf8a')))
          return;
      }
      const r = sq(sz);
      o.boxes.push({ kind: 'boxPile', min: [r.x0, g, r.z0], max: [r.x1, g + t, r.z1] });
      return;
    }
    case 'hay': {
      const r = sq(HK.haySize);
      if (o.kit.add('crate', p.x, g, p.z, HK.haySize, HK.hayTop, HK.haySize, p.yaw, c(HAY))) {
        o.boxes.push({ kind: 'hay', min: [r.x0, g, r.z0], max: [r.x1, g + HK.hayTop, r.z1] });
        if (home) hayCover(o, p);
      }
      return;
    }
    case 'shed': {
      // toilet block: brick body, thin cream cap marks the walkable roof (safe)
      const r = sq(HK.shedSize);
      const cap = 0.06;
      if (
        !o.kit.add(
          'crate',
          p.x,
          g,
          p.z,
          HK.shedSize,
          HK.shedTop - cap,
          HK.shedSize,
          p.yaw,
          c(BRICK),
        )
      )
        return;
      o.kit.add(
        'crate',
        p.x,
        g + HK.shedTop - cap,
        p.z,
        HK.shedSize,
        cap,
        HK.shedSize,
        p.yaw,
        c(CREAM),
      );
      // look 'home': a clay-tile eave band under the cream cap (the walkable top stays cream)
      if (home) {
        const e = HK.shedSize + 0.2;
        o.kit.add(
          HOME_CLAY_PIECE,
          p.x,
          g + HK.shedTop - cap - 0.2,
          p.z,
          e,
          0.2,
          e,
          p.yaw,
          c(HOME_CLAY),
        );
      }
      o.boxes.push({ kind: 'shed', min: [r.x0, g, r.z0], max: [r.x1, g + HK.shedTop, r.z1] });
      return;
    }
    case 'tramp': {
      const r = sq(HK.trampSize);
      const top = HK.trampTop;
      if (
        !o.kit.add(
          'crate',
          p.x,
          g,
          p.z,
          HK.trampSize,
          top - 0.04,
          HK.trampSize,
          p.yaw,
          c(TRAMP_RIM),
        )
      )
        return;
      o.kit.add(
        'crate',
        p.x,
        g + top - 0.04,
        p.z,
        HK.trampSize - 0.3,
        0.04,
        HK.trampSize - 0.3,
        p.yaw,
        c(CREAM),
      );
      o.boxes.push({ kind: 'tramp', min: [r.x0, g, r.z0], max: [r.x1, g + top, r.z1] });
      return;
    }
  }
}

/**
 * look 'home': a tin/tarp strip across the top and two straw bands round the body of a hay stack.
 * Tin strip from `homeTin` (flat tint on Low, tin tile on Medium/High) and straw bands from
 * `homeStraw` (Low hides it); the cream body
 * stays and nothing rises more than 2 cm over the cushion top, so the landing height is unchanged.
 */
function hayCover(o: Out, p: PropSpec): void {
  const g = p.groundY;
  const top = g + HK.hayTop;
  const wide = HK.haySize + 0.08; // proud of the body by 4 cm a side
  let ok = o.kit.add(
    'homeTin',
    p.x,
    top - 0.06,
    p.z,
    HK.haySize - 0.9,
    0.08,
    HK.haySize,
    p.yaw,
    c(HOME_TIN),
  );
  const bands = [0.22, 0.52];
  for (let i = 0; i < bands.length; i++) {
    // `tank` is the home kit's straw-textured unit box (DecorKit, named decor_homeStraw)
    ok = o.kit.add('tank', p.x, g + bands[i], p.z, wide, 0.12, wide, p.yaw, c(HOME_STRAW)) && ok;
  }
  // Medium/High only (`trim` is hidden on Low): a stepped straw dome on the cushion top. Render only;
  // the cushion slab the sim reads is unchanged, so a landing just sinks into the dome.
  if (ok) {
    let y = top + 0.02;
    const steps: [number, number][] = [
      [0.72, 0.1],
      [0.5, 0.1],
      [0.28, 0.08],
    ];
    for (const [f, hgt] of steps) {
      const w = HK.haySize * f;
      ok = o.kit.add('trim', p.x, y, p.z, w, hgt, w, p.yaw, c(HOME_STRAW)) && ok;
      y += hgt;
    }
    o.boxes.push({
      kind: 'hayDome',
      min: [p.x - HK.haySize * 0.36, top + 0.02, p.z - HK.haySize * 0.36],
      max: [p.x + HK.haySize * 0.36, y, p.z + HK.haySize * 0.36],
    });
  }
  if (ok) {
    o.boxes.push({
      kind: 'hayCover',
      min: [p.x - wide / 2, g, p.z - wide / 2],
      max: [p.x + wide / 2, top + 0.02, p.z + wide / 2],
    });
  }
}

/** Draws every house and prop through one instanced kit. userData: stats (HouseDecorStats), boxes. */
export function buildHouseDecor(
  houses: HouseSpec[],
  props: PropSpec[],
  seed = 1,
  opts: HouseDecorOptions = {},
): Group {
  const home = opts.look === 'home';
  const o = new Out(houses.length, home);
  const shutterIdx = { n: 0 };
  let windows = 0;
  let shops = 0;
  let doors = 0;
  for (let i = 0; i < houses.length; i++) {
    dressHouse(o, houses[i], seed, shutterIdx, home, opts.deckClear === true);
    windows += windowSlots(houses[i]).length;
    shops += houses[i].awnings.length;
    if (houses[i].balcony !== -1) doors++;
  }
  for (let i = 0; i < props.length; i++) dressProp(o, props[i], home);

  const used: Record<string, number> = {};
  let refused = 0;
  for (const id of Object.keys(o.kit.used)) {
    used[id] = o.kit.used[id as PieceId];
    refused += o.kit.dropped[id as PieceId];
  }
  const g = o.kit.finish();
  g.name = 'houseV2';
  const stats: HouseDecorStats = { houses: houses.length, windows, shops, doors, refused, used };
  g.userData.stats = stats;
  g.userData.boxes = o.boxes;
  return g;
}
