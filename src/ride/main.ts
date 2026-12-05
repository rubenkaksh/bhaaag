import * as THREE from 'three';
import { autopilot } from './autopilot';
import { initBike, placeBike, stepBike, type BikeState, type CrashCause } from './bikeSim';
import { BikeView } from './bikeView';
import { Controls } from './controls';
import { Dust, Tracks } from './effects';
import { GyroSteer, type GyroState } from './gyro';
import { ICONS, type IconName } from './icons';
import { SURFACE_BUMP, ZONES, buildTrail, groundHeight, locate, type Surface } from './trail';
import { RIDE } from './tuning';
import { DUST_COLOR, buildWorld, dustiness, vx } from './worldView';

const params = new URLSearchParams(location.search);
const startS = Math.max(0, Math.min(RIDE.trailLength - 20, Number(params.get('s') ?? 0) || 0));
const auto = params.get('auto') === '1';

const canvas = document.getElementById('game') as HTMLCanvasElement;
const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
const scene = new THREE.Scene();
const FOG = 0xefc08c;
scene.fog = new THREE.FogExp2(FOG, 0.0105);
scene.background = new THREE.Color(FOG);
// golden hour: low warm sun from the side, warm sky and cool shade
scene.add(new THREE.HemisphereLight(0xffd9b0, 0x5a4a3a, 1.05));
const sun = new THREE.DirectionalLight(0xffb066, 2.1);
sun.position.set(-60, 38, 30);
scene.add(sun);
const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 2500);

const trail = buildTrail();
const world = buildWorld(scene, trail);
const bikeView = new BikeView();
scene.add(bikeView.root);
const dust = new Dust(scene);
const tracks = new Tracks(scene);
const blob = new THREE.Mesh(
  new THREE.CircleGeometry(0.75, 14),
  new THREE.MeshBasicMaterial({
    color: 0x000000,
    transparent: true,
    opacity: 0.35,
    depthWrite: false,
  }),
);
blob.rotation.x = -Math.PI / 2;
scene.add(blob);

const ui = document.body;
const controls = new Controls(ui);
const el = (id: string) => document.getElementById(id)!;
const kmh = el('r-kmh');
const spFill = el('r-spfill');
const surfaceEl = el('r-surface-t');
const surfaceIcon = el('r-surface-i');
const riderEl = el('r-rider');
const stanceEl = el('r-stance');
const dabEl = el('r-dab');
const wobbleEl = el('r-wobble');
const gaugeEl = el('r-gauge');
const needle = el('r-needle');
const catchEl = el('r-catch');
const msgIcon = el('r-msg-i');
const hintEl = el('r-hint');
dabEl.innerHTML = ICONS.dab;
wobbleEl.innerHTML = ICONS.wobble;
el('r-hint-stick').innerHTML = ICONS.stick;
el('r-hint-hold').innerHTML = ICONS.holdRider;
let hintOn = localStorage.getItem('ride.hintSeen') !== '1' && !auto;
hintEl.hidden = !hintOn;

// gyro spike: ?gyro=1 (&flip=1 mirrors the axis)
const gyro = params.get('gyro') === '1' ? new GyroSteer(params.get('flip') === '1') : null;
const gyroBtn = el('r-gyro');
const calBtn = el('r-cal');
const GYRO_ICON: Record<GyroState, IconName> = {
  off: 'gyroEnable',
  asking: 'gyroEnable',
  denied: 'gyroDenied',
  insecure: 'gyroInsecure',
  nosignal: 'gyroNoSignal',
  flat: 'gyroFlat',
  on: 'gyroOn',
};
if (gyro) {
  const show = () => {
    gyroBtn.innerHTML = ICONS[GYRO_ICON[gyro.state]];
    gyroBtn.classList.toggle('big', gyro.state === 'off');
    calBtn.hidden = gyro.state !== 'on' && gyro.state !== 'flat';
  };
  gyroBtn.hidden = false;
  calBtn.innerHTML = ICONS.calibrate;
  gyro.onChange = show;
  show();
  gyroBtn.addEventListener('click', () => {
    if (gyro.state === 'on' || gyro.state === 'flat') gyro.calibrate();
    else gyro.enable();
  });
  calBtn.addEventListener('click', () => gyro.calibrate());
}
const timeEl = el('r-time');
const gripFill = el('r-grip-fill');
const msg = el('r-msg');
const msgH = el('r-msg-h');
const msgP = el('r-msg-p');

// trail strip: zones in surface colours, with a marker
const mapEl = el('r-map');
const MAP_COLOR: Record<Surface, string> = {
  dirt: '#b8793f',
  gravel: '#b5ab9c',
  rock: '#6f7078',
  mud: '#5a3d28',
  grass: '#8a8f3c',
};
for (const z of ZONES) {
  const d = document.createElement('div');
  d.style.width = `${((z.to - z.from) / RIDE.trailLength) * 100}%`;
  d.style.background = MAP_COLOR[z.surface];
  mapEl.appendChild(d);
}
const marker = document.createElement('em');
mapEl.style.position = 'absolute';
mapEl.appendChild(marker);

const SURFACE_ICON: Record<Surface, IconName> = {
  dirt: 'surfaceDirt',
  gravel: 'surfaceGravel',
  rock: 'surfaceRock',
  mud: 'surfaceMud',
  grass: 'surfaceGrass',
};
const CRASH: Record<Exclude<CrashCause, 'none'>, [IconName, string, string]> = {
  slip: ['crashSlip', 'Slid out', 'Too hard on loose ground.'],
  tipped: ['crashTipped', 'Tipped over', 'Too slow: steer into the fall or add gas.'],
  wobble: ['crashThrown', 'Thrown off', 'Wobble: ease off the gas and hold the bars.'],
  edge: ['crashEdge', 'Over the edge', 'Stay off the cliff side.'],
};
let lastSurface: Surface | null = null;
let lastStand = -1;
const tmpP = new THREE.Vector3();

const LABEL: Record<Surface, string> = {
  dirt: 'Dirt',
  gravel: 'Loose gravel',
  rock: 'Slate rock',
  mud: 'Mud',
  grass: 'Off trail',
};

let bike: BikeState = initBike(trail);
let wheelAngle = 0;
let deathT = 0;
let camYaw = 0;
let camInit = false;
let lastMark = 0;
let doneShown = false;
let best = Number(localStorage.getItem('ride.best') ?? 0) || 0;

function reset(): void {
  bike = startS > 0 ? placeBike(trail, startS, 9) : initBike(trail);
  deathT = 0;
  camInit = false;
  doneShown = false;
  tracks.clear();
  msg.hidden = true;
}
reset();
controls.onRestart = reset;
controls.onCalibrate = () => gyro?.calibrate();
el('r-restart').addEventListener('click', reset);
controls.onPress = () => {
  if (bike.status !== 'riding' && deathT > 0.5) reset();
};

function heightAt(x: number, z: number, hint: number): number {
  const f = locate(trail, x, z, hint);
  return groundHeight(trail, f.s, f.d);
}

function resize(): void {
  const w = window.innerWidth;
  const h = window.innerHeight;
  renderer.setSize(w, h, false);
  camera.aspect = w / h;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);
resize();

function fmt(t: number): string {
  const m = Math.floor(t / 60);
  return `${m}:${(t - m * 60).toFixed(1).padStart(4, '0')}`;
}

const tmpV = new THREE.Vector3();
const tmpV2 = new THREE.Vector3();

function render(dt: number): void {
  const b = bike;
  const yawV = -b.yaw;
  const fwdS = new THREE.Vector2(Math.sin(b.yaw), Math.cos(b.yaw));
  const baseY = heightAt(b.x, b.z, b.s);
  const aheadY = heightAt(b.x + fwdS.x * 0.9, b.z + fwdS.y * 0.9, b.s);
  const backY = heightAt(b.x - fwdS.x * 0.9, b.z - fwdS.y * 0.9, b.s);
  const pitch = Math.atan2(aheadY - backY, 1.8);
  const bumpAmp = SURFACE_BUMP[b.surface] * Math.min(1, b.vf / 8);
  const bump =
    bumpAmp *
    (Math.sin(b.time * 31) + 0.7 * Math.sin(b.time * 53 + 1)) *
    (b.status === 'riding' ? 1 : 0);

  let lean = Math.max(-1.2, Math.min(1.2, b.lean + b.vl * RIDE.leanPerSlip));
  const shake = b.status === 'riding' ? b.wobble * Math.sin(b.wobblePhase) : 0;
  let fall = 0;
  let px = b.x;
  let pz = b.z;
  if (b.status === 'crashed') {
    deathT += dt;
    lean = Math.sign(lean || 1) * Math.min(1.45, Math.abs(lean) + deathT * 4);
    const slide = Math.max(0, 1 - deathT * 1.6) * 3 * dt;
    bike.x += fwdS.x * slide;
    bike.z += fwdS.y * slide;
    px = bike.x;
    pz = bike.z;
  } else if (b.status === 'fell') {
    deathT += dt;
    fall = 4.9 * deathT * deathT;
    lean = Math.min(1.2, deathT * 2);
    px += (fwdS.x * b.vf + fwdS.y * b.vl) * Math.min(deathT, 0.8) * 0.4;
    pz += (fwdS.y * b.vf - fwdS.x * b.vl) * Math.min(deathT, 0.8) * 0.4;
  }
  const y = baseY + bump - fall + 0.02;

  bikeView.root.position.set(vx(px), y, pz);
  bikeView.root.rotation.set(0, yawV, 0, 'YXZ');
  bikeView.root.rotateX(-pitch);
  wheelAngle += (b.vf / 0.31) * dt;
  bikeView.update(
    wheelAngle,
    b.bars + shake * 0.6,
    lean,
    Math.min(1, b.vf / 14),
    b.standBlend,
    b.dab && b.status === 'riding',
  );
  blob.position.set(vx(px), baseY + 0.05, pz);
  blob.visible = fall === 0;

  // dust and spray from the rear wheel
  if (b.status === 'riding' && b.vf > 1.5) {
    const rate = dustiness(b.surface) * (0.25 + b.vf / 14) + b.slip * 0.25;
    if (Math.random() < rate * dt * 60 * 0.35) {
      tmpV.set(vx(b.x - fwdS.x * 0.7), baseY + 0.25, b.z - fwdS.y * 0.7);
      const side = (Math.random() - 0.5) * 1.6 + (b.vl > 0 ? 1 : -1) * Math.min(b.slip, 4) * -0.25;
      tmpV2.set(
        -fwdS.x * -b.vf * 0.1 + side * 0.4,
        0.8 + Math.random() * 1.2,
        -fwdS.y * b.vf * 0.15 + (Math.random() - 0.5),
      );
      dust.emit(
        tmpV,
        tmpV2,
        DUST_COLOR[b.surface],
        0.9 + b.slip * 0.25 + Math.random() * 0.4,
        0.9 + Math.random() * 0.5,
      );
    }
    // tyre marks every ~0.6 m, darker and wider when sliding
    if (b.surface !== 'rock' && b.time - lastMark > 0.6 / Math.max(2, b.vf)) {
      lastMark = b.time;
      const heading = Math.atan2(b.vf * fwdS.x + b.vl * fwdS.y, b.vf * fwdS.y - b.vl * fwdS.x);
      tracks.add(
        vx(b.x - fwdS.x * 0.62),
        baseY,
        b.z - fwdS.y * 0.62,
        -heading,
        1 + Math.min(b.slip, 4) * 0.5,
      );
      tracks.add(vx(b.x + fwdS.x * 0.62), baseY, b.z + fwdS.y * 0.62, -heading, 1);
    }
  }
  dust.update(dt);

  // chase camera: lags the heading so slides read as the bike swinging sideways
  const portrait = camera.aspect < 1;
  const dist = portrait ? 8.8 : 7.4;
  const height = portrait ? 3.9 : 3.2;
  if (!camInit) {
    camYaw = b.yaw;
    camInit = true;
  }
  const diff = Math.atan2(Math.sin(b.yaw - camYaw), Math.cos(b.yaw - camYaw));
  if (b.status === 'riding') camYaw += diff * Math.min(1, 3.6 * dt);
  const cdx = -Math.sin(camYaw);
  const cdz = Math.cos(camYaw);
  camera.position.set(
    vx(px) - cdx * dist + shake * 0.03 * Math.cos(camYaw),
    y + height + bump * 2,
    pz - cdz * dist + shake * 0.03 * Math.sin(camYaw),
  );
  camera.lookAt(vx(px) + cdx * 6, y + 1.2, pz + cdz * 6);
  camera.fov = (portrait ? 70 : 60) + Math.min(10, b.vf * 0.5);
  camera.updateProjectionMatrix();
  world.sky.position.copy(camera.position);
  world.mountains.position.set(camera.position.x, camera.position.y - 110, camera.position.z);

  // HUD
  kmh.textContent = String(Math.round(b.vf * 3.6));
  spFill.style.width = `${Math.min(1, b.vf / RIDE.maxSpeed) * 100}%`;
  spFill.style.background = b.vf > RIDE.cruiseHi ? '#f2c230' : '#fff';
  if (b.surface !== lastSurface) {
    lastSurface = b.surface;
    surfaceEl.textContent = LABEL[b.surface];
    surfaceIcon.innerHTML = ICONS[SURFACE_ICON[b.surface]];
  }
  // rider badge: stance, foot down, balance gauge, catch arrow, wobble
  tmpP.set(vx(px), y + 2.3, pz).project(camera);
  riderEl.style.transform = `translate(${((tmpP.x + 1) / 2) * window.innerWidth}px, ${((1 - tmpP.y) / 2) * window.innerHeight}px)`;
  riderEl.hidden = b.status !== 'riding';
  const st = b.standBlend > 0.5 ? 1 : 0;
  if (st !== lastStand) {
    if (lastStand >= 0) {
      stanceEl.classList.add('pop');
      setTimeout(() => stanceEl.classList.remove('pop'), 150);
    }
    lastStand = st;
    stanceEl.innerHTML = st ? ICONS.standing : ICONS.seated;
  }
  dabEl.hidden = !b.dab;
  wobbleEl.hidden = b.wobble < 0.15 || b.status !== 'riding';
  const err = b.lean - b.leanReq;
  needle.setAttribute(
    'transform',
    `rotate(${Math.max(-90, Math.min(90, (b.lean / RIDE.tipOver) * 90))})`,
  );
  const warn =
    Math.abs(err) > 0.12 && Math.sign(b.leanRate) === Math.sign(err) && b.status === 'riding';
  gaugeEl.classList.toggle('warn', warn);
  catchEl.hidden = !warn;
  if (warn) {
    catchEl.className = err > 0 ? 'r' : 'l';
    catchEl.innerHTML = err > 0 ? ICONS.catchRight : ICONS.catchLeft;
  }
  if (hintOn && controls.usedStick && controls.usedStand) {
    hintOn = false;
    hintEl.hidden = true;
    localStorage.setItem('ride.hintSeen', '1');
  }
  timeEl.textContent = fmt(b.time);
  const sl = Math.min(1, b.slip / RIDE.crashSlip);
  gripFill.style.width = `${sl * 100}%`;
  gripFill.style.background = sl > 0.75 ? '#e0452e' : sl > 0.4 ? '#f2c230' : '#7fd16a';
  marker.style.left = `${(b.s / RIDE.trailLength) * 100}%`;

  if (b.status !== 'riding' && !doneShown) {
    doneShown = true;
    msg.hidden = false;
    msgIcon.innerHTML = '';
    if (b.status === 'finished') {
      if (best === 0 || b.time < best) {
        best = b.time;
        localStorage.setItem('ride.best', String(best));
      }
      msgH.textContent = `Finished ${fmt(b.time)}`;
      msgP.textContent = `Best ${fmt(best)}. Press anything to ride again.`;
    } else {
      const [icon, head, tip] = CRASH[b.cause === 'none' ? 'slip' : b.cause];
      msgIcon.innerHTML = ICONS[icon];
      msgH.textContent = head;
      msgP.textContent = `${tip} Tap to retry.`;
    }
  }
  if (b.status !== 'riding' && b.status !== 'finished' && deathT > 1.6) reset();
  if (b.status === 'finished') deathT += dt;
}

let acc = 0;
let last = performance.now();
function frame(now: number): void {
  const dt = Math.min(0.1, (now - last) / 1000);
  last = now;
  acc += dt;
  while (acc >= RIDE.dt) {
    controls.steerOverride = gyro?.steer ?? null;
    stepBike(bike, auto ? autopilot(bike) : controls.read(), trail);
    acc -= RIDE.dt;
  }
  render(dt);
  renderer.render(scene, camera);
  requestAnimationFrame(frame);
}
requestAnimationFrame(frame);

(window as unknown as { __ride: unknown }).__ride = {
  get bike() {
    return bike;
  },
  reset,
};
