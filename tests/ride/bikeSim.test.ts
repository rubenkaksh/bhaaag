import { describe, expect, it } from 'vitest';
import { initBike, stepBike, type RideInput } from '../../src/ride/bikeSim';
import { autopilot, balanceSteer } from '../../src/ride/autopilot';
import { buildTrail, trailHeading } from '../../src/ride/trail';

const trail = buildTrail();

/** Rider who steers to follow the trail heading, with a given throttle. */
function drive(seconds: number, throttle: (v: number) => number, extra = 0) {
  const b = initBike(trail);
  for (let i = 0; i < seconds * 60 && b.status === 'riding'; i++) {
    const want = trailHeading(b.s + 6) + extra;
    const err = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
    const centre = -b.d * 0.12;
    const inp: RideInput = {
      throttle: throttle(b.vf),
      brake: 0,
      steer: Math.max(-1, Math.min(1, err * 2.2 + centre + balanceSteer(b))),
    };
    stepBike(b, inp, trail);
  }
  return b;
}

describe('bike sim', () => {
  it('is deterministic', () => {
    const a = drive(20, () => 0.6);
    const b = drive(20, () => 0.6);
    expect(a.x).toBe(b.x);
    expect(a.z).toBe(b.z);
  });

  it('holds the trail at a steady pace', () => {
    const b = drive(60, (v) => (v < 9 ? 0.7 : 0.2));
    expect(b.status).toBe('riding');
    expect(Math.abs(b.d)).toBeLessThan(3.2);
    expect(b.s).toBeGreaterThan(300);
  });

  it('slides sideways on mud under full throttle and hard steer', () => {
    const b = initBike(trail);
    b.s = 540;
    b.vf = 14;
    // place on the trail at s=540
    b.x = trail.x[540]!;
    b.z = trail.z[540]!;
    b.yaw = Math.atan2(trail.tx[540]!, trail.tz[540]!);
    let maxSlip = 0;
    for (let i = 0; i < 90 && b.status === 'riding'; i++) {
      stepBike(b, { throttle: 1, brake: 0, steer: 1 }, trail);
      maxSlip = Math.max(maxSlip, b.slip);
    }
    expect(maxSlip).toBeGreaterThan(2);
  });

  it('grips better on dirt than on mud for the same inputs', () => {
    const run = (s0: number) => {
      const b = initBike(trail);
      b.s = s0;
      b.x = trail.x[s0]!;
      b.z = trail.z[s0]!;
      b.yaw = Math.atan2(trail.tx[s0]!, trail.tz[s0]!);
      b.vf = 10;
      let m = 0;
      for (let i = 0; i < 60; i++) {
        stepBike(b, { throttle: 0.5, brake: 0, steer: 0.8 }, trail);
        m = Math.max(m, b.slip);
      }
      return m;
    };
    expect(run(560)).toBeGreaterThan(run(20));
  });

  it('falls off the cliff edge when steering right off the trail', () => {
    const b = initBike(trail);
    b.vf = 8;
    for (let i = 0; i < 60 * 20 && b.status === 'riding'; i++) {
      stepBike(b, { throttle: 0.6, brake: 0, steer: 1 }, trail);
    }
    expect(['fell', 'crashed']).toContain(b.status);
  });

  it('finishes the whole trail at a steady 5-12 m/s, with small but visible slides on loose ground', () => {
    for (const [cruise, stand] of [
      [5, false],
      [9, false],
      [12, false],
      [9, true],
    ] as const) {
      const b = initBike(trail);
      let maxSlip = 0;
      let looseSlip = 0;
      for (let i = 0; i < 60 * 200 && b.status === 'riding'; i++) {
        stepBike(b, autopilot(b, cruise, stand), trail);
        maxSlip = Math.max(maxSlip, b.slip);
        if (b.surface === 'gravel' || b.surface === 'rock') looseSlip = Math.max(looseSlip, b.slip);
      }
      expect(b.status).toBe('finished');
      expect(maxSlip).toBeLessThan(1.5);
      expect(looseSlip).toBeGreaterThan(0.3);
    }
  });

  it('slides more on gravel than on dirt at a steady pace', () => {
    const b = initBike(trail);
    const peak: Record<string, number> = {};
    for (let i = 0; i < 60 * 200 && b.status === 'riding'; i++) {
      stepBike(b, autopilot(b, 9), trail);
      peak[b.surface] = Math.max(peak[b.surface] ?? 0, b.slip);
    }
    expect(peak.gravel!).toBeGreaterThan(peak.dirt! * 1.5);
  });

  it('does not survive the loose ground at 16+ m/s with the same rider', () => {
    const b = initBike(trail);
    for (let i = 0; i < 60 * 200 && b.status === 'riding'; i++)
      stepBike(b, autopilot(b, 18), trail);
    expect(b.status).not.toBe('finished');
    expect(b.cause).not.toBe('none');
  });
});
