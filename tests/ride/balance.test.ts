import { describe, expect, it } from 'vitest';
import {
  initBike,
  placeBike,
  stepBike,
  type BikeState,
  type RideInput,
} from '../../src/ride/bikeSim';
import { autopilot, balanceSteer } from '../../src/ride/autopilot';
import { buildTrail } from '../../src/ride/trail';

const trail = buildTrail();

/** Hold a speed with throttle and brake. */
function holdSpeed(b: BikeState, v: number): Pick<RideInput, 'throttle' | 'brake'> {
  return { throttle: b.vf < v ? 0.6 : 0, brake: b.vf > v + 0.4 ? 0.3 : 0 };
}

function run(
  b: BikeState,
  seconds: number,
  input: (b: BikeState, i: number) => RideInput,
): BikeState {
  for (let i = 0; i < seconds * 60 && b.status === 'riding'; i++) stepBike(b, input(b, i), trail);
  return b;
}

/** Peak |lean - leanReq| over 3 s after a sideways shove; Infinity if the bike goes down. */
function shoveScore(v: number, stand: boolean, shove = 0.8): number {
  const b = placeBike(trail, 20, v);
  let peak = 0;
  for (let i = 0; i < 180 && b.status === 'riding'; i++) {
    if (i === 30) {
      b.leanRate += shove;
      b.vl += 0.6;
    }
    const a = autopilot(b, v, stand);
    Object.assign(a, holdSpeed(b, v));
    stepBike(b, a, trail);
    peak = Math.max(peak, Math.abs(b.lean - b.leanReq));
  }
  return b.status === 'riding' ? peak : Infinity;
}

describe('balance', () => {
  it('a slow bike tips if nobody catches it, and a rider who steers into the fall keeps it up', () => {
    const left = placeBike(trail, 20, 3);
    left.lean = 0.12;
    run(left, 4, (b) => ({ ...holdSpeed(b, 3), steer: 0 }));
    expect(left.cause).toBe('tipped');

    const caught = placeBike(trail, 20, 3);
    caught.lean = 0.12;
    run(caught, 6, (b) => ({
      ...holdSpeed(b, 3),
      steer: Math.max(-1, Math.min(1, balanceSteer(b))),
    }));
    expect(caught.status).toBe('riding');
    expect(Math.abs(caught.lean)).toBeLessThan(0.4);
  });

  it('gas catches a small slow tip', () => {
    const b = placeBike(trail, 20, 3);
    b.lean = 0.06;
    run(b, 4, () => ({ throttle: 1, brake: 0, steer: 0 }));
    expect(b.cause).not.toBe('tipped');
  });

  it('a seated rider puts a foot down below walking pace, even when asking to stand', () => {
    for (const stand of [false, true]) {
      const b = placeBike(trail, 20, 0.8);
      b.lean = 0.3;
      run(b, 1, () => ({ throttle: 0, brake: 0.2, steer: 0, stand }));
      expect(b.status).toBe('riding');
      expect(b.dab).toBe(true);
      expect(Math.abs(b.lean)).toBeLessThan(0.05);
    }
  });

  it('standing at 8-10 m/s is the most forgiving', () => {
    for (const v of [8, 10]) expect(shoveScore(v, true)).toBeLessThan(shoveScore(v, false));
    expect(shoveScore(8, true)).toBeLessThan(shoveScore(5, true));
    expect(shoveScore(8, true)).toBeLessThan(shoveScore(16, false));
  });

  it('standing slow costs balance', () => {
    expect(shoveScore(3, true, 0.3)).toBeGreaterThan(shoveScore(3, false, 0.3));
  });

  it('standing at 9 m/s leans less over the whole trail than sitting', () => {
    const peakLean = (stand: boolean) => {
      const b = initBike(trail);
      let m = 0;
      run(b, 200, (x) => {
        m = Math.max(m, Math.abs(x.lean));
        return autopilot(x, 9, stand);
      });
      expect(b.status).toBe('finished');
      return m;
    };
    expect(peakLean(true)).toBeLessThan(peakLean(false));
  });
});

describe('wobble', () => {
  /** Gravel at s=130, a skid injected; the rider either fights (big steer, full gas) or rides it out. */
  function skid(v: number, fight: boolean): { b: BikeState; maxW: number } {
    const b = placeBike(trail, 130, v);
    let maxW = 0;
    run(b, 6, (x, i) => {
      if (i === 2) x.vl = 1.2;
      const a = autopilot(x, v);
      if (fight) {
        a.steer = Math.max(-1, Math.min(1, a.steer * 3));
        a.throttle = 1;
      } else if (i > 2) {
        a.throttle = 0;
        a.steer = Math.max(-1, Math.min(1, balanceSteer(x)));
      }
      maxW = Math.max(maxW, x.wobble);
      return a;
    });
    return { b, maxW };
  }

  it('a skid at speed grows into a wobble when the rider fights it', () => {
    const { b, maxW } = skid(16, true);
    expect(maxW).toBeGreaterThan(0.5);
    expect(b.status).not.toBe('riding');
    expect(['wobble', 'edge', 'slip', 'tipped']).toContain(b.cause);
  });

  it('no wobble below the threshold', () => {
    expect(skid(11, false).maxW).toBe(0);
  });

  it('easing off and holding the bars rides it out', () => {
    const { b, maxW } = skid(16, false);
    expect(maxW).toBeGreaterThan(0);
    expect(b.wobble).toBeLessThan(0.05);
    expect(b.cause).not.toBe('wobble');
  });
});
