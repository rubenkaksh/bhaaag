// Nagarkot Home v2 (owner 2026-12-12): ~30 houses, parkour first, ground lethal, ziplines <= 1 in 5 route moves.
import { describe, expect, it } from 'vitest';
import { loadWorldFromObject } from '../../src/content/load';
import { MAX_SEED_TRIES } from '../../src/content/strategy/gen';
import {
  buildNagarkotHome,
  buildNagarkotHomeV2,
  nagarkotHomeV2Tries,
} from '../../src/content/strategy/home';

describe('nagarkot-home-v2', () => {
  const s = buildNagarkotHomeV2();
  it('builds within MAX_SEED_TRIES with the v2 rules', () => {
    expect(nagarkotHomeV2Tries()).toBeLessThanOrEqual(MAX_SEED_TRIES);
    expect(s.summary.houses).toBe(30);
    expect(s.summary.routeLineShare ?? 1).toBeLessThanOrEqual(0.2);
    expect(s.summary.routeS ?? 999).toBeLessThanOrEqual(50);
    expect(s.summary.routeDisjoint ?? 0).toBeGreaterThanOrEqual(2);
    expect(s.stats.goalReached).toBe(true);
    expect(nagarkotHomeV2Tries()).toBe(1);
  });
  it('is a ground-kills parkour level; v1 is unchanged', () => {
    const w = loadWorldFromObject(s.level);
    expect(w.groundKills).toBe(1);
    expect(w.parkour).toBe(1);
    const v1 = loadWorldFromObject(buildNagarkotHome().level);
    expect(v1.groundKills).toBe(0);
    expect(buildNagarkotHome().summary.houses).toBe(59);
  });
});
