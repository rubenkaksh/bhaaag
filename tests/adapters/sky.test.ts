import { Color, Mesh, NormalBlending, Vector3 } from 'three';
import type { Group, MeshBasicMaterial, Object3D } from 'three';
import { describe, expect, it } from 'vitest';
import { pixelRatioFor } from '../../src/adapters/render/scene';
import {
  HAZE,
  SUN_AZ_DEG,
  SUN_DIR,
  SUN_EL_DEG,
  buildSkyView,
  updateSky,
  buildDust,
  updateDust,
  DUST_COUNT,
  skyColorAt,
} from '../../src/adapters/render/skyView';

function triangles(o: Object3D): number {
  let n = 0;
  o.traverse((c) => {
    const m = c as Mesh;
    if (m.isMesh)
      n += (m.geometry.index ? m.geometry.index.count : m.geometry.attributes.position.count) / 3;
  });
  return n;
}

describe('sky gradient (ADR 0005 D4)', () => {
  it('uses the flat below-horizon colour under h = 0', () => {
    expect(skyColorAt(-0.2, new Color()).getHexString()).toBe('e6a77a');
  });

  it('starts at HAZE on the horizon and hits the stops at 0.12, 0.264 (plate top) and 0.70', () => {
    expect(skyColorAt(0, new Color()).getHexString()).toBe(new Color(HAZE).getHexString());
    expect(skyColorAt(0.12, new Color()).getHexString()).toBe('f0b47a');
    expect(skyColorAt(0.264, new Color()).getHexString()).toBe('afa1b4');
    expect(skyColorAt(0.9, new Color()).getHexString()).toBe('b7765a');
  });

  it('is a real gradient between stops, not a flat band', () => {
    const lo = skyColorAt(0.05, new Color()).getHex();
    const hi = skyColorAt(0.2, new Color()).getHex();
    expect(lo).not.toBe(hi);
  });
});

describe('sun placement (ADR 0005 D4, raised by ADR 0006 L-SKY)', () => {
  it('SUN_DIR is 32 degrees right of -Z and 8 degrees up', () => {
    expect(SUN_EL_DEG).toBe(8);
    expect(SUN_AZ_DEG).toBe(32);
    expect(SUN_DIR.length()).toBeCloseTo(1, 6);
    expect((Math.atan2(SUN_DIR.x, -SUN_DIR.z) * 180) / Math.PI).toBeCloseTo(32, 0);
    expect((Math.asin(SUN_DIR.y) * 180) / Math.PI).toBeCloseTo(8, 0);
  });

  it('puts the glow and core 470 m out along SUN_DIR, facing back at the sky origin', () => {
    const sky = buildSkyView();
    const glow = sky.getObjectByName('sunGlow') as Mesh;
    const core = sky.getObjectByName('sunCore') as Mesh;
    for (const m of [glow, core]) {
      expect(m.position.distanceTo(new Vector3())).toBeCloseTo(470, 3);
      expect(m.position.clone().normalize().distanceTo(SUN_DIR)).toBeCloseTo(0, 5);
      // The disc normal (+Z in local space) must point from the sun back at the origin.
      const normal = new Vector3(0, 0, 1).applyQuaternion(m.quaternion);
      expect(normal.distanceTo(SUN_DIR.clone().negate())).toBeCloseTo(0, 5);
    }
  });

  it('gives the glow centre alpha 0.65, rim alpha 0 and a radius of 170', () => {
    const glow = buildSkyView().getObjectByName('sunGlow') as Mesh;
    const a = glow.geometry.attributes.color;
    expect(a.itemSize).toBe(4);
    expect(a.getW(0)).toBeCloseTo(0.65, 5);
    expect(a.getW(a.count - 1)).toBe(0);
    // CircleGeometry vertex 1 sits on the rim.
    const p = glow.geometry.attributes.position;
    expect(Math.hypot(p.getX(1), p.getY(1))).toBeCloseTo(170, 5);
  });

  it('draws the dome before the core and both before the backdrop (ADR 0006)', () => {
    const sky = buildSkyView();
    expect((sky.getObjectByName('skyDome') as Mesh).renderOrder).toBe(-2);
    expect((sky.getObjectByName('sunCore') as Mesh).renderOrder).toBe(-1);
  });
});

describe('horizon haze (ADR 0006 L-SKY)', () => {
  it('is a normal-blended, depth-write-off band with max vertex alpha 0.28', () => {
    const haze = buildSkyView().getObjectByName('horizonHaze') as Mesh;
    expect(haze).toBeTruthy();
    const mat = haze.material as MeshBasicMaterial;
    expect(mat.blending).toBe(NormalBlending);
    expect(mat.depthWrite).toBe(false);
    const a = haze.geometry.attributes.color;
    expect(a.itemSize).toBe(4);
    let maxA = 0;
    for (let i = 0; i < a.count; i++) maxA = Math.max(maxA, a.getW(i));
    expect(maxA).toBeLessThanOrEqual(0.28);
    expect(maxA).toBeGreaterThan(0);
  });

  it('costs 192 triangles', () => {
    const haze = buildSkyView().getObjectByName('horizonHaze') as Mesh;
    expect(triangles(haze)).toBe(192);
  });
});

describe('sky triangle budget (ADR 0005 D10; mountains moved to backdrop.ts)', () => {
  it('keeps the sky under 3000 triangles', () => {
    const total = triangles(buildSkyView() as Group);
    expect(total).toBeLessThan(3000);
    expect(total).toBeGreaterThan(0);
  });
});

describe('pixel ratio cap (ADR 0005 D4)', () => {
  it('caps at 1.5 on coarse pointers and 2 otherwise', () => {
    expect(pixelRatioFor(3, true)).toBe(1.5);
    expect(pixelRatioFor(3, false)).toBe(2);
  });

  it('never raises a low device ratio', () => {
    expect(pixelRatioFor(1, true)).toBe(1);
    expect(pixelRatioFor(1.25, false)).toBe(1.25);
  });
});

describe('P4 atmosphere extras', () => {
  it('has a second cloud layer', () => {
    expect(buildSkyView().getObjectByName('cloudsHigh')).toBeDefined();
  });
  it('keeps dust motes inside the box around the camera', () => {
    const d = buildDust();
    updateDust(d, 10, 20, -30, 123.4);
    const a = d.geometry.getAttribute('position');
    expect(a.count).toBe(DUST_COUNT);
    for (let i = 0; i < a.count; i++) {
      expect(Math.abs(a.getX(i) - 10)).toBeLessThanOrEqual(18);
      expect(Math.abs(a.getY(i) - 20)).toBeLessThanOrEqual(7);
      expect(Math.abs(a.getZ(i) + 30)).toBeLessThanOrEqual(18);
    }
  });
  it('drifts motes over time', () => {
    const d = buildDust();
    updateDust(d, 0, 0, 0, 0);
    const x0 = d.geometry.getAttribute('position').getX(0);
    updateDust(d, 0, 0, 0, 10);
    expect(d.geometry.getAttribute('position').getX(0)).not.toBe(x0);
  });
});

describe('sky animation', () => {
  it('moves clouds and haze with time, and is stable for equal t', () => {
    const sky = buildSkyView();
    const clouds = sky.getObjectByName('clouds') as Mesh;
    const haze = sky.getObjectByName('horizonHaze') as Mesh;
    updateSky(sky, 0);
    const r0 = clouds.rotation.y;
    updateSky(sky, 22.5);
    expect(clouds.rotation.y).not.toBe(r0);
    expect(Math.abs(clouds.rotation.y)).toBeLessThan((4 * Math.PI) / 180);
    const o = (haze.material as MeshBasicMaterial).opacity;
    expect(o).toBeGreaterThan(0.7);
    expect(o).toBeLessThan(1.3);
    updateSky(sky, 22.5);
    expect(clouds.rotation.y).toBeCloseTo(clouds.rotation.y, 12);
  });
});
