import type { RideInput } from './bikeSim';

/** Keyboard plus touch controls: left side steers (floating stick), right side has GAS and BRAKE. */
export class Controls {
  private keys = new Set<string>();
  private steerTouch: { id: number; ox: number } | null = null;
  private steerVal = 0;
  private gas = new Set<number>();
  private brakeP = new Set<number>();
  /** Fires on any press, used to retry after a fall. */
  onPress: (() => void) | null = null;
  onRestart: (() => void) | null = null;

  private readonly stickEl: HTMLElement;
  private readonly knobEl: HTMLElement;

  constructor(root: HTMLElement) {
    this.stickEl = root.querySelector<HTMLElement>('#r-stick')!;
    this.knobEl = root.querySelector<HTMLElement>('#r-knob')!;
    const gasEl = root.querySelector<HTMLElement>('#r-gas')!;
    const brakeEl = root.querySelector<HTMLElement>('#r-brake')!;
    const zone = root.querySelector<HTMLElement>('#r-steer-zone')!;

    window.addEventListener('keydown', (e) => {
      if (e.repeat) return;
      this.keys.add(e.code);
      if (e.code === 'KeyR') this.onRestart?.();
      this.onPress?.();
      if (e.code.startsWith('Arrow') || e.code === 'Space') e.preventDefault();
    });
    window.addEventListener('keyup', (e) => this.keys.delete(e.code));
    window.addEventListener('blur', () => this.keys.clear());

    const hold = (el: HTMLElement, set: Set<number>) => {
      el.addEventListener('pointerdown', (e) => {
        el.setPointerCapture(e.pointerId);
        set.add(e.pointerId);
        el.classList.add('on');
        this.onPress?.();
        e.preventDefault();
      });
      const up = (e: PointerEvent) => {
        set.delete(e.pointerId);
        if (set.size === 0) el.classList.remove('on');
      };
      el.addEventListener('pointerup', up);
      el.addEventListener('pointercancel', up);
    };
    hold(gasEl, this.gas);
    hold(brakeEl, this.brakeP);

    const reach = 70;
    zone.addEventListener('pointerdown', (e) => {
      if (this.steerTouch) return;
      zone.setPointerCapture(e.pointerId);
      this.steerTouch = { id: e.pointerId, ox: e.clientX };
      this.stickEl.style.left = `${e.clientX}px`;
      this.stickEl.style.top = `${e.clientY}px`;
      this.stickEl.classList.add('on');
      this.onPress?.();
      e.preventDefault();
    });
    zone.addEventListener('pointermove', (e) => {
      const t = this.steerTouch;
      if (!t || t.id !== e.pointerId) return;
      const dx = e.clientX - t.ox;
      this.steerVal = Math.max(-1, Math.min(1, dx / reach));
      this.knobEl.style.transform = `translateX(${this.steerVal * 40}px)`;
    });
    const end = (e: PointerEvent) => {
      if (this.steerTouch?.id !== e.pointerId) return;
      this.steerTouch = null;
      this.steerVal = 0;
      this.stickEl.classList.remove('on');
      this.knobEl.style.transform = '';
    };
    zone.addEventListener('pointerup', end);
    zone.addEventListener('pointercancel', end);
  }

  read(): RideInput {
    const k = this.keys;
    const kb =
      (k.has('KeyD') || k.has('ArrowRight') ? 1 : 0) -
      (k.has('KeyA') || k.has('ArrowLeft') ? 1 : 0);
    const throttle = k.has('KeyW') || k.has('ArrowUp') || this.gas.size > 0 ? 1 : 0;
    const brake =
      k.has('KeyS') || k.has('ArrowDown') || k.has('Space') || this.brakeP.size > 0 ? 1 : 0;
    return { throttle, brake, steer: this.steerTouch ? this.steerVal : kb };
  }
}
