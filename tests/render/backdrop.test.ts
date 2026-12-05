import { readFileSync, statSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { MirroredRepeatWrapping, RepeatWrapping, Texture, type Mesh, type MeshBasicMaterial } from 'three';
import {
  BACKDROP_LAYERS,
  backdropDraws,
  buildBackdrop,
  type BackdropSpec,
  type BackdropTier,
} from '../../src/adapters/render/backdrop';

const TIERS: BackdropTier[] = ['low', 'medium', 'high'];
const MAX_SEAM_DELTA_E = 3;

function layers(tier: BackdropTier): { name: string; map: Texture }[] {
  const maps: Partial<Record<BackdropSpec['name'], Texture>> = {};
  for (const n of BACKDROP_LAYERS[tier]) maps[n] = new Texture();
  const cards = new Set(['backdrop_plate', 'backdrop_far', 'backdrop_near']);
  return buildBackdrop(tier, maps).children.filter((c) => cards.has(c.name)).map((c) => ({
    name: c.name,
    map: ((c as Mesh).material as MeshBasicMaterial).map as Texture,
  }));
}

describe('backdrop wrapping', () => {
  for (const tier of TIERS) {
    it(`${tier}: no layer uses MirroredRepeatWrapping`, () => {
      const ls = layers(tier);
      expect(ls.length).toBe(BACKDROP_LAYERS[tier].length); // exactly the cards: plate+near on Low, plate+far+near otherwise
      const mirrored = ls.filter((l) => l.map.wrapS === MirroredRepeatWrapping);
      expect(mirrored.map((l) => l.name)).toEqual([]);
      for (const l of ls) expect(l.map.wrapS, l.name).toBe(RepeatWrapping);
    });
  }

  it('the two ridge cards use different offsets so their copies never line up', () => {
    const byName = new Map(layers('medium').map((l) => [l.name, l.map]));
    const far = byName.get('backdrop_far');
    const near = byName.get('backdrop_near');
    expect(far).toBeDefined();
    expect(near).toBeDefined();
    expect(far!.offset.x).not.toBe(near!.offset.x);
    expect(far!.repeat.x).toBe(3);
    expect(near!.repeat.x).toBe(3);
  });
});

describe('backdrop children', () => {
  for (const tier of TIERS) {
    it(`${tier}: cards + ground + river, and backdropDraws agrees`, () => {
      const names = buildBackdrop(tier).children.map((c) => c.name);
      expect(names.length).toBe(BACKDROP_LAYERS[tier].length + 2);
      expect(names.slice(-2)).toEqual(['backdrop_ground', 'backdrop_river']);
      expect(names.length).toBe(backdropDraws(tier));
    });
  }
});

describe('tileable ridge cards', () => {
  // tools/tile_cards.py measures the seam (mean delta E between the first and last 2 px columns of the decoded
  // image) and records it with the byte size it measured. Run it with --check to re-measure the files on disk.
  const report = JSON.parse(readFileSync('tools/tile_cards.seams.json', 'utf8')) as Record<
    string,
    { seamDeltaE: number; bytes: number }
  >;
  const cards = ['far_medium', 'far_high', 'near_low', 'near_medium', 'near_high'];

  for (const c of cards) {
    it(`${c}: seam delta E is within ${MAX_SEAM_DELTA_E}, measured on the shipped file`, () => {
      expect(report[c], c).toBeDefined();
      expect(report[c].seamDeltaE).toBeLessThanOrEqual(MAX_SEAM_DELTA_E);
      // a stale report (card re-encoded without rerunning the script) fails here
      expect(statSync(`public/assets/textures/backdrop/${c}.webp`).size).toBe(report[c].bytes);
    });
  }
});
