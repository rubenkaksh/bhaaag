import { Euler, Quaternion, Vector3 } from 'three';
import { describe, expect, it } from 'vitest';
import {
  armCoord,
  armWeights,
  liftToReach,
  restAlign,
  solveElbow,
  swingTo,
  toLocal,
} from '../../src/adapters/render/heroRetarget';

const close = (a: Vector3, b: Vector3, eps = 1e-6): void => {
  expect(a.distanceTo(b)).toBeLessThan(eps);
};

describe('heroRetarget', () => {
  it('swingTo turns the from direction onto the to direction', () => {
    const q = new Quaternion().setFromEuler(new Euler(0.3, -0.7, 0.2));
    const from = new Vector3(0, -1, 0).applyQuaternion(q);
    const to = new Vector3(1, 2, -0.5);
    swingTo(q, from.clone(), to);
    close(new Vector3(0, -1, 0).applyQuaternion(q), to.clone().normalize());
  });

  it('restAlign carries the model limb along the driver limb for any driver rotation', () => {
    const rest = new Vector3(0.4, -0.7, 0.3); // A-pose sleeve direction
    const align = restAlign(rest, new Vector3(0, -1, 0), new Quaternion());
    const driver = new Quaternion().setFromEuler(new Euler(-1.2, 0.4, 0.9));
    const bone = driver.clone().multiply(align);
    close(rest.clone().normalize().applyQuaternion(bone), new Vector3(0, -1, 0).applyQuaternion(driver));
  });

  it('toLocal inverts parent composition', () => {
    const parent = new Quaternion().setFromEuler(new Euler(0.5, 0.1, -0.3));
    const world = new Quaternion().setFromEuler(new Euler(-0.2, 1.1, 0.4));
    const local = toLocal(parent, world, new Quaternion());
    expect(Math.abs(parent.clone().multiply(local).dot(world))).toBeCloseTo(1, 9);
  });

  it('solveElbow keeps bone lengths and bends toward the hint', () => {
    const s = new Vector3(0.2, 1.5, 0);
    const t = new Vector3(0.25, 2.0, 0.1);
    const e = new Vector3();
    const hint = new Vector3(0, 0, -1);
    solveElbow(s, t, 0.26, 0.38, hint, e);
    expect(e.distanceTo(s)).toBeCloseTo(0.26, 6);
    expect(e.distanceTo(t)).toBeCloseTo(0.38, 6);
    const u = t.clone().sub(s).normalize();
    const off = e.clone().sub(s);
    off.addScaledVector(u, -off.dot(u));
    expect(off.dot(hint)).toBeGreaterThan(0);
  });

  it('solveElbow straightens toward an out-of-reach target', () => {
    const s = new Vector3(0, 1.5, 0);
    const t = new Vector3(0, 3, 0);
    const e = new Vector3();
    const d = solveElbow(s, t, 0.3, 0.3, new Vector3(0, 0, -1), e);
    expect(d).toBeCloseTo(0.6, 3);
    expect(e.x).toBeCloseTo(0, 1);
    expect(e.z).toBeCloseTo(0, 1);
    expect(e.y).toBeCloseTo(1.8, 2);
  });

  it('liftToReach is 0 in reach and lifts exactly onto the reach sphere', () => {
    const s = new Vector3(0.2, 1.48, 0);
    expect(liftToReach(s, new Vector3(0.2, 1.9, 0.1), 0.6)).toBe(0);
    expect(liftToReach(s, new Vector3(0.2, 1.0, 0), 0.3)).toBe(0);
    const t = new Vector3(0.07, 2.2, 0.05);
    const l = liftToReach(s, t, 0.6);
    expect(l).toBeGreaterThan(0);
    expect(s.clone().add(new Vector3(0, l, 0)).distanceTo(t)).toBeCloseTo(0.6, 6);
  });

  it('armCoord and armWeights split the sleeve into chest, upper arm and forearm', () => {
    const out = { t: 0, r: 0 };
    armCoord(new Vector3(0.5, 1, 0.1), new Vector3(0, 1, 0), new Vector3(1, 1, 0), out);
    expect(out.t).toBeCloseTo(0.5, 9);
    expect(out.r).toBeCloseTo(0.1, 9);
    const w = [0, 0, 0];
    for (const t of [-0.3, 0, 0.1, 0.35, 0.4, 0.5, 1.2]) {
      armWeights(t, 0.4, w);
      expect(w[0] + w[1] + w[2]).toBeCloseTo(1, 9);
    }
    expect(armWeights(-0.3, 0.4, w)[0]).toBe(1);
    expect(armWeights(0.2, 0.4, w)[1]).toBe(1);
    expect(armWeights(0.9, 0.4, w)[2]).toBe(1);
  });
});
