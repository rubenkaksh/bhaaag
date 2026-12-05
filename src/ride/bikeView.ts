import * as THREE from 'three';

const dark = new THREE.MeshLambertMaterial({ color: 0x1b1b1f });
const orange = new THREE.MeshLambertMaterial({ color: 0xe8661c });
const metal = new THREE.MeshLambertMaterial({ color: 0x8a8d93 });
const jacket = new THREE.MeshLambertMaterial({ color: 0xc23a2b });
const pants = new THREE.MeshLambertMaterial({ color: 0x2a3a52 });
const helmetM = new THREE.MeshLambertMaterial({ color: 0xf2eee4 });
const visorM = new THREE.MeshLambertMaterial({ color: 0x2b2f3a });

function box(w: number, h: number, d: number, m: THREE.Material, x = 0, y = 0, z = 0): THREE.Mesh {
  const o = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m);
  o.position.set(x, y, z);
  return o;
}

function wheel(): THREE.Group {
  const g = new THREE.Group();
  const tyre = new THREE.Mesh(new THREE.TorusGeometry(0.31, 0.085, 8, 18), dark);
  tyre.rotation.y = Math.PI / 2;
  g.add(tyre);
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.12, 10), metal);
  hub.rotation.z = Math.PI / 2;
  g.add(hub);
  // two crossed bars so spin is visible
  g.add(box(0.05, 0.56, 0.05, metal));
  g.add(box(0.05, 0.05, 0.56, metal));
  return g;
}

/** A stylised dirt bike and rider, built from primitives. Forward is +z. */
export class BikeView {
  readonly root = new THREE.Group();
  /** Roll pivot (lean). */
  private readonly lean = new THREE.Group();
  private readonly front = new THREE.Group();
  private readonly frontWheel = wheel();
  private readonly rearWheel = wheel();
  private readonly rider = new THREE.Group();
  private readonly legL = new THREE.Group();
  private readonly legR = new THREE.Group();

  constructor() {
    this.root.add(this.lean);
    const L = this.lean;
    // rear wheel and swingarm
    this.rearWheel.position.set(0, 0.4, -0.62);
    L.add(this.rearWheel);
    L.add(box(0.1, 0.1, 0.7, metal, 0, 0.45, -0.3));
    // frame, tank, seat, fender, engine
    L.add(box(0.2, 0.28, 0.9, orange, 0, 0.78, 0.05));
    L.add(box(0.26, 0.2, 0.42, orange, 0, 0.98, 0.3));
    L.add(box(0.22, 0.1, 0.62, dark, 0, 0.92, -0.2));
    L.add(box(0.2, 0.05, 0.5, orange, 0, 0.78, -0.88));
    L.add(box(0.3, 0.3, 0.34, metal, 0, 0.55, 0.12));
    const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.8, 8), metal);
    pipe.rotation.x = Math.PI / 2 - 0.15;
    pipe.position.set(0.14, 0.66, -0.35);
    L.add(pipe);
    // front fork, bars and wheel steer together
    this.front.position.set(0, 1.0, 0.62);
    L.add(this.front);
    const fork = box(0.08, 0.78, 0.08, metal, 0, -0.38, 0.14);
    fork.rotation.x = -0.3;
    this.front.add(fork);
    this.frontWheel.position.set(0, -0.62, 0.26);
    this.front.add(this.frontWheel);
    this.front.add(box(0.78, 0.05, 0.05, dark, 0, 0.1, 0));
    this.front.add(box(0.18, 0.2, 0.06, orange, 0, 0.0, 0.08));
    // rider
    this.rider.position.set(0, 1.02, -0.15);
    L.add(this.rider);
    const R = this.rider;
    R.add(box(0.46, 0.62, 0.3, jacket, 0, 0.45, 0.1)).rotation.x = 0.0;
    const torsoLean = new THREE.Group();
    R.add(torsoLean);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 10), helmetM);
    head.position.set(0, 0.92, 0.2);
    R.add(head);
    R.add(box(0.28, 0.1, 0.1, visorM, 0, 0.92, 0.36));
    // legs hang from the hip so they can straighten (standing) or swing out (foot down)
    this.legR.position.set(0.14, 0.25, 0);
    this.legL.position.set(-0.14, 0.25, 0);
    this.legR.add(box(0.15, 0.4, 0.22, pants, 0, -0.2, 0));
    this.legL.add(box(0.15, 0.4, 0.22, pants, 0, -0.2, 0));
    R.add(this.legR, this.legL);
    R.add(box(0.12, 0.12, 0.45, jacket, 0.3, 0.55, 0.38));
    R.add(box(0.12, 0.12, 0.45, jacket, -0.3, 0.55, 0.38));
    R.add(box(0.36, 0.36, 0.16, dark, 0, 0.45, -0.1));
    R.rotation.x = 0.28;
  }

  /** wheelAngle: radians of wheel spin; bars: -1..1 (visual right positive); leanRad: roll toward the right. */
  update(
    wheelAngle: number,
    bars: number,
    leanRad: number,
    crouch: number,
    stand = 0,
    dab = false,
  ): void {
    this.rearWheel.rotation.x = wheelAngle;
    this.frontWheel.rotation.x = wheelAngle;
    this.front.rotation.y = -bars * 0.35;
    this.lean.rotation.z = -leanRad;
    this.rider.rotation.x = 0.28 + crouch * 0.18 + stand * 0.12;
    this.rider.position.z = -0.15 + crouch * 0.05 + stand * 0.08;
    this.rider.position.y = 1.02 + stand * 0.25;
    // standing: legs reach down to the pegs; seated: thighs on the seat
    const legLen = 1 + stand * 0.6;
    this.legR.scale.y = legLen;
    this.legL.scale.y = legLen;
    this.legL.rotation.z = dab ? -0.7 : 0;
    this.legL.rotation.x = dab ? -0.3 : 0;
  }
}
