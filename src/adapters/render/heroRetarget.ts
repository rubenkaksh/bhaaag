// Pure retarget maths for the GLB hero (heroModel.ts). three math types only (no scene, no
// WebGL), so tests/adapters/heroRetarget.test.ts runs it in node. All vectors and rotations are
// in the hero body frame (rig.body local: metres, y up, +z = facing, +x = the hero's left).
import { Quaternion, Vector3 } from 'three';

const _a = new Vector3();
const _b = new Vector3();
const _u = new Vector3();
const _n = new Vector3();
const _q = new Quaternion();

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

export function smoothstep(e0: number, e1: number, x: number): number {
  const t = clamp((x - e0) / (e1 - e0), 0, 1);
  return t * t * (3 - 2 * t);
}

/** Pre-multiplies q by the shortest rotation that turns direction `from` onto `to`; q keeps its twist. */
export function swingTo(q: Quaternion, from: Vector3, to: Vector3): Quaternion {
  const lf = from.length();
  const lt = to.length();
  if (lf < 1e-9 || lt < 1e-9) return q;
  _a.copy(from).divideScalar(lf);
  _b.copy(to).divideScalar(lt);
  _q.setFromUnitVectors(_a, _b);
  return q.premultiply(_q);
}

/**
 * Rest-offset composition. A model bone whose bind rotation is the identity (axis-aligned with the
 * body frame, like every heroRig joint) but whose mesh segment points along `restDir` gets
 * `align` = the rotation taking restDir onto the driver's rest direction. Body-frame rotation of
 * the bone = driver joint body-frame rotation * align, so at the driver's rest the model limb lies
 * along the driver limb and every driver rotation then carries it the same way.
 */
export function restAlign(restDir: Vector3, driverRestDir: Vector3, out: Quaternion): Quaternion {
  _a.copy(restDir).normalize();
  _b.copy(driverRestDir).normalize();
  return out.setFromUnitVectors(_a, _b);
}

/** Local rotation of a bone whose parent has body-frame rotation `parent`, so it ends at body-frame `world`. */
export function toLocal(parent: Quaternion, world: Quaternion, out: Quaternion): Quaternion {
  return out.copy(parent).invert().multiply(world);
}

/**
 * Two-bone solve: elbow position for shoulder s, target t and bone lengths a (upper) and b
 * (lower), bent toward `hint` (any vector off the s-t line). An out-of-reach target gives a
 * straight limb pointing at it. Returns the clamped shoulder-to-wrist distance.
 */
export function solveElbow(
  s: Vector3,
  t: Vector3,
  a: number,
  b: number,
  hint: Vector3,
  out: Vector3,
): number {
  _u.subVectors(t, s);
  let d = _u.length();
  if (d < 1e-6) {
    _u.set(0, -1, 0);
    d = 1e-6;
  } else _u.divideScalar(d);
  const dc = clamp(d, Math.abs(a - b) + 1e-4, a + b - 1e-4);
  const cosA = clamp((a * a + dc * dc - b * b) / (2 * a * dc), -1, 1);
  const sinA = Math.sqrt(1 - cosA * cosA);
  _n.copy(hint).addScaledVector(_u, -hint.dot(_u));
  if (_n.lengthSq() < 1e-10) {
    // hint along the limb: any perpendicular will do
    _n.set(0, 0, -1).addScaledVector(_u, _u.z);
    if (_n.lengthSq() < 1e-10) _n.set(1, 0, 0).addScaledVector(_u, -_u.x);
  }
  _n.normalize();
  out
    .copy(s)
    .addScaledVector(_u, cosA * a)
    .addScaledVector(_n, sinA * a);
  return dc;
}

/**
 * Upward body-frame lift that lets an arm of reach r rooted at s touch an overhead target t.
 * 0 when t is in reach or not above s. When even a level arm is too short sideways it returns
 * the full height difference (the caller caps it).
 */
export function liftToReach(s: Vector3, t: Vector3, r: number): number {
  const dx = t.x - s.x;
  const dy = t.y - s.y;
  const dz = t.z - s.z;
  if (dy <= 0) return 0;
  if (dx * dx + dy * dy + dz * dz <= r * r) return 0;
  const h2 = dx * dx + dz * dz;
  if (h2 >= r * r) return dy;
  return dy - Math.sqrt(r * r - h2);
}

/** Arm-line coordinates of p for the line s -> h: t (0 at s, 1 at h) and r (distance from the line). */
export function armCoord(p: Vector3, s: Vector3, h: Vector3, out: { t: number; r: number }): void {
  _u.subVectors(h, s);
  const l2 = _u.lengthSq();
  _a.subVectors(p, s);
  const t = l2 > 1e-12 ? _a.dot(_u) / l2 : 0;
  out.t = t;
  out.r = _a.addScaledVector(_u, -t).length();
}

/**
 * Arm skin weights along the arm line: chest near the shoulder cap, upper arm, then forearm past
 * the elbow at elbowT; smooth blends so the sleeve bends instead of tearing. Writes [chest,
 * upper, fore], summing to 1.
 */
export function armWeights(t: number, elbowT: number, out: number[]): number[] {
  const chest = 1 - smoothstep(-0.12, 0.04, t);
  const fore = smoothstep(elbowT - 0.07, elbowT + 0.07, t);
  out[0] = chest;
  out[1] = (1 - chest) * (1 - fore);
  out[2] = (1 - chest) * fore;
  return out;
}
