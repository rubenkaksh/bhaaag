/** Pure touch mapping for the ride controls (plan section 1). No DOM. */

export const STICK_REACH = 64;
export const STEER_DEAD = 0.08;
export const STEER_EXPO = 1.3;
export const PEDAL_DEAD = 0.18;
/** Past this many reaches the stick origin follows the thumb. */
export const STICK_FOLLOW = 1.6;

const clamp = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));

export interface StickOut {
  steer: number;
  throttle: number;
  brake: number;
}

/** dx right +, dy down +, in CSS px from the stick origin. Up = gas, down = brake. */
export function stickToInput(dx: number, dy: number, reach = STICK_REACH): StickOut {
  const nx = clamp(dx / reach, -1, 1);
  const ny = clamp(dy / reach, -1, 1);
  const ax = Math.abs(nx);
  const steer =
    ax < STEER_DEAD
      ? 0
      : Math.sign(nx) * Math.pow((ax - STEER_DEAD) / (1 - STEER_DEAD), STEER_EXPO);
  const throttle = clamp((-ny - PEDAL_DEAD) / (1 - PEDAL_DEAD), 0, 1);
  const brake = clamp((ny - PEDAL_DEAD) / (1 - PEDAL_DEAD), 0, 1);
  return { steer, throttle, brake };
}

/** Moves the origin toward the thumb once it is more than STICK_FOLLOW reaches away. */
export function followOrigin(
  ox: number,
  oy: number,
  x: number,
  y: number,
  reach = STICK_REACH,
): [number, number] {
  const dx = x - ox;
  const dy = y - oy;
  const d = Math.hypot(dx, dy);
  const max = STICK_FOLLOW * reach;
  if (d <= max) return [ox, oy];
  const k = (d - max) / d;
  return [ox + dx * k, oy + dy * k];
}

/** The x where the stick zone ends: 45% of the width in portrait, 40% in landscape. */
export function splitX(width: number, height: number): number {
  return width * (width > height ? 0.4 : 0.45);
}

/** Each pointer owns one role for its life, chosen where it goes down. Above 25% height is HUD. */
export function pointerRole(
  x: number,
  y: number,
  width: number,
  height: number,
): 'stick' | 'stand' | 'none' {
  if (y < height * 0.25) return 'none';
  return x < splitX(width, height) ? 'stick' : 'stand';
}
