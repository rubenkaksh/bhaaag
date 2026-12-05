import { describe, expect, it } from 'vitest';
import { tiltAngle, tiltSteer } from '../../src/ride/gyro';

const G = 9.81;
/** Gravity in device axes for a phone rolled by `roll` rad, held in screen orientation `angle`. */
function gravity(roll: number, angleDeg: number, sign = 1): [number, number] {
  const sx = G * Math.sin(roll);
  const sy = -G * Math.cos(roll);
  const a = (angleDeg * Math.PI) / 180;
  // inverse of tiltAngle's rotation
  return [
    sign * (sx * Math.cos(a) - sy * Math.sin(a)),
    sign * (sx * Math.sin(a) + sy * Math.cos(a)),
  ];
}
const deg = (d: number) => (d * Math.PI) / 180;

describe('tilt steering', () => {
  it.each([0, 90, 270])('a 25 degree right tilt is full right lock at screen angle %i', (a) => {
    const neutral = tiltAngle(...gravity(0, a), a);
    expect(tiltSteer(tiltAngle(...gravity(deg(25), a), a), neutral)).toBeCloseTo(1);
    expect(tiltSteer(tiltAngle(...gravity(deg(-25), a), a), neutral)).toBeCloseTo(-1);
  });

  it('2 degrees is inside the dead zone', () => {
    expect(tiltSteer(tiltAngle(...gravity(deg(2), 0), 0), tiltAngle(...gravity(0, 0), 0))).toBe(0);
  });

  it('both axes negated (the other platform convention) steers the same after calibration', () => {
    const n = tiltAngle(...gravity(0, 0, -1), 0);
    expect(tiltSteer(tiltAngle(...gravity(deg(12), 0, -1), 0), n)).toBeCloseTo(
      tiltSteer(tiltAngle(...gravity(deg(12), 0), 0), tiltAngle(...gravity(0, 0), 0)),
    );
  });

  it('a flat phone gives no angle; flip mirrors', () => {
    expect(Number.isNaN(tiltAngle(0.5, 0.4, 0))).toBe(true);
    expect(tiltSteer(0.3, 0, true)).toBeLessThan(0);
  });
});
