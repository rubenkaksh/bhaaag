import type { BikeState, RideInput } from './bikeSim';
import { trailHeading } from './trail';

/** A simple rider that follows the trail heading at a steady pace. Used by tests and the ?auto=1 demo. */
export function autopilot(b: BikeState, cruise = 9): RideInput {
  const want = trailHeading(b.s + 6);
  const err = Math.atan2(Math.sin(want - b.yaw), Math.cos(want - b.yaw));
  const centre = -b.d * 0.12;
  return {
    throttle: b.vf < cruise ? 0.7 : 0.2,
    brake: 0,
    steer: Math.max(-1, Math.min(1, err * 2.2 + centre)),
  };
}
