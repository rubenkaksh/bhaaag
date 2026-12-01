/** Ride prototype tunables (units: metres, seconds, radians). Prototype only; not part of the game's tuning.json. */
export const RIDE = {
  dt: 1 / 60,
  trailLength: 900,
  trailHalfWidth: 3.2,
  /** Past this lateral offset the ground is a drop: the ride ends. */
  edgeDrop: 6.5,
  grade: 0.07,
  g: 9.81,

  engineAccel: 5.2,
  brakeDecel: 9,
  drag: 0.012,
  rolling: 0.25,
  maxSpeed: 20,
  /** Steady-pace band where the bike is most stable (m/s). */
  cruiseLo: 6,
  cruiseHi: 12,

  maxSteerRate: 0.9, // rad/s of yaw at low speed, full lock
  steerSpeedFalloff: 0.045, // yaw authority loss per m/s
  steerSmooth: 7, // 1/s, how fast the bars follow the input
  lowSpeedWobble: 0.35,
  gripRelax: 14, // 1/s: how stiff the tyre is while it still grips
  throttleGripCost: 0.45, // share of rear grip a full throttle uses
  slopeSideForce: 1.0,
  kickYaw: 0.14, // rear-step-out yaw per m/s of slip when on throttle

  /** Slip speed (m/s) held for `crashTime` is a low-side fall. */
  crashSlip: 6.5,
  crashTime: 0.45,
  offTrailDrag: 2.2,
  leanPerSlip: 0.06,
} as const;
