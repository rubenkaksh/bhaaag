// T650: on a groundKills level a soft touch of the ground (a hazard volume) ends the run ("caught by
// the homeowner"); without the flag the same touch is the old slow-walk hillside. Roof landings stay safe.
import { describe, expect, it } from 'vitest';
import { DEFAULT_TUNING } from '../../src/core/config';
import { DEAD_HOMEOWNER, HERO_AIRBORNE, HERO_GROUNDED, HeroState } from '../../src/core/hero';
import { InputFrame } from '../../src/core/input';
import { AABB } from '../../src/core/math/aabb';
import { Vec3 } from '../../src/core/math/vec3';
import { step } from '../../src/core/sim';
import { World, addSolid } from '../../src/core/world';

const cfg = DEFAULT_TUNING;

function box(x0: number, y0: number, z0: number, x1: number, y1: number, z1: number): AABB {
  return new AABB(new Vec3(x0, y0, z0), new Vec3(x1, y1, z1));
}

// Ground (hazard) top y=0 for z in [-40, 0); a house with its roof at y=9 behind it.
function world(groundKills: number): World {
  const w = new World();
  w.groundKills = groundKills;
  addSolid(w, box(-10, -20, 0, 10, 9, 10));
  w.hazards.push(box(-60, -6, -40, 60, 0, 0));
  w.killPlaneY = -50;
  return w;
}

function air(x: number, y: number, z: number): HeroState {
  const s = new HeroState();
  s.px = x;
  s.py = y;
  s.pz = z;
  s.mode = HERO_AIRBORNE;
  return s;
}

function run(s: HeroState, w: World, n: number): void {
  const f = new InputFrame();
  for (let i = 0; i < n && s.dead === 0; i++) step(s, f, w, cfg);
}

describe('groundKills (T650)', () => {
  it('a soft ground touch kills with the flag', () => {
    const s = air(0, 3, -10); // ~7.7 m/s, under killImpact
    run(s, world(1), 120);
    expect(s.dead).toBe(1);
    expect(s.deadCause).toBe(DEAD_HOMEOWNER);
  });

  it('the same touch walks without the flag (v1 unchanged)', () => {
    const s = air(0, 3, -10);
    run(s, world(0), 120);
    expect(s.dead).toBe(0);
    expect(s.mode).toBe(HERO_GROUNDED);
  });

  it('a roof landing is safe with the flag', () => {
    const s = air(0, 10, 5);
    run(s, world(1), 120);
    expect(s.dead).toBe(0);
    expect(s.grounded).toBe(1);
  });
});
