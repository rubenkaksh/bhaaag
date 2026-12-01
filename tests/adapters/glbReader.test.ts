import { readFileSync } from 'node:fs';
import type { Group, SkinnedMesh } from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { describe, expect, it } from 'vitest';
import { parseGlb } from '../../src/adapters/render/glbReader';
import { HERO_MODEL_HEIGHT, HeroModel } from '../../src/adapters/render/heroModel';

const file = readFileSync('public/models/hero.glb');
const buf = (): ArrayBuffer =>
  file.buffer.slice(file.byteOffset, file.byteOffset + file.byteLength) as ArrayBuffer;

const skinOf = (m: HeroModel): SkinnedMesh =>
  m.root.getObjectByName('heroModelSkin') as SkinnedMesh;

const viaGltfLoader = (): Promise<Group> =>
  new Promise((ok, err) => new GLTFLoader().parse(buf(), '', (g) => ok(g.scene), err));

describe('glbReader (hero.glb)', () => {
  it('reads the skinned Kiran mesh and its 24-joint skin', () => {
    const scene = parseGlb(buf());
    let mesh: SkinnedMesh | null = null;
    scene.traverse((o) => {
      if ((o as SkinnedMesh).isSkinnedMesh === true) mesh = o as SkinnedMesh;
    });
    expect(mesh).not.toBeNull();
    const m = mesh as unknown as SkinnedMesh;
    expect(m.name).toBe('Kiran');
    expect(m.geometry.getAttribute('position').count).toBe(1429);
    expect(m.geometry.index?.count).toBe(6294);
    expect(m.skeleton.bones).toHaveLength(24);
    expect(m.skeleton.bones.every((b) => b.isBone)).toBe(true);
  });

  it('builds the same HeroModel as three GLTFLoader', async () => {
    const a = skinOf(new HeroModel(parseGlb(buf()))).geometry;
    const b = skinOf(new HeroModel(await viaGltfLoader())).geometry;
    for (const name of ['position', 'skinIndex', 'skinWeight', 'color']) {
      const x = a.getAttribute(name).array;
      const y = b.getAttribute(name).array;
      expect(x.length).toBe(y.length);
      let d = 0;
      for (let i = 0; i < x.length; i++) d = Math.max(d, Math.abs(x[i] - y[i]));
      expect(d, name).toBeLessThan(1e-5);
    }
    a.computeBoundingBox();
    const h = a.boundingBox!.max.y - a.boundingBox!.min.y;
    expect(h).toBeCloseTo(HERO_MODEL_HEIGHT, 3);
  });

  it('rejects a file that is not a GLB', () => {
    expect(() => parseGlb(new ArrayBuffer(32))).toThrow(/glb/);
  });
});
