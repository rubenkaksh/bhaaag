import { RIDE } from './tuning';
import { GRIP, SURFACE_DRAG, locate, type Surface, type Trail } from './trail';

export interface RideInput {
  /** 0..1 */
  throttle: number;
  /** 0..1 */
  brake: number;
  /** -1 (left) .. 1 (right) */
  steer: number;
}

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
  };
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

  // Yaw: steering authority falls with speed; very low speed adds a slow wobble.
  const authority = RIDE.maxSteerRate / (1 + RIDE.steerSpeedFalloff * s.vf * s.vf * 0.1);
  const speedFactor = Math.min(1, s.vf / 2.5);
  const wobble = s.vf < 3 ? RIDE.lowSpeedWobble * Math.sin(s.time * 6) * (1 - s.vf / 3) * 0.2 : 0;
  let dYaw = (s.bars * authority * speedFactor + wobble) * dt;
  // Throttle on loose ground lets the rear step out into the slide.
  dYaw -= Math.sign(s.vl) * Math.min(Math.abs(s.vl), 4) * RIDE.kickYaw * throttle * (1 - mu) * dt;
  s.yaw += dYaw;

  // Turning rotates the velocity vector relative to the bike: that is the sideways slip.
  s.vl -= s.vf * dYaw;
  // Cross-slope: the hill pushes the bike toward the cliff.
  s.vl += RIDE.g * fix.cross * RIDE.slopeSideForce * dt * (fix.surface === 'grass' ? 1.4 : 1);
  // Tyre grip pulls the slip back, capped by what the surface can give.
  // Throttle spends rear grip; the steady-pace band is the most stable.
  const gripBudget = mu * RIDE.g * (1 - RIDE.throttleGripCost * throttle) * (0.5 + 0.5 * stab);
  const pull = clamp(-s.vl * RIDE.gripRelax * dt, -gripBudget * dt, gripBudget * dt);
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

  s.slip = Math.abs(s.vl);
  s.slipHold = s.slip > RIDE.crashSlip ? s.slipHold + dt : Math.max(0, s.slipHold - dt * 1.5);
  s.time += dt;

  if (s.slipHold >= RIDE.crashTime) s.status = 'crashed';
  else if (Math.abs(fix.d) > RIDE.edgeDrop) s.status = 'fell';
  else if (s.s >= RIDE.trailLength - 2) s.status = 'finished';
  return s;
}
