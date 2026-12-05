import type { BikeState, RideInput } from './bikeSim';
import { trailHeading } from './trail';

/** Balancing term: steer into the lean (stick toward the side the bike falls to). Fades out with speed, where the bike steadies itself. */
export function balanceSteer(b: BikeState): number {
  const x = Math.max(0, Math.min(1, (b.vf - 4) / 4));
  return 2.5 * (1 - x * x * (3 - 2 * x)) * (b.lean + 0.3 * b.leanRate);
}

/** A simple rider that follows the trail heading at a steady pace and keeps the bike up. Used by tests and the ?auto=1 demo. */
export function autopilot(b: BikeState, cruise = 9, stand = false): RideInput {
  const want = trailHeading(b.s + 6);
  const err = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
  const centre = -b.d * 0.12;
  return {
    throttle: b.vf < cruise ? 0.7 : 0.2,
    brake: 0,
    steer: Math.max(-1, Math.min(1, err * 2.2 + centre + balanceSteer(b))),
    stand,
  };
}
