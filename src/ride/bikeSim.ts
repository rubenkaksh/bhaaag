import { RIDE } from './tuning';
import {
  GRIP,
  SURFACE_DRAG,
  SURFACE_KICK,
  TYRE_RELAX,
  hash2,
  locate,
  type Surface,
  type Trail,
} from './trail';

export interface RideInput {
  /** 0..1 */
  throttle: number;
  /** 0..1 */
  brake: number;
  /** -1 (left) .. 1 (right) */
  steer: number;
  /** Stand on the pegs (held). */
  stand?: boolean;
}

export type CrashCause = 'none' | 'slip' | 'tipped' | 'wobble' | 'edge';

export type RideStatus = 'riding' | 'crashed' | 'fell' | 'finished';

export interface BikeState {
  x: number;
  z: number;
  /** Heading (rad, 0 = +z). */
  yaw: number;
  /** Velocity components along heading (forward) and to the right (lateral). */
  vf: number;
  vl: number;
  /** Smoothed bar angle -1..1. */
  bars: number;
  /** Arc length and lateral offset from the trail. */
  s: number;
  d: number;
  surface: Surface;
  /** Rear-wheel slip speed (m/s), for dust, tracks and the HUD. */
  slip: number;
  /** Seconds the slip has stayed above the crash threshold. */
  slipHold: number;
  time: number;
  status: RideStatus;
  /** Roll (rad, + = leaning right, toward the cliff) and its rate (rad/s). */
  lean: number;
  leanRate: number;
  /** Lean the current turn asks for (rad), for the balance gauge. */
  leanReq: number;
  /** 0 = seated .. 1 = standing on the pegs. */
  standBlend: number;
  /** 0..1 share of the full-lock bar weave, and its phase (rad). */
  wobble: number;
  wobblePhase: number;
  /** Foot down. */
  dab: boolean;
  cause: CrashCause;
}

export function initBike(t: Trail): BikeState {
  return {
    x: t.x[0]!,
    z: t.z[0]!,
    yaw: Math.atan2(t.tx[0]!, t.tz[0]!),
    vf: 0,
    vl: 0,
    bars: 0,
    s: 0,
    d: 0,
    surface: 'dirt',
    slip: 0,
    slipHold: 0,
    time: 0,
    status: 'riding',
    lean: 0,
    leanRate: 0,
    leanReq: 0,
    standBlend: 0,
    wobble: 0,
    wobblePhase: 0,
    dab: false,
    cause: 'none',
  };
}

/** A bike on the centreline at arc length s, moving at v m/s. */
export function placeBike(t: Trail, s: number, v: number): BikeState {
  const i = Math.max(0, Math.min(t.n - 1, Math.floor(s)));
  const b = initBike(t);
  b.s = i;
  b.x = t.x[i]!;
  b.z = t.z[i]!;
  b.yaw = Math.atan2(t.tx[i]!, t.tz[i]!);
  b.vf = v;
  return b;
}

function smoothstep(lo: number, hi: number, v: number): number {
  const x = clamp((v - lo) / (hi - lo), 0, 1);
  return x * x * (3 - 2 * x);
}

function clamp(v: number, lo: number, hi: number): number {
  return v < lo ? lo : v > hi ? hi : v;
}

/** 0..1: 1 inside the steady-pace band, falling off when too slow or too fast. */
export function stability(v: number): number {
  if (v >= RIDE.cruiseLo && v <= RIDE.cruiseHi) return 1;
  if (v < RIDE.cruiseLo) return clamp(0.55 + 0.45 * (v / RIDE.cruiseLo), 0.55, 1);
  return clamp(1 - ((v - RIDE.cruiseHi) / (RIDE.maxSpeed - RIDE.cruiseHi)) * 0.5, 0.5, 1);
}

/** Advance one fixed 60 Hz tick. Mutates and returns `s`. */
export function stepBike(s: BikeState, input: RideInput, trail: Trail): BikeState {
  if (s.status !== 'riding') return s;
  const dt = RIDE.dt;
  const fix = locate(trail, s.x, s.z, s.s);
  s.s = fix.s;
  s.d = fix.d;
  s.surface = fix.surface;
  const mu = GRIP[fix.surface];
  const stab = stability(s.vf);

  // Bars follow the input.
  s.bars += (clamp(input.steer, -1, 1) - s.bars) * Math.min(1, RIDE.steerSmooth * dt);

  // Longitudinal: throttle drives, brake slows, downhill helps, surface drags.
  const throttle = clamp(input.throttle, 0, 1);
  const brake = clamp(input.brake, 0, 1);
  const driveGrip = Math.min(1, mu * 1.25);
  let a = throttle * RIDE.engineAccel * driveGrip * (s.vf < RIDE.maxSpeed ? 1 : 0);
  a -= brake * RIDE.brakeDecel * Math.min(1, mu * 1.2) * (s.vf > 0 ? 1 : 0);
  a -= RIDE.drag * s.vf * s.vf + RIDE.rolling + SURFACE_DRAG[fix.surface] * (s.vf / 10);
  a += RIDE.g * -fix.slope * 0.55;
  s.vf = Math.max(0, s.vf + a * dt);

  // Stance: standing needs some speed; below dabSpeed the rider sits (foot down).
  const v = s.vf;
  const target = input.stand && v >= RIDE.dabSpeed ? 1 : 0;
  s.standBlend += clamp(target - s.standBlend, -RIDE.standBlendRate * dt, RIDE.standBlendRate * dt);
  const sb = s.standBlend;
  const lerp = (a: number, b: number) => a + (b - a) * sb;

  // Yaw: steering authority falls with speed; a wobble shakes the bars.
  const authority = RIDE.maxSteerRate / (1 + RIDE.steerSpeedFalloff * v * v * 0.1);
  const speedFactor = Math.min(1, v / 2.5);
  const r =
    s.bars * authority * speedFactor * lerp(1, RIDE.standSteerScale) +
    s.wobble * RIDE.wobbleYaw * Math.sin(s.wobblePhase);
  let dYaw = r * dt;
  // Throttle on loose ground lets the rear step out into the slide.
  dYaw -= Math.sign(s.vl) * Math.min(Math.abs(s.vl), 4) * RIDE.kickYaw * throttle * (1 - mu) * dt;
  s.yaw += dYaw;
  // Lean the turn asks for.
  s.leanReq = Math.atan((v * r) / RIDE.g);

  // Turning rotates the velocity vector relative to the bike: that is the sideways slip.
  s.vl -= s.vf * dYaw;
  // Cross-slope: the hill pushes the bike toward the cliff.
  s.vl += RIDE.g * fix.cross * RIDE.slopeSideForce * dt * (fix.surface === 'grass' ? 1.4 : 1);
  // Loose ground kicks the wheels sideways: one deterministic push per half metre, worse off the steady pace.
  const kick =
    hash2(Math.floor(s.s * 2), 11) *
    SURFACE_KICK[fix.surface] *
    Math.min(1.6, v / 10) *
    (2 - stab) *
    lerp(1, RIDE.standKickScale);
  s.vl += kick * dt;

  // Roll: slow bikes tip away from the lean the turn needs; speed (and standing in the band) steadies them.
  const sf = smoothstep(
    lerp(RIDE.selfLoSit, RIDE.selfLoStand),
    lerp(RIDE.selfHiSit, RIDE.selfHiStand),
    v,
  );
  const e = s.lean - s.leanReq;
  const alpha =
    (lerp(RIDE.tipSit, RIDE.tipStand) - lerp(RIDE.selfSit, RIDE.selfStand) * sf) * e -
    (RIDE.rollDampMin + lerp(RIDE.rollDampSit, RIDE.rollDampStand) * sf) * s.leanRate +
    RIDE.rollKickGain * kick +
    RIDE.rollNoise * hash2(Math.floor(s.time * RIDE.rollNoiseHz), 29) * (1 - sf) -
    RIDE.assist * 4 * s.lean;
  if (sb < 0.05 && v < RIDE.dabSpeed) {
    s.dab = true;
    s.leanRate = -s.lean * RIDE.dabRate;
  } else {
    s.dab = false;
    s.leanRate += alpha * dt;
  }
  s.lean += s.leanRate * dt;
  // Tyre grip pulls the slip back, capped by what the surface can give.
  // Throttle spends rear grip; the steady-pace band is the most stable.
  const gripBudget =
    mu *
    RIDE.g *
    (1 - RIDE.throttleGripCost * throttle) *
    (0.5 + 0.5 * stab) *
    (1 - RIDE.wobbleGripCost * s.wobble);
  const pull = clamp(-s.vl * TYRE_RELAX[fix.surface] * dt, -gripBudget * dt, gripBudget * dt);
  s.vl += pull;

  // Off the trail the ground drags hard.
  if (fix.surface === 'grass') s.vf = Math.max(0, s.vf - RIDE.offTrailDrag * dt);

  // Integrate in world space: forward and right vectors from the heading.
  const fx = Math.sin(s.yaw);
  const fz = Math.cos(s.yaw);
  const rx = fz;
  const rz = -fx;
  s.x += (fx * s.vf + rx * s.vl) * dt;
  s.z += (fz * s.vf + rz * s.vl) * dt;

  const prevSlip = s.slip;
  s.slip = Math.abs(s.vl);
  // A skid at speed seeds a weave; calm input lets it die, fighting the bars or holding gas grows it.
  if (v > RIDE.vWobble && prevSlip < RIDE.skidSeedSlip && s.slip >= RIDE.skidSeedSlip)
    s.wobble = Math.max(s.wobble, RIDE.wobbleSeed);
  if (s.wobble > 0) {
    const grow =
      RIDE.wobbleGrow *
      clamp((v - RIDE.vWobble) / (RIDE.vWobbleFull - RIDE.vWobble), 0, 1) *
      (0.5 + Math.abs(input.steer)) *
      (0.5 + throttle);
    s.wobble += s.wobble * (grow - RIDE.wobbleDecay) * dt;
    s.wobblePhase += 2 * Math.PI * RIDE.wobbleHz * dt;
    if (s.wobble < RIDE.wobbleMin) s.wobble = 0;
  }
  s.slipHold = s.slip > RIDE.crashSlip ? s.slipHold + dt : Math.max(0, s.slipHold - dt * 1.5);
  s.time += dt;

  const crash = (status: RideStatus, cause: CrashCause) => {
    s.status = status;
    s.cause = cause;
  };
  if (s.slipHold >= RIDE.crashTime) crash('crashed', 'slip');
  else if (Math.abs(s.lean) > RIDE.tipOver) crash('crashed', 'tipped');
  else if (s.wobble >= 1) crash('crashed', 'wobble');
  else if (Math.abs(fix.d) > RIDE.edgeDrop) crash('fell', 'edge');
  else if (s.s >= RIDE.trailLength - 2) s.status = 'finished';
  return s;
}
