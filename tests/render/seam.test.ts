import { describe, expect, it } from 'vitest';
import { Color, Mesh, NormalBlending, Vector3, type MeshBasicMaterial, type PerspectiveCamera } from 'three';
import { buildSkyView, setSkyTier } from '../../src/adapters/render/skyView';
import { BACKDROP_SPECS, buildBackdrop, type BackdropTier } from '../../src/adapters/render/backdrop';
import { DEFAULT_TUNING } from '../../src/core/config';
import { NEAR_BASE, NEAR_BASE_TINT } from '../../src/adapters/render/textureManifest';

const TIERS: BackdropTier[] = ['low', 'medium', 'high'];
const hex = (c: Color): string => '#' + c.getHexString();

describe('horizon haze (T511 step 1)', () => {
  const sky = buildSkyView();
  const haze = sky.getObjectByName('horizonHaze') as Mesh;

  it('uses NormalBlending, not additive', () => {
    expect((haze.material as MeshBasicMaterial).blending).toBe(NormalBlending);
  });

  it('follows the camera in x, y and z (the sky group rides the camera, the haze keeps a fixed offset)', () => {
    const w = new Vector3();
    const peaks: Vector3[] = [];
    for (const cam of [new Vector3(0, 16, 0), new Vector3(120, -60, -340), new Vector3(-30, 200, 500)]) {
      sky.position.copy(cam);
      sky.updateMatrixWorld(true);
      haze.getWorldPosition(w);
      peaks.push(w.clone().sub(cam));
    }
    // same offset from the camera every time: x and z centred on it, y a constant below it
    for (const p of peaks) {
      expect(p.x).toBeCloseTo(0, 6);
      expect(p.z).toBeCloseTo(0, 6);
      expect(p.y).toBeCloseTo(peaks[0].y, 6);
    }
    expect(peaks[0].y).toBeLessThan(0);
  });
});

/** Fake camera at (x, y, z): enough for the layers' onBeforeRender to place themselves. */
function drawAt(m: Mesh, x: number, y: number, z: number): void {
  const cam = { position: new Vector3(x, y, z) } as unknown as PerspectiveCamera;
  m.onBeforeRender({} as never, {} as never, cam, m.geometry, m.material as never, {} as never);
}

describe('seam colours (T511 steps 2-3)', () => {
  for (const tier of TIERS) {
    it(`${tier}: dome below the horizon, skirt top row equal NEAR_BASE_TINT; ring outer vertex equals skirt bottom row`, () => {
      const want = NEAR_BASE_TINT[tier];
      const sky = buildSkyView(tier);
      const dome = sky.getObjectByName('skyDome') as Mesh;
      const pos = dome.geometry.attributes.position;
      const col = dome.geometry.attributes.color;
      let below = 0;
      const c = new Color();
      for (let i = 0; i < pos.count; i++) {
        if (pos.getY(i) < -1) {
          c.setRGB(col.getX(i), col.getY(i), col.getZ(i));
          expect(hex(c), `dome vertex ${i}`).toBe(want);
          below++;
        }
      }
      expect(below).toBeGreaterThan(0);

      const g = buildBackdrop(tier);
      const ground = g.getObjectByName('backdrop_ground') as Mesh;
      expect(ground, 'ground exists').toBeDefined();
      const mat = ground.material as MeshBasicMaterial;
      expect(mat.type).toBe('MeshBasicMaterial');
      expect(mat.vertexColors).toBe(true);
      expect(mat.fog).toBe(false);
      const gp = ground.geometry.attributes.position;
      const gc = ground.geometry.attributes.color;
      const vc = (i: number): string => hex(new Color().setRGB(gc.getX(i), gc.getY(i), gc.getZ(i)));
      const ringCount = (8 + 1) * 64; // 9 rings of 64 vertices, then the wall: bottom row, top row
      expect(gp.count).toBe(ringCount + 128);
      // check 2b: skirt top row = NEAR_BASE_TINT; ring outer vertices = skirt bottom row
      for (let s = 0; s < 64; s++) {
        expect(gp.getY(ringCount + 64 + s)).toBe(1);
        expect(vc(ringCount + 64 + s), `skirt top ${s}`).toBe(want);
        expect(gp.getY(ringCount + s)).toBe(0);
        const bottom = vc(ringCount + s);
        const outer = ringCount - 64 + s;
        expect(Math.hypot(gp.getX(outer), gp.getZ(outer))).toBeCloseTo(449, 3);
        expect(vc(outer), `ring outer ${s}`).toBe(bottom);
      }
      expect(vc(ringCount)).not.toBe(want); // the bottom is hazed, not the flat tint
    });
  }

  it('setSkyTier repaints the dome for a new tier', () => {
    const sky = buildSkyView('low');
    setSkyTier(sky, 'high');
    const dome = sky.getObjectByName('skyDome') as Mesh;
    const pos = dome.geometry.attributes.position;
    const col = dome.geometry.attributes.color;
    for (let i = 0; i < pos.count; i++) {
      if (pos.getY(i) < -1) {
        expect(hex(new Color().setRGB(col.getX(i), col.getY(i), col.getZ(i)))).toBe(NEAR_BASE_TINT.high);
        return;
      }
    }
    throw new Error('no below-horizon vertex');
  });
});

describe('ground below the camera (T511 re-review C1)', () => {
  it('draws nothing when the camera is below the ring, and returns when it is above', () => {
    const ground = buildBackdrop('medium').getObjectByName('backdrop_ground') as Mesh;
    drawAt(ground, 0, 100, 0);
    const ringY = ground.matrixWorld.elements[13];
    drawAt(ground, 0, ringY - 5, 0);
    // a zero-scale matrix collapses every vertex onto one point: the DoubleSide disc cannot cover the sky
    expect(ground.matrixWorld.elements[0]).toBe(0);
    expect(ground.matrixWorld.elements[10]).toBe(0);
    drawAt(ground, 0, ringY + 300, 0);
    expect(ground.matrixWorld.elements[0]).toBe(1);
    expect(ground.matrixWorld.elements[5]).toBeGreaterThan(1);
  });
});

describe('gap coverage (T511 step 3, review item 2)', () => {
  // Every ray from the camera between the horizon and -30 degrees must end on something drawn: the ground disc (flat at
  // ringY, out to 449 m), the skirt wall (449 m, up to the card's last opaque row), or the card's opaque rows above
  // it. A ray that reaches r = 449 below the opaque rows with no ground is a miss. Camera heights: the follow
  // camera (16, 60) and the held-MAP camera: eye 16 + overviewHeight (the minimum height, read from the tuning) and
  // 16 + overviewMaxExtent (the highest the overview can back off to in reach).
  const MAP_MIN = 16 + DEFAULT_TUNING.camera.overviewHeight;
  const MAP_MAX = 16 + DEFAULT_TUNING.camera.overviewMaxExtent;
  let totalRays = 0;
  let totalMisses = 0;
  for (const tier of TIERS) {
    for (const camY of [16, 60, MAP_MIN, MAP_MAX]) {
      it(`${tier} camera y=${camY}: misses = 0`, () => {
        const g = buildBackdrop(tier);
        const near = BACKDROP_SPECS.near;
        const b = NEAR_BASE[tier];
        const opaqueBottom = camY + near.height * (1 - near.eyeRow - (b.row + 1) / b.rows);
        const ground = g.getObjectByName('backdrop_ground') as Mesh | undefined;
        let ringY = -Infinity;
        let skirtTop = -Infinity;
        if (ground) {
          drawAt(ground, 0, camY, 0);
          const e = ground.matrixWorld.elements;
          ringY = e[13];
          skirtTop = e[13] + e[5];
        }
        let misses = 0;
        let rays = 0;
        for (let k = 1; k <= 300; k++) {
          const elev = (-k * 0.1 * Math.PI) / 180; // 0.1 .. 30 degrees below the horizon
          const y449 = camY + 449 * Math.tan(elev); // height of the ray where it crosses r = 449
          rays++;
          const hitsRing = ground !== undefined && ringY >= y449; // reaches the ring plane before r = 449
          const hitsSkirt = ground !== undefined && y449 > ringY && y449 <= skirtTop;
          const inOpaqueCard = y449 > opaqueBottom;
          if (!(hitsRing || hitsSkirt || inOpaqueCard)) misses++;
        }
        totalRays += rays;
        totalMisses += misses;
        expect(rays).toBe(300);
        expect(misses).toBe(0);
      });
    }
  }
  it('reports the totals', () => {
    // 3 tiers x 4 camera heights x 300 elevations
    expect(totalRays).toBe(3 * 4 * 300);
    expect(totalMisses).toBe(0);
    console.log(`coverage: ${totalRays} rays, ${totalMisses} misses (MAP camera heights ${MAP_MIN} and ${MAP_MAX})`);
  });
});
