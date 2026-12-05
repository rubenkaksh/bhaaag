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
  throttleGripCost: 0.45, // share of rear grip a full throttle uses
  slopeSideForce: 1.0,
  kickYaw: 0.14, // rear-step-out yaw per m/s of slip when on throttle

  /** Slip speed (m/s) held for `crashTime` is a low-side fall. */
  crashSlip: 6.5,
  crashTime: 0.45,
  offTrailDrag: 2.2,
  leanPerSlip: 0.06,

  // Balance (roll). Lean + = leaning right (toward the cliff). Sit / stand pairs blend by stance.
  tipSit: 2.2, // 1/s^2: how fast a slow bike falls away from upright
  tipStand: 2.8,
  selfSit: 4.0, // 1/s^2: self-righting once fast enough
  selfStand: 6.0,
  selfLoSit: 2, // m/s: self-stability ramps in from lo to hi
  selfHiSit: 6,
  selfLoStand: 3,
  selfHiStand: 7,
  rollDampSit: 1.2, // 1/s, scaled by the self-stability share
  rollDampStand: 2.2,
  rollDampMin: 0.3, // 1/s, always on
  rollKickGain: 0.35, // rad/s^2 per m/s^2 of surface kick
  rollNoise: 0.6, // rad/s^2 slow-speed sway, fades as speed steadies the bike
  rollNoiseHz: 3,
  tipOver: 0.8, // rad of lean = on the ground
  dabSpeed: 1.2, // m/s: seated below this, a foot goes down
  dabRate: 5, // 1/s: how fast the foot rights the bike
  assist: 0, // 0..1 hidden auto-upright help; owner chose none for the first test
  standBlendRate: 4, // 1/s: 0.25 s to stand or sit
  standKickScale: 0.6, // share of surface kicks that reach a standing rider
  standSteerScale: 0.85, // share of steer authority when standing

  // High-speed wobble (weave). Seeds from a skid above vWobble.
  vWobble: 13, // m/s
  vWobbleFull: 18, // m/s: full growth at and above
  skidSeedSlip: 0.9, // m/s of slip crossing upward seeds a wobble
  wobbleSeed: 0.15,
  wobbleGrow: 3.0, // 1/s at full speed share
  wobbleDecay: 0.9, // 1/s
  wobbleHz: 3.0,
  wobbleYaw: 1.4, // rad/s of yaw at wobble = 1
  wobbleGripCost: 0.5,
  wobbleMin: 0.02,
} as const;
