import type { RideInput } from './bikeSim';
import { STICK_REACH, followOrigin, pointerRole, stickToInput, type StickOut } from './input';

/**
 * Keyboard plus touch. Left of the split: one floating 2D stick (x steer, up gas, down brake).
 * Right of the split (the rider and the empty side): any finger held down stands on the pegs.
 * Each pointer keeps the role it got where it went down.
 */
export class Controls {
  private keys = new Set<string>();
  private stick: { id: number; ox: number; oy: number } | null = null;
  private stickOut: StickOut = { steer: 0, throttle: 0, brake: 0 };
  private standPtrs = new Set<number>();
  /** Set by the gyro spike: when not null it replaces the stick's horizontal axis. */
  steerOverride: number | null = null;
  /** Fires on any press, used to retry after a fall. */
  onPress: (() => void) | null = null;
  onRestart: (() => void) | null = null;
  onCalibrate: (() => void) | null = null;
  /** First stick use and first stand, for the first-run hint. */
  usedStick = false;
  usedStand = false;

  private readonly stickEl: HTMLElement;
  private readonly knobEl: HTMLElement;
  private readonly gasArc: HTMLElement;
  private readonly brakeArc: HTMLElement;

  constructor(root: HTMLElement) {
    this.stickEl = root.querySelector<HTMLElement>('#r-stick')!;
    this.knobEl = root.querySelector<HTMLElement>('#r-knob')!;
    this.gasArc = root.querySelector<HTMLElement>('#r-stick-gas')!;
    this.brakeArc = root.querySelector<HTMLElement>('#r-stick-brake')!;
    const zone = root.querySelector<HTMLElement>('#r-touch')!;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyR') this.onRestart?.();
      if (e.code === 'KeyC') this.onCalibrate?.();
      this.onPress?.();
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => {
      this.keys.clear();
      this.standPtrs.clear();
      this.endStick();
    });

    zone.addEventListener('pointerdown', (e) => {
      const role = pointerRole(e.clientX, e.clientY, window.innerWidth, window.innerHeight);
      this.onPress?.();
      if (role === 'none') return;
      zone.setPointerCapture(e.pointerId);
      e.preventDefault();
      if (role === 'stand') {
        this.standPtrs.add(e.pointerId);
        this.usedStand = true;
        return;
      }
      if (this.stick) return;
      this.stick = { id: e.pointerId, ox: e.clientX, oy: e.clientY };
      this.placeRing();
      this.stickEl.classList.add('on');
    });
    zone.addEventListener('pointermove', (e) => {
      const t = this.stick;
      if (!t || t.id !== e.pointerId) return;
      [t.ox, t.oy] = followOrigin(t.ox, t.oy, e.clientX, e.clientY);
      this.placeRing();
      const dx = e.clientX - t.ox;
      const dy = e.clientY - t.oy;
      this.stickOut = stickToInput(dx, dy);
      if (this.stickOut.steer !== 0 || this.stickOut.throttle > 0) this.usedStick = true;
      const k = 40 / STICK_REACH;
      const cx = Math.max(-STICK_REACH, Math.min(STICK_REACH, dx)) * k;
      const cy = Math.max(-STICK_REACH, Math.min(STICK_REACH, dy)) * k;
      this.knobEl.style.transform = `translate(${cx}px, ${cy}px)`;
      this.gasArc.style.opacity = String(this.stickOut.throttle);
      this.brakeArc.style.opacity = String(this.stickOut.brake);
    });
    const end = (e: PointerEvent) => {
      this.standPtrs.delete(e.pointerId);
      if (this.stick?.id === e.pointerId) this.endStick();
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }

  private placeRing(): void {
    const t = this.stick!;
    this.stickEl.style.left = `${t.ox}px`;
    this.stickEl.style.top = `${t.oy}px`;
  }

  private endStick(): void {
    this.stick = null;
    this.stickOut = { steer: 0, throttle: 0, brake: 0 };
    this.stickEl.classList.remove('on');
    this.knobEl.style.transform = '';
    this.gasArc.style.opacity = '0';
    this.brakeArc.style.opacity = '0';
  }

  get standing(): boolean {
    return (
      this.standPtrs.size > 0 ||
      this.keys.has('ShiftLeft') ||
      this.keys.has('ShiftRight') ||
      this.keys.has('KeyE')
    );
  }

  read(): RideInput {
    const k = this.keys;
    const kbSteer =
      (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) -
      (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    const kbGas = k.has('KeyW') || k.has('ArrowUp') ? 1 : 0;
    const kbBrake = k.has('KeyS') || k.has('ArrowDown') || k.has('Space') ? 1 : 0;
    if (kbSteer !== 0 || kbGas) this.usedStick = true;
    if (this.standing) this.usedStand = true;
    const s = this.stickOut;
    const steer = this.steerOverride ?? (this.stick ? s.steer : kbSteer);
    return {
      throttle: Math.max(kbGas, s.throttle),
      brake: Math.max(kbBrake, s.brake),
      steer: kbSteer !== 0 ? kbSteer : steer,
      stand: this.standing,
    };
  }
}
