import { afterEach, describe, expect, it } from 'vitest';
import { groundBases, setTerrainProfile } from '../../src/adapters/render/terrain';
import type { HouseSpec } from '../../src/content/house/houseSpec';

const house = (groundY: number, below?: number): HouseSpec =>
  ({ id: 0, cx: 0, cz: -10, groundY, storeys: 1, below }) as HouseSpec;

describe('groundBases (T515)', () => {
  afterEach(() => setTerrainProfile(null));

  it('reaches the base under the lowest ground below a floating house', () => {
    setTerrainProfile([
      [0, -20],
      [-100, -20],
    ]);
    const [h] = groundBases([house(-10)]);
    expect(h.groundY - (h.below ?? 0)).toBeLessThan(-20);
  });

  it('keeps the own depth of a house that already meets the ground', () => {
    setTerrainProfile([
      [0, -20],
      [-100, -20],
    ]);
    expect(groundBases([house(-25)])[0].below).toBe(1);
    expect(groundBases([house(-25, 3)])[0].below).toBe(3);
  });
});
