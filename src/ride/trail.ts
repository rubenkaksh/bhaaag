import { RIDE } from './tuning';

export type Surface = 'dirt' | 'gravel' | 'rock' | 'mud' | 'grass';

export const GRIP: Record<Surface, number> = {
  dirt: 0.95,
  gravel: 0.6,
  rock: 0.78,
  mud: 0.38,
  grass: 0.5,
};
/** Extra rolling drag per surface (m/s^2 at 10 m/s). */
export const SURFACE_DRAG: Record<Surface, number> = {
  dirt: 0.2,
  gravel: 0.9,
  rock: 0.5,
  mud: 2.4,
  grass: 2.2,
};
/** Tyre stiffness (1/s): how fast grip pulls slip back while the budget allows. Low = the bike drifts in bends. */
export const TYRE_RELAX: Record<Surface, number> = {
  dirt: 9,
  gravel: 3.6,
  rock: 6,
  mud: 2.6,
  grass: 3,
};
/** Sideways kicks (m/s^2 at 10 m/s) from loose stones and slate edges: the twitch in the bars. */
export const SURFACE_KICK: Record<Surface, number> = {
  dirt: 0.4,
  gravel: 1.6,
  rock: 2.6,
  mud: 1,
  grass: 1.2,
};
/** Bump amplitude (m) a surface shakes the bike by. */
export const SURFACE_BUMP: Record<Surface, number> = {
  dirt: 0.015,
  gravel: 0.035,
  rock: 0.07,
  mud: 0.02,
  grass: 0.04,
};

interface Zone {
  from: number;
  to: number;
  surface: Surface;
}

/** Hand-placed zones along the trail (arc length in metres), a hill trail with a cliff on the right. */
export const ZONES: readonly Zone[] = [
  { from: 0, to: 110, surface: 'dirt' },
  { from: 110, to: 250, surface: 'gravel' },
  { from: 250, to: 330, surface: 'dirt' },
  { from: 330, to: 460, surface: 'rock' },
  { from: 460, to: 520, surface: 'gravel' },
  { from: 520, to: 590, surface: 'mud' },
  { from: 590, to: 700, surface: 'dirt' },
  { from: 700, to: 830, surface: 'gravel' },
  { from: 830, to: 900, surface: 'rock' },
];

export function zoneSurface(s: number): Surface {
  for (const z of ZONES) if (s >= z.from && s < z.to) return z.surface;
  return 'dirt';
}

/** Heading of the trail centreline at arc length s (radians, 0 = +z). Deterministic. */
export function trailHeading(s: number): number {
  return 0.55 * Math.sin(s / 61) + 0.32 * Math.sin(s / 23 + 1.3) + 0.2 * Math.sin(s / 150 + 0.4);
}

export interface Trail {
  /** One point per metre. */
  x: Float32Array;
  z: Float32Array;
  y: Float32Array;
  /** Unit tangent. */
  tx: Float32Array;
  tz: Float32Array;
  n: number;
}

export function buildTrail(): Trail {
  const n = RIDE.trailLength + 1;
  const x = new Float32Array(n);
  const z = new Float32Array(n);
  const y = new Float32Array(n);
  const tx = new Float32Array(n);
  const tz = new Float32Array(n);
  let px = 0;
  let pz = 0;
  for (let i = 0; i < n; i++) {
    const h = trailHeading(i);
    tx[i] = Math.sin(h);
    tz[i] = Math.cos(h);
    x[i] = px;
    z[i] = pz;
    y[i] = -RIDE.grade * i + 1.6 * Math.sin(i / 37) + 0.9 * Math.sin(i / 13 + 2);
    px += tx[i];
    pz += tz[i];
  }
  return { x, z, y, tx, tz, n };
}

export interface TrailFix {
  /** Arc length of the nearest centreline point. */
  s: number;
  /** Signed lateral offset (m): positive is to the right of travel (the cliff side). */
  d: number;
  surface: Surface;
  /** Cross-slope component: ground height gradient to the right (m per m). */
  cross: number;
  /** Down-trail slope (rise per metre; negative is downhill). */
  slope: number;
}

/** Nearest-point lookup, searching a window around `hint` so it stays O(1) per tick. */
export function locate(t: Trail, px: number, pz: number, hint: number): TrailFix {
  const lo = Math.max(0, Math.floor(hint) - 14);
  const hi = Math.min(t.n - 1, Math.floor(hint) + 14);
  let best = lo;
  let bd = Infinity;
  for (let i = lo; i <= hi; i++) {
    const dx = px - t.x[i]!;
    const dz = pz - t.z[i]!;
    const d2 = dx * dx + dz * dz;
    if (d2 < bd) {
      bd = d2;
      best = i;
    }
  }
  const dx = px - t.x[best]!;
  const dz = pz - t.z[best]!;
  // right of travel = (tz, -tx)
  const d = dx * t.tz[best]! - dz * t.tx[best]!;
  const along = dx * t.tx[best]! + dz * t.tz[best]!;
  const s = best + along;
  const off = Math.abs(d) > RIDE.trailHalfWidth;
  const surface: Surface = off ? 'grass' : zoneSurface(s);
  const j = Math.min(t.n - 2, best);
  const slope = t.y[j + 1]! - t.y[j]!;
  // Camber: the trail tilts slightly toward the cliff on the right.
  const cross = 0.05;
  return { s, d, surface, cross, slope };
}

/** Deterministic hash noise in [-1, 1]. */
export function hash2(a: number, b: number): number {
  let h = Math.imul(a | 0, 374761393) ^ Math.imul(b | 0, 668265263);
  h = Math.imul(h ^ (h >>> 13), 1274126177);
  return ((h ^ (h >>> 16)) >>> 0) / 2147483648 - 1;
}

/** Ground height at arc length s and lateral offset d (right positive). Bank on the left, cliff on the right. */
export function groundHeight(t: Trail, s: number, d: number): number {
  const i = Math.max(0, Math.min(t.n - 2, Math.floor(s)));
  const f = Math.max(0, Math.min(1, s - i));
  const base = t.y[i]! * (1 - f) + t.y[i + 1]! * f;
  let h = base - 0.05 * d; // camber toward the cliff
  if (d < -3.4) h += (-3.4 - d) * 0.6; // hillside bank
  if (d > 4.2) h -= (d - 4.2) * 1.1 + (d - 4.2) * (d - 4.2) * 0.05; // drop-off
  return h;
}
