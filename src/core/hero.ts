// Hero state (M1-T06). Portable: plain fields, int enums, no allocation in step.
import { Hook, copyHook, newHook } from './hook';

export const HERO_GROUNDED = 0;
export const HERO_AIRBORNE = 1;
export const HERO_DEAD = 2;
export const HERO_ATTACHED = 3; // riding the rope
export const HERO_HANGING = 4; // clinging at a wall / rope end
export const HERO_VAULT = 5; // vaulting an obstacle (ADR 0013)

// deadCause
export const DEAD_NONE = 0;
export const DEAD_FELL = 1; // kill plane
export const DEAD_WALL = 2; // wall impact above vCling
export const DEAD_HARD_LANDING = 3;
export const DEAD_HAZARD = 4;
export const DEAD_HOMEOWNER = 8; // groundKills level: road or ground touched, the homeowner catches the hero

// eventBits: set during a step, cleared at the start of the next one.
export const HERO_EV_HOOKED = 1; // hook fired and found an anchor
export const HERO_EV_RELEASED = 2;
export const HERO_EV_LANDED = 4;
export const HERO_EV_ROLLED = 8; // landed with a roll (also sets LANDED)
export const HERO_EV_CLING = 16;
export const HERO_EV_DIED = 32;
export const HERO_EV_PERFECT = 64; // JUMP released inside the timed window (speed boost)
// Strategy maze events (ADR 0011).
export const HERO_EV_BOUNCE = 128; // landed on a trampoline and left the roof again
export const HERO_EV_CUSHION = 256; // landed on a cushion (absorbed, briefly locked)
export const HERO_EV_GRAB = 512; // caught a ledge in the air (also sets HANGING)
export const HERO_EV_VAULT = 2048; // auto-vault started (ADR 0013)
export const HERO_EV_SLIDE = 4096; // landing slide started (ADR 0013)
export const HERO_EV_MANTLE = 1024; // climbed onto the held ledge

// Conventions: yaw 0 faces +z; forward = (sin yaw, cos yaw) in (x, z);
// right = (cos yaw, -sin yaw). Positive moveY = forward, positive moveX = right.
export class HeroState {
  px = 0;
  py = 0; // feet
  pz = 0;
  vx = 0;
  vy = 0;
  vz = 0;
  yaw = 0; // body facing, radians
  camYaw = 0; // radians
  camPitch = 0; // radians
  grounded = 0; // 0 or 1
  dead = 0; // 0 or 1
  mode = HERO_AIRBORNE;
  hook: Hook = newHook();
  rollT = 0; // seconds of roll left
  landLockT = 0; // reserved: seconds of landing lock (time-cost landings)
  chainT = 0; // seconds left in the post-landing chain window
  sprintM = 0; // metres run at >= 0.98 x run on the ground without a stop (ADR 0018)
  deadCause = 0;
  eventBits = 0;
  hookCd = 0; // seconds until the hook may fire again
  hookIntentT = 0; // seconds a missed hook press stays armed (fires once an anchor is valid)
  runOut = 0; // 1 while the rope pulls the hero off the launch surface
  launchY = 0; // feet height of the launch surface during run-out
  perfect = 0; // 1 after a timed release: the next landing may carry perfectBoost above carryCap
  // Ledge held while HANGING (ADR 0011): hasLedge 1 when a mantle target exists.
  hasLedge = 0;
  hangLedgeY = 0; // top of the held solid (feet height after a mantle)
  hangNx = 0; // wall normal (points from the wall toward the hero), xz only
  hangNz = 0;
  hangWall = 0; // wall face coordinate along the normal axis (x when hangNx != 0, else z)
  climbT = 0; // seconds CLIMB has been held while hanging
  bounceAir = 0; // 1 from a trampoline bounce until the next landing or hook attach: stick steers in the air
  // Parkour (ADR 0013, world.parkour === 1 only): auto-vault path and landing slide.
  vaultT = 0; // seconds into the vault
  vaultX0 = 0;
  vaultY0 = 0;
  vaultZ0 = 0;
  vaultX1 = 0;
  vaultY1 = 0;
  vaultZ1 = 0;
  vaultOnto = 0; // 1: ends grounded on top of the obstacle, 0: ends airborne past it
  vaultVx = 0; // velocity handed back when the vault ends
  vaultVz = 0;
  slideT = 0; // seconds of landing slide left (grounded sub-state, not a mode)
  // Hillside ground (cfg.hazard): standing on a hazard volume's top instead of dying on it.
  hill = 0; // 1 while the support is the hillside, not a solid: walk speed capped, no sprint
  hillClimb = 0; // 1 while climbing a house wall from the hillside (HANGING, feet rising)
  hillClimbT = 0; // seconds the stick has been held into a wall on the hillside
}

export function newHeroState(): HeroState {
  return new HeroState();
}

export function copyHeroState(dst: HeroState, src: HeroState): void {
  dst.px = src.px;
  dst.py = src.py;
  dst.pz = src.pz;
  dst.vx = src.vx;
  dst.vy = src.vy;
  dst.vz = src.vz;
  dst.yaw = src.yaw;
  dst.camYaw = src.camYaw;
  dst.camPitch = src.camPitch;
  dst.grounded = src.grounded;
  dst.dead = src.dead;
  dst.mode = src.mode;
  copyHook(dst.hook, src.hook);
  dst.rollT = src.rollT;
  dst.landLockT = src.landLockT;
  dst.chainT = src.chainT;
  dst.sprintM = src.sprintM;
  dst.deadCause = src.deadCause;
  dst.eventBits = src.eventBits;
  dst.hookCd = src.hookCd;
  dst.hookIntentT = src.hookIntentT;
  dst.runOut = src.runOut;
  dst.launchY = src.launchY;
  dst.perfect = src.perfect;
  dst.hasLedge = src.hasLedge;
  dst.hangLedgeY = src.hangLedgeY;
  dst.hangNx = src.hangNx;
  dst.hangNz = src.hangNz;
  dst.hangWall = src.hangWall;
  dst.climbT = src.climbT;
  dst.bounceAir = src.bounceAir;
  dst.vaultT = src.vaultT;
  dst.vaultX0 = src.vaultX0;
  dst.vaultY0 = src.vaultY0;
  dst.vaultZ0 = src.vaultZ0;
  dst.vaultX1 = src.vaultX1;
  dst.vaultY1 = src.vaultY1;
  dst.vaultZ1 = src.vaultZ1;
  dst.vaultOnto = src.vaultOnto;
  dst.vaultVx = src.vaultVx;
  dst.vaultVz = src.vaultVz;
  dst.slideT = src.slideT;
  dst.hill = src.hill;
  dst.hillClimb = src.hillClimb;
  dst.hillClimbT = src.hillClimbT;
}
