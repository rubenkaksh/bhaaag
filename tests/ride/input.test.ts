import { describe, expect, it } from 'vitest';
import { followOrigin, pointerRole, stickToInput } from '../../src/ride/input';

describe('stick mapping', () => {
  it('has a steer dead zone and an expo curve', () => {
    expect(stickToInput(5, 0).steer).toBe(0);
    expect(stickToInput(64, 0).steer).toBeCloseTo(1);
    expect(stickToInput(-64, 0).steer).toBeCloseTo(-1);
    const half = stickToInput(32, 0).steer;
    expect(half).toBeGreaterThan(0);
    expect(half).toBeLessThan(0.5);
  });

  it('up is gas, down is brake, each with a dead zone', () => {
    expect(stickToInput(0, -10).throttle).toBe(0);
    expect(stickToInput(0, -64).throttle).toBeCloseTo(1);
    expect(stickToInput(0, -64).brake).toBe(0);
    expect(stickToInput(0, 64).brake).toBeCloseTo(1);
    expect(stickToInput(0, 64).throttle).toBe(0);
  });

  it('released stick is all zeros', () => {
    expect(stickToInput(0, 0)).toEqual({ steer: 0, throttle: 0, brake: 0 });
  });

  it('origin follows the thumb past 1.6 reaches', () => {
    expect(followOrigin(0, 0, 90, 0)).toEqual([0, 0]);
    const [ox] = followOrigin(0, 0, 150, 0);
    expect(150 - ox).toBeCloseTo(102.4);
  });
});

describe('pointer roles', () => {
  it('splits portrait at 45% and landscape at 40%', () => {
    expect(pointerRole(170, 600, 390, 844)).toBe('stick');
    expect(pointerRole(180, 600, 390, 844)).toBe('stand');
    expect(pointerRole(330, 300, 844, 390)).toBe('stick');
    expect(pointerRole(345, 300, 844, 390)).toBe('stand');
  });

  it('the HUD band takes no role', () => {
    expect(pointerRole(300, 100, 390, 844)).toBe('none');
  });
});
