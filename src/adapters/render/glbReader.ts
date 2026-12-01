// Minimal GLB reader for public/models/hero.glb (replaces three's GLTFLoader, 2026-12-01).
// GLTFLoader pulls FileLoader, ImageBitmapLoader, KeyframeTrack, InterleavedBuffer and more into the
// shared three module, which rollup keeps in the initial chunk (+6.1 KB gz) even behind a dynamic
// import. The hero file needs none of that: nodes (TRS or matrix), one triangle mesh per node,
// one skin, tightly packed or strided accessors, no textures, no animations, no extensions.
// It builds the same scene graph GLTFLoader would: a Group of the scene roots, joints as Bones,
// a skinned mesh node as the SkinnedMesh itself, bound with an identity bind matrix.
import {
  Bone,
  BufferAttribute,
  BufferGeometry,
  DoubleSide,
  FrontSide,
  Group,
  Matrix4,
  Mesh,
  MeshStandardMaterial,
  Object3D,
  Skeleton,
  SkinnedMesh,
} from 'three';

type Accessor = {
  bufferView?: number;
  byteOffset?: number;
  componentType: number;
  count: number;
  normalized?: boolean;
  type: string;
};
type BufferView = { byteOffset?: number; byteLength: number; byteStride?: number };
type NodeDef = {
  name?: string;
  children?: number[];
  mesh?: number;
  skin?: number;
  matrix?: number[];
  translation?: number[];
  rotation?: number[];
  scale?: number[];
};
type Primitive = {
  attributes: Record<string, number>;
  indices?: number;
  material?: number;
  mode?: number;
};
type Gltf = {
  scene?: number;
  scenes: { nodes: number[] }[];
  nodes: NodeDef[];
  meshes?: { primitives: Primitive[] }[];
  skins?: { joints: number[]; inverseBindMatrices?: number }[];
  materials?: { doubleSided?: boolean }[];
  accessors: Accessor[];
  bufferViews: BufferView[];
  extensionsRequired?: string[];
};

const ITEM: Record<string, number> = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const ARRAY: Record<
  number,
  | Float32ArrayConstructor
  | Uint16ArrayConstructor
  | Uint8ArrayConstructor
  | Uint32ArrayConstructor
  | Int8ArrayConstructor
  | Int16ArrayConstructor
> = {
  5120: Int8Array,
  5121: Uint8Array,
  5122: Int16Array,
  5123: Uint16Array,
  5125: Uint32Array,
  5126: Float32Array,
};
const ATTR: Record<string, string> = {
  POSITION: 'position',
  NORMAL: 'normal',
  COLOR_0: 'color',
  JOINTS_0: 'skinIndex',
  WEIGHTS_0: 'skinWeight',
};
const GLB_MAGIC = 0x46546c67; // 'glTF'
const CHUNK_JSON = 0x4e4f534a;
const CHUNK_BIN = 0x004e4942;

function fail(msg: string): never {
  throw new Error(`glb: ${msg}`);
}

/** Parses a binary glTF 2.0 file into a Group of the default scene's root nodes. */
export function parseGlb(buf: ArrayBuffer): Group {
  const dv = new DataView(buf);
  if (dv.getUint32(0, true) !== GLB_MAGIC || dv.getUint32(4, true) !== 2)
    fail('not a glTF 2.0 binary');
  let json: Gltf | null = null;
  let bin: Uint8Array | null = null;
  for (let off = 12; off + 8 <= buf.byteLength;) {
    const len = dv.getUint32(off, true);
    const type = dv.getUint32(off + 4, true);
    const body = new Uint8Array(buf, off + 8, len);
    if (type === CHUNK_JSON) json = JSON.parse(new TextDecoder().decode(body)) as Gltf;
    else if (type === CHUNK_BIN) bin = body;
    off += 8 + len;
  }
  if (json === null || bin === null) fail('missing JSON or BIN chunk');
  const g = json;
  const b = bin;
  if (g.extensionsRequired !== undefined && g.extensionsRequired.length > 0) {
    fail(`extensions not supported: ${g.extensionsRequired.join(', ')}`);
  }

  const accessor = (i: number): BufferAttribute => {
    const a = g.accessors[i];
    const Arr = ARRAY[a.componentType];
    const item = ITEM[a.type];
    if (Arr === undefined || item === undefined || a.bufferView === undefined)
      fail(`accessor ${i} unsupported`);
    const bv = g.bufferViews[a.bufferView];
    const start = (bv.byteOffset ?? 0) + (a.byteOffset ?? 0);
    const elem = item * Arr.BYTES_PER_ELEMENT;
    const stride = bv.byteStride ?? elem;
    if (start + (a.count - 1) * stride + elem > b.byteLength) fail(`accessor ${i} out of range`);
    const out = new Arr(a.count * item);
    // byte copy per element: handles unaligned and strided views
    const bytes = new Uint8Array(out.buffer);
    for (let k = 0; k < a.count; k++)
      bytes.set(b.subarray(start + k * stride, start + k * stride + elem), k * elem);
    return new BufferAttribute(out, item, a.normalized === true);
  };

  // Joint nodes become Bones (GLTFLoader's _markDefs).
  const isBone = new Set<number>();
  for (const s of g.skins ?? []) for (const j of s.joints) isBone.add(j);

  const objs: Object3D[] = [];
  const skinned: { mesh: SkinnedMesh; skin: number }[] = [];
  g.nodes.forEach((n, i) => {
    let o: Object3D;
    if (n.mesh !== undefined) {
      const prims = g.meshes?.[n.mesh]?.primitives ?? fail(`mesh ${n.mesh} missing`);
      if (prims.length !== 1 || (prims[0].mode ?? 4) !== 4)
        fail(`mesh ${n.mesh}: one triangle primitive expected`);
      const p = prims[0];
      const geo = new BufferGeometry();
      for (const [k, idx] of Object.entries(p.attributes)) {
        const name = ATTR[k];
        if (name !== undefined) geo.setAttribute(name, accessor(idx));
      }
      if (p.indices !== undefined) geo.setIndex(accessor(p.indices));
      const md = p.material !== undefined ? g.materials?.[p.material] : undefined;
      const mat = new MeshStandardMaterial({
        vertexColors: geo.getAttribute('color') !== undefined,
        side: md?.doubleSided === true ? DoubleSide : FrontSide,
      });
      if (n.skin !== undefined && geo.getAttribute('skinIndex') !== undefined) {
        const sm = new SkinnedMesh(geo, mat);
        sm.normalizeSkinWeights();
        skinned.push({ mesh: sm, skin: n.skin });
        o = sm;
      } else o = new Mesh(geo, mat);
    } else o = isBone.has(i) ? new Bone() : new Object3D();
    if (n.name !== undefined) o.name = n.name;
    if (n.matrix !== undefined) o.applyMatrix4(new Matrix4().fromArray(n.matrix));
    else {
      if (n.translation !== undefined) o.position.fromArray(n.translation);
      if (n.rotation !== undefined) o.quaternion.fromArray(n.rotation);
      if (n.scale !== undefined) o.scale.fromArray(n.scale);
    }
    objs.push(o);
  });
  g.nodes.forEach((n, i) => {
    for (const c of n.children ?? []) objs[i].add(objs[c]);
  });

  for (const { mesh, skin } of skinned) {
    const s = g.skins?.[skin] ?? fail(`skin ${skin} missing`);
    const ibm = s.inverseBindMatrices !== undefined ? accessor(s.inverseBindMatrices) : null;
    const bones = s.joints.map((j) => objs[j] as Bone);
    const inverses = s.joints.map((_, k) =>
      ibm !== null ? new Matrix4().fromArray(ibm.array as Float32Array, k * 16) : new Matrix4(),
    );
    mesh.bind(new Skeleton(bones, inverses), new Matrix4());
  }

  const scene = new Group();
  const sd = g.scenes[g.scene ?? 0] ?? fail('no scene');
  for (const r of sd.nodes) scene.add(objs[r]);
  return scene;
}

/** Fetches and parses a GLB. */
export async function loadGlb(url: string): Promise<Group> {
  const res = await fetch(url);
  if (!res.ok) fail(`${url}: HTTP ${res.status}`);
  return parseGlb(await res.arrayBuffer());
}
