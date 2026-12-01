// GLB hero (owner decision 2026-11-28, PRODUCT.md amendment): public/models/hero.glb ("Kiran": the
// vidanta3d hero_newari rig with a new low-poly vertex-coloured mesh, built by tools/kiran_hero.py),
// driven by the primitive HeroRig, which stays the invisible pose driver, so heroPose.ts is unchanged.
// Hands: the original mesh skins its hands to the thighs (found by HAND_GAP); Kiran skins the fist
// gloves to the wrist bones. Both are treated as the hand (rigid on the forearm).
//
// The source armature cannot be driven as is: its bones are a T-pose while the mesh is an A-pose
// (bind == rest, so the arm bones run 20 cm above the sleeves), the floating hands are skinned to
// the thigh bones, and the armature node is scaled x100. So the mesh is re-skinned once at load:
// - vertices are baked to their rendered rest positions (SkinnedMesh.getVertexPosition) and
//   normalised by the MEASURED height to HERO_MODEL_HEIGHT, feet at y 0, pelvis over the origin,
//   facing +z (flipped if the source feet point -z). This is the x100 fix: no magic 0.01.
// - a 14-joint proxy skeleton mirrors the HeroRig joints (pelvis, 3-way spine, neck, head,
//   shoulder/elbow, hip/knee), pivots at the source joints, bind rotations all identity (axis-
//   aligned with the body frame like the HeroRig Groups);
// - body weights map source bone -> proxy joint; arm vertices are re-weighted along the
//   shoulder->hand line (chest / upper arm / forearm, blended); the hands go rigid on the forearm.
// Each frame the driver joint rotations are copied (spine split in thirds, head in halves), the
// arms get a rest offset (A-pose sleeve -> hanging) plus a two-bone aim at the driver hand target
// (absolute on the rope, proportional otherwise), and the pelvis follows the driver hips offset.
// Loaded lazily by HeroView on Medium and High only; this module and glbReader.ts are their own chunk
// (three's GLTFLoader is not used: it grew the initial chunk by 6.1 KB gz, see glbReader.ts).
import {
  Bone,
  BufferGeometry,
  Float32BufferAttribute,
  Group,
  Matrix4,
  MeshStandardMaterial,
  Quaternion,
  Skeleton,
  SkinnedMesh,
  Uint16BufferAttribute,
  Vector3,
} from 'three';
import type { BufferAttribute, Material, Object3D } from 'three';
import { loadGlb } from './glbReader';
import { HERO_FOREARM, HERO_HIP_H, HERO_UPPER_ARM } from './heroPose';
import type { HeroRig } from './heroRig';
import { armCoord, armWeights, liftToReach, restAlign, solveElbow, swingTo, toLocal } from './heroRetarget';

export const HERO_MODEL_URL = `${import.meta.env.BASE_URL}models/hero.glb`;
export const HERO_MODEL_HEIGHT = 1.9; // m, same as the primitive hero (HERO constants in heroPose.ts)

const ELBOW_T = 0.4; // elbow pivot along the shoulder->hand line (sleeve middle)
const HAND_GAP = 0.2; // m (normalised) from the hip x: thigh-weighted vertices farther out are the hands
const SHOULDER_R = 0.1; // m: shoulder-weighted vertices this close to the arm line belong to the arm
const MAX_LIFT = 0.3; // m: cap on the rope-grip lift
const REACH_SLACK = 0.985; // keep a hint of elbow bend at full reach
const GRIP_RATE = 10; // 1/s: blend toward absolute hand targets on the rope
const DRIVER_ARM = HERO_UPPER_ARM + HERO_FOREARM;

// Proxy joints (parents first).
const P_PELVIS = 0;
const P_ABD = 1;
const P_TORSO = 2;
const P_CHEST = 3;
const P_NECK = 4;
const P_HEAD = 5;
const P_SH = [6, 8]; // [left, right]
const P_EL = [7, 9];
const P_HIP = [10, 12];
const P_KNEE = [11, 13];
const PROXY_PARENT = [-1, 0, 1, 2, 3, 4, 3, 6, 3, 8, 0, 10, 0, 12];
const PROXY_SOURCE = [
  'body',
  'abdomen',
  'torso',
  'chest',
  'neck',
  'head',
  'upperarml',
  '',
  'upperarmr',
  '',
  'upperlegl',
  'lowerlegl',
  'upperlegr',
  'lowerlegr',
];

// Source bone classes (by normalised name prefix; norm() strips the '.' in 'UpperArm.L').
const C_BODY = 0;
const C_SHOULDER = 1;
const C_UPPER_ARM = 2;
const C_FORE_ARM = 3;
const C_THIGH = 4;
const C_SHIN = 5;
const C_HAND = 6; // wrist and finger bones: the hand, rigid on the forearm
const LIMB_PREFIX: [string, number][] = [
  ['shoulder', C_SHOULDER],
  ['upperarm', C_UPPER_ARM],
  ['lowerarm', C_FORE_ARM],
  ['wrist', C_HAND],
  ['index', C_HAND],
  ['middle', C_HAND],
  ['ring', C_HAND],
  ['pinky', C_HAND],
  ['thumb', C_HAND],
  ['upperleg', C_THIGH],
  ['lowerleg', C_SHIN],
  ['foot', C_SHIN],
  ['pt', C_SHIN],
];
const BODY_PROXY: [string, number][] = [
  ['abdomen', P_ABD],
  ['torso', P_TORSO],
  ['chest', P_CHEST],
  ['neck', P_NECK],
  ['head', P_HEAD],
];

function norm(name: string): string {
  return name.replace(/[^a-z0-9]/gi, '').toLowerCase();
}

type SourceBone = { cls: number; side: number; proxy: number };

function classify(name: string): SourceBone {
  const n = norm(name);
  for (const [pre, cls] of LIMB_PREFIX) {
    if (!n.startsWith(pre)) continue;
    const side = n.endsWith('l') ? 0 : n.endsWith('r') ? 1 : -1;
    if (side < 0) break;
    const proxy =
      cls === C_SHOULDER
        ? P_CHEST
        : cls === C_UPPER_ARM
          ? P_SH[side]
          : cls === C_FORE_ARM || cls === C_HAND
            ? P_EL[side]
            : cls === C_THIGH
              ? P_HIP[side]
              : P_KNEE[side];
    return { cls, side, proxy };
  }
  for (const [pre, p] of BODY_PROXY) if (n.startsWith(pre)) return { cls: C_BODY, side: -1, proxy: p };
  return { cls: C_BODY, side: -1, proxy: P_PELVIS }; // root, body, hips, anything unknown
}

const _v = new Vector3();
const _w = new Vector3();
const _q = new Quaternion();
const _q2 = new Quaternion();
const _third = new Quaternion();
const _half = new Quaternion();
const _dSpine = new Quaternion();
const _spineP = new Vector3();
const _chestP = new Vector3();
const _hint = new Vector3();
const _back = new Vector3(0, 0, -1);
const _down = new Vector3(0, -1, 0);
const _ac = { t: 0, r: 0 };
const _aw = [0, 0, 0];
const _m = new Matrix4();

export class HeroModel {
  /** Parented to rig.body (inherits swing and squash); HeroView toggles its visibility. */
  readonly root: Group;
  private readonly bones: Bone[] = [];
  private readonly pelvisRest = new Vector3();
  private readonly upperLen = [0, 0];
  private readonly foreLen = [0, 0];
  private readonly elbowRel = [new Vector3(), new Vector3()]; // shoulder -> elbow at bind (body frame)
  private readonly handRel = [new Vector3(), new Vector3()]; // elbow -> hand centre at bind
  private readonly alignUpper = [new Quaternion(), new Quaternion()];
  private readonly alignFore = [new Quaternion(), new Quaternion()];
  // per-frame scratch, per side
  private readonly sh = [new Vector3(), new Vector3()];
  private readonly shD = [new Vector3(), new Vector3()];
  private readonly handD = [new Vector3(), new Vector3()];
  private readonly qSh = [new Quaternion(), new Quaternion()];
  private readonly qEl = [new Quaternion(), new Quaternion()];
  private readonly target = new Vector3();
  private readonly elbow = new Vector3();
  private grip = 0;

  constructor(source: Object3D) {
    source.updateMatrixWorld(true);
    const found: SkinnedMesh[] = [];
    source.traverse((o) => {
      if ((o as SkinnedMesh).isSkinnedMesh === true) found.push(o as SkinnedMesh);
    });
    if (found.length === 0) throw new Error('hero.glb: no skinned mesh');
    const mesh = found[0];
    const sg = mesh.geometry;
    const count = sg.getAttribute('position').count;
    const srcBones = mesh.skeleton.bones;
    const byName = new Map<string, Bone>();
    for (const b of srcBones) byName.set(norm(b.name), b);
    const need = (n: string): Bone => {
      const b = byName.get(n);
      if (b === undefined) throw new Error(`hero.glb: bone ${n} missing`);
      return b;
    };

    // 1. Rendered rest positions (bone transforms and the x100 armature applied) and the bounds.
    const rest = new Float32Array(count * 3);
    let minY = Infinity;
    let maxY = -Infinity;
    for (let i = 0; i < count; i++) {
      mesh.getVertexPosition(i, _v).applyMatrix4(mesh.matrixWorld);
      rest[i * 3] = _v.x;
      rest[i * 3 + 1] = _v.y;
      rest[i * 3 + 2] = _v.z;
      if (_v.y < minY) minY = _v.y;
      if (_v.y > maxY) maxY = _v.y;
    }
    const h = maxY - minY;
    if (!(h > 1e-6)) throw new Error('hero.glb: zero height');
    const s = HERO_MODEL_HEIGHT / h;
    const pelvisSrc = need('body').getWorldPosition(new Vector3());
    // Facing: the source foot bones point at the toes (local +y); the hero faces +z.
    const foot = byName.get('footl');
    const flip =
      foot !== undefined && _v.set(0, 1, 0).applyQuaternion(foot.getWorldQuaternion(_q)).z < 0 ? -1 : 1;
    const toBody = (p: Vector3): Vector3 =>
      p.set((p.x - pelvisSrc.x) * s * flip, (p.y - minY) * s, (p.z - pelvisSrc.z) * s * flip);
    const pos = new Float32Array(count * 3);
    for (let i = 0; i < count; i++) {
      toBody(_v.fromArray(rest, i * 3)).toArray(pos, i * 3);
    }
    const bonePos = (n: string): Vector3 => toBody(need(n).getWorldPosition(new Vector3()));

    // 2. Proxy pivots: source joints, elbows on the sleeve, hands from the (thigh-weighted) hand cluster.
    const srcClass = srcBones.map((b) => classify(b.name));
    const si = sg.getAttribute('skinIndex') as BufferAttribute;
    const sw = sg.getAttribute('skinWeight') as BufferAttribute;
    const dominant = (i: number): number => {
      let bw = -1;
      let bj = 0;
      for (let c = 0; c < 4; c++) {
        const w = sw.getComponent(i, c);
        if (w > bw) {
          bw = w;
          bj = si.getComponent(i, c);
        }
      }
      return bj;
    };
    const hip = [bonePos('upperlegl'), bonePos('upperlegr')];
    const isHand = (i: number, c: SourceBone): boolean =>
      c.cls === C_HAND || (c.cls === C_THIGH && Math.abs(pos[i * 3] - hip[c.side].x) > HAND_GAP);
    const hand = [new Vector3(), new Vector3()];
    const handN = [0, 0];
    for (let i = 0; i < count; i++) {
      const c = srcClass[dominant(i)];
      if (!isHand(i, c)) continue;
      hand[c.side].add(_v.fromArray(pos, i * 3));
      handN[c.side]++;
    }
    const pivots: Vector3[] = PROXY_SOURCE.map((n) => (n === '' ? new Vector3() : bonePos(n)));
    for (let k = 0; k < 2; k++) {
      const shP = pivots[P_SH[k]];
      if (handN[k] > 0) hand[k].divideScalar(handN[k]);
      else hand[k].copy(bonePos(k === 0 ? 'wristl' : 'wristr'));
      pivots[P_EL[k]].lerpVectors(shP, hand[k], ELBOW_T);
      this.elbowRel[k].subVectors(pivots[P_EL[k]], shP);
      this.handRel[k].subVectors(hand[k], pivots[P_EL[k]]);
      this.upperLen[k] = this.elbowRel[k].length();
      this.foreLen[k] = this.handRel[k].length();
      restAlign(this.elbowRel[k], _down, this.alignUpper[k]);
      restAlign(this.handRel[k], _down, this.alignFore[k]);
    }
    this.pelvisRest.copy(pivots[P_PELVIS]);

    // 3. Skin weights on the proxy joints.
    const skinI = new Uint16Array(count * 4);
    const skinW = new Float32Array(count * 4);
    const acc = new Float32Array(PROXY_PARENT.length);
    for (let i = 0; i < count; i++) {
      acc.fill(0);
      const c = srcClass[dominant(i)];
      _v.fromArray(pos, i * 3);
      let arm = -1;
      if (isHand(i, c)) acc[P_EL[c.side]] = 1;
      else if (c.cls === C_UPPER_ARM || c.cls === C_FORE_ARM) arm = c.side;
      else if (c.cls === C_SHOULDER) {
        armCoord(_v, pivots[P_SH[c.side]], hand[c.side], _ac);
        if (_ac.r < SHOULDER_R && _ac.t > 0.08) arm = c.side;
      }
      if (arm >= 0) {
        armCoord(_v, pivots[P_SH[arm]], hand[arm], _ac);
        armWeights(_ac.t, ELBOW_T, _aw);
        acc[P_CHEST] += _aw[0];
        acc[P_SH[arm]] += _aw[1];
        acc[P_EL[arm]] += _aw[2];
      } else if (acc[P_EL[0]] === 0 && acc[P_EL[1]] === 0) {
        for (let k = 0; k < 4; k++) {
          const w = sw.getComponent(i, k);
          if (w <= 0) continue;
          const sc = srcClass[si.getComponent(i, k)];
          // a stray arm influence on a body vertex stays with the chest
          acc[sc.cls === C_UPPER_ARM || sc.cls === C_FORE_ARM || sc.cls === C_HAND ? P_CHEST : sc.proxy] += w;
        }
      }
      let total = 0;
      for (let k = 0; k < 4; k++) {
        let best = -1;
        for (let j = 0; j < acc.length; j++) if (acc[j] > 0 && (best < 0 || acc[j] > acc[best])) best = j;
        if (best < 0) break;
        skinI[i * 4 + k] = best;
        skinW[i * 4 + k] = acc[best];
        total += acc[best];
        acc[best] = 0;
      }
      if (total <= 0) {
        skinI[i * 4] = P_PELVIS;
        skinW[i * 4] = 1;
        total = 1;
      }
      for (let k = 0; k < 4; k++) skinW[i * 4 + k] /= total;
    }

    // 4. Geometry, proxy skeleton (bound standalone, so the inverses are body-frame rest), mesh.
    const geo = new BufferGeometry();
    geo.setAttribute('position', new Float32BufferAttribute(pos, 3));
    const col = sg.getAttribute('color');
    if (col !== undefined) geo.setAttribute('color', col.clone());
    if (sg.index !== null) geo.setIndex(sg.index.clone());
    geo.setAttribute('skinIndex', new Uint16BufferAttribute(skinI, 4));
    geo.setAttribute('skinWeight', new Float32BufferAttribute(skinW, 4));
    // Flipping two axes is a half turn (winding kept); normals are rebuilt from the baked positions.
    geo.computeVertexNormals();
    geo.computeBoundingSphere();

    this.root = new Group();
    this.root.name = 'heroModel';
    this.root.visible = false;
    for (let j = 0; j < PROXY_PARENT.length; j++) {
      const b = new Bone();
      b.name = `heroProxy${j}`;
      const p = PROXY_PARENT[j];
      if (p < 0) {
        b.position.copy(pivots[j]);
        this.root.add(b);
      } else {
        b.position.subVectors(pivots[j], pivots[p]);
        this.bones[p].add(b);
      }
      this.bones.push(b);
    }
    this.root.updateMatrixWorld(true);
    const skeleton = new Skeleton(this.bones);
    const srcMat = (Array.isArray(mesh.material) ? mesh.material[0] : mesh.material) as Material;
    const mat = new MeshStandardMaterial({
      color: col !== undefined ? 0xffffff : 0x36444c,
      vertexColors: col !== undefined,
      roughness: 0.6,
      metalness: 0,
      flatShading: true, // low-poly facets (Kiran look)
      side: srcMat.side,
    });
    const sm = new SkinnedMesh(geo, mat);
    sm.name = 'heroModelSkin';
    sm.frustumCulled = false;
    sm.castShadow = true;
    sm.receiveShadow = true;
    sm.userData.cast = true; // opt-in shadow caster (render/scene.ts applyFlags)
    this.root.add(sm);
    sm.bind(skeleton, _m.identity());
  }

  /** Call after updateHeroRig each frame. grip: hands on the rope or a wall (absolute hand targets). */
  update(rig: HeroRig, grip: boolean, dt: number): void {
    const b = this.bones;
    const k = dt * GRIP_RATE;
    this.grip += ((grip ? 1 : 0) - this.grip) * (k > 1 ? 1 : k);
    const g = this.grip;
    const pq = rig.pelvis.quaternion;
    const sq = rig.spine.quaternion;
    _third.identity().slerp(sq, 1 / 3);
    _half.identity().slerp(rig.head.quaternion, 0.5);
    b[P_PELVIS].quaternion.copy(pq);
    b[P_ABD].quaternion.copy(_third);
    b[P_TORSO].quaternion.copy(_third);
    b[P_CHEST].quaternion.copy(_third);
    b[P_NECK].quaternion.copy(_half);
    b[P_HEAD].quaternion.copy(_half);
    b[P_HIP[0]].quaternion.copy(rig.hipL.quaternion);
    b[P_HIP[1]].quaternion.copy(rig.hipR.quaternion);
    b[P_KNEE[0]].quaternion.copy(rig.kneeL.quaternion);
    b[P_KNEE[1]].quaternion.copy(rig.kneeR.quaternion);

    // Model chest pivot in the body frame before the lift: pelvis offset like the driver hips.
    const pelvis = b[P_PELVIS].position;
    pelvis.set(
      this.pelvisRest.x + rig.pelvis.position.x,
      this.pelvisRest.y + rig.pelvis.position.y - HERO_HIP_H,
      this.pelvisRest.z + rig.pelvis.position.z,
    );
    _dSpine.multiplyQuaternions(pq, sq);
    _q.copy(pq);
    _chestP.copy(pelvis).add(_v.copy(b[P_ABD].position).applyQuaternion(_q));
    _q.multiply(_third);
    _chestP.add(_v.copy(b[P_TORSO].position).applyQuaternion(_q));
    _q.multiply(_third);
    _chestP.add(_v.copy(b[P_CHEST].position).applyQuaternion(_q));
    _spineP.copy(rig.pelvis.position).add(_v.copy(rig.spine.position).applyQuaternion(pq));

    let lift = 0;
    for (let s = 0; s < 2; s++) {
      const shJ = s === 0 ? rig.shoulderL : rig.shoulderR;
      const elJ = s === 0 ? rig.elbowL : rig.elbowR;
      const hdJ = s === 0 ? rig.handL : rig.handR;
      this.qSh[s].multiplyQuaternions(_dSpine, shJ.quaternion);
      this.qEl[s].multiplyQuaternions(this.qSh[s], elJ.quaternion);
      this.shD[s].copy(_spineP).add(_v.copy(shJ.position).applyQuaternion(_dSpine));
      this.handD[s]
        .copy(this.shD[s])
        .add(_v.copy(elJ.position).applyQuaternion(this.qSh[s]))
        .add(_w.copy(hdJ.position).applyQuaternion(this.qEl[s]));
      this.sh[s].copy(_chestP).add(_v.copy(b[P_SH[s]].position).applyQuaternion(_dSpine));
      if (g > 1e-3) {
        const r = (this.upperLen[s] + this.foreLen[s]) * REACH_SLACK;
        const l = liftToReach(this.sh[s], this.handD[s], r);
        if (l > lift) lift = l;
      }
    }
    lift = g * (lift < MAX_LIFT ? lift : MAX_LIFT);
    pelvis.y += lift;

    for (let s = 0; s < 2; s++) {
      const shP = this.sh[s];
      shP.y += lift;
      const reach = this.upperLen[s] + this.foreLen[s];
      // Hand target: the driver hand vector scaled to the model arm, blended to the absolute driver hand on the rope.
      const t = this.target
        .copy(this.handD[s])
        .sub(this.shD[s])
        .multiplyScalar(reach / DRIVER_ARM)
        .add(shP)
        .lerp(this.handD[s], g);
      // The driver elbow bends about its upper-arm x axis: the elbow points along the upper arm's -z.
      _hint.copy(_back).applyQuaternion(this.qSh[s]);
      solveElbow(shP, t, this.upperLen[s], this.foreLen[s], _hint, this.elbow);
      // Upper arm: driver rotation * rest offset (keeps the twist), swung onto the solved elbow.
      _q.multiplyQuaternions(this.qSh[s], this.alignUpper[s]);
      swingTo(_q, _v.copy(this.elbowRel[s]).applyQuaternion(_q), _w.subVectors(this.elbow, shP));
      toLocal(_dSpine, _q, b[P_SH[s]].quaternion);
      // Forearm (hand rigid on it): same, swung onto the target.
      _q2.multiplyQuaternions(this.qEl[s], this.alignFore[s]);
      swingTo(_q2, _v.copy(this.handRel[s]).applyQuaternion(_q2), _w.subVectors(t, this.elbow));
      toLocal(_q, _q2, b[P_EL[s]].quaternion);
    }
  }
}

/** Loads public/models/hero.glb and parents the re-skinned model to rig.body (hidden until HeroView shows it). */
export async function loadHeroModel(rig: HeroRig, url = HERO_MODEL_URL): Promise<HeroModel> {
  const model = new HeroModel(await loadGlb(url));
  rig.body.add(model.root);
  return model;
}
