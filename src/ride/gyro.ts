/** Tilt steering spike (?gyro=1), plan section 3. tiltSteer is pure; GyroSteer wraps the browser API. */

export interface TiltCfg {
  dead: number;
  full: number;
  minG: number;
}
export const TILT: TiltCfg = { dead: (3 * Math.PI) / 180, full: (25 * Math.PI) / 180, minG: 3 };

const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

/** Steering-wheel angle of the phone in screen axes, from gravity in device axes. NaN when the phone is flat. */
export function tiltAngle(gx: number, gy: number, angleDeg: number, cfg = TILT): number {
  const a = (angleDeg * Math.PI) / 180;
  const sx = gx * Math.cos(a) + gy * Math.sin(a);
  const sy = -gx * Math.sin(a) + gy * Math.cos(a);
  if (Math.hypot(sx, sy) < cfg.minG) return NaN;
  return Math.atan2(sx, -sy);
}

/** Steer -1..1 from a tilt angle relative to the calibrated neutral. */
export function tiltSteer(theta: number, neutral: number, flip = false, cfg = TILT): number {
  const d = wrap(theta - neutral) * (flip ? -1 : 1);
  const m = Math.abs(d);
  if (m < cfg.dead) return 0;
  return Math.sign(d) * Math.min(1, (m - cfg.dead) / (cfg.full - cfg.dead));
}

export type GyroState = 'off' | 'asking' | 'denied' | 'insecure' | 'nosignal' | 'flat' | 'on';

type MotionCtor = { requestPermission?: () => Promise<'granted' | 'denied'> };

export class GyroSteer {
  state: GyroState = 'off';
  private theta = NaN;
  private neutral = NaN;
  private lastT = 0;
  private lastSteer = 0;
  private recal = false;
  onChange: (() => void) | null = null;

  constructor(private readonly flip = false) {
    screen.orientation?.addEventListener('change', () => {
      setTimeout(() => this.calibrate(), 300);
    });
  }

  private set(s: GyroState): void {
    if (s === this.state) return;
    this.state = s;
    this.onChange?.();
  }

  /** Call straight from a click handler: iOS wants requestPermission before any await. */
  enable(): void {
    if (!window.isSecureContext) {
      this.set('insecure');
      return;
    }
    const Ctor = (window as unknown as { DeviceMotionEvent?: MotionCtor }).DeviceMotionEvent;
    if (!Ctor) {
      this.set('nosignal');
      return;
    }
    if (typeof Ctor.requestPermission === 'function') {
      this.set('asking');
      Ctor.requestPermission()
        .then((r) => (r === 'granted' ? this.listen() : this.set('denied')))
        .catch(() => this.set('denied'));
    } else {
      this.listen();
    }
  }

  private listen(): void {
    this.set('asking');
    window.addEventListener('devicemotion', (e) => this.sample(e));
    setTimeout(() => {
      if (this.state === 'asking') this.set('nosignal');
    }, 1000);
  }

  private sample(e: DeviceMotionEvent): void {
    const g = e.accelerationIncludingGravity;
    if (!g || g.x === null || g.y === null) return;
    const angle =
      screen.orientation?.angle ?? (window as unknown as { orientation?: number }).orientation ?? 0;
    const th = tiltAngle(g.x, g.y, angle);
    if (Number.isNaN(th)) {
      this.set('flat');
      return;
    }
    const now = performance.now() / 1000;
    const dt = this.lastT ? Math.min(0.2, now - this.lastT) : 0;
    this.lastT = now;
    if (Number.isNaN(this.theta) || dt === 0) this.theta = th;
    else this.theta += wrap(th - this.theta) * (1 - Math.exp(-dt / 0.08));
    if (Number.isNaN(this.neutral) || this.recal) {
      this.neutral = this.theta;
      this.recal = false;
    }
    this.lastSteer = tiltSteer(this.theta, this.neutral, this.flip);
    this.set('on');
  }

  calibrate(): void {
    this.recal = true;
  }

  /** Steer while live (holds the last value when flat), else null so the stick steers. */
  get steer(): number | null {
    return this.state === 'on' || this.state === 'flat' ? this.lastSteer : null;
  }
}
