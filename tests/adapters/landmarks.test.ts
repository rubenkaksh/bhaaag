import { describe, expect, it } from 'vitest';
import { buildNagarkotHome, buildNagarkotHomeV2 } from '../../src/content/strategy/home';
import { dressNagarkotHome } from '../../src/adapters/render/decor/homeDress';
import { buildHouseDecor } from '../../src/adapters/render/decor/houseV2';
import { LANDMARK_HALF } from '../../src/content/house/houseSpec';

describe('v2 section landmarks (2026-12-12)', () => {
  const s = buildNagarkotHomeV2();
  const d = dressNagarkotHome(s, true);
  const nodes = s.world?.nodes ?? s.nodes;

  it('v2 gets five, one per section, v1 gets none', () => {
    const lm = d.props.filter((p) => p.kind === 'landmark');
    expect(lm.map((p) => p.lm)).toEqual([0, 1, 2, 3, 4]);
    expect(dressNagarkotHome(buildNagarkotHome()).props).toHaveLength(0);
    expect(dressNagarkotHome(s).props).toHaveLength(0);
  });

  it('every landmark stands at least 3 m clear of every node, so none sits on the route', () => {
    for (const p of d.props) {
      const half = LANDMARK_HALF[p.lm ?? 0];
      for (const n of nodes) {
        const dx = Math.max(n.x0 - p.x, 0, p.x - n.x1);
        const dz = Math.max(n.z0 - p.z, 0, p.z - n.z1);
        expect(Math.hypot(dx, dz)).toBeGreaterThanOrEqual(half + 3 - 1e-9);
      }
    }
  });

  it('the kit draws all five without refusing a piece', () => {
    const g = buildHouseDecor(d.houses, d.props, d.seed, { look: 'home', deckClear: true });
    const st = g.userData.stats as { refused: number };
    expect(st.refused).toBe(0);
  });
});
