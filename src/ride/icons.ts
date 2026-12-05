/** Inline SVG icons for every ride UI state (plan section 4). Palette: gold, terracotta, cream, ink. */
export const GOLD = '#f2c230';
export const TERRA = '#c4553a';
export const CREAM = '#f6e7c8';
export const INK = '#2a1d14';

const svg = (body: string, extra = '') =>
  `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 48 48" fill="none" stroke-linecap="round" stroke-linejoin="round"${extra}>${body}</svg>`;
const wheels = `<circle cx="11" cy="38" r="6" stroke="${CREAM}" stroke-width="3"/><circle cx="37" cy="38" r="6" stroke="${CREAM}" stroke-width="3"/><path d="M11 38 L20 28 H30 L37 38" stroke="${CREAM}" stroke-width="3"/>`;
const phone = (t = '') =>
  `<rect x="15" y="6" width="18" height="34" rx="3" stroke="currentColor" stroke-width="3"${t}/><path d="M22 35h4" stroke="currentColor" stroke-width="3"/>`;

export const ICONS = {
  seated: svg(
    `${wheels}<circle cx="24" cy="9" r="4" fill="${GOLD}"/><path d="M24 13 L22 22 L28 26 M22 22 L18 28 H26" stroke="${GOLD}" stroke-width="3.5"/><path d="M24 15 L31 19" stroke="${GOLD}" stroke-width="3"/>`,
  ),
  standing: svg(
    `${wheels}<circle cx="27" cy="5" r="4" fill="${GOLD}"/><path d="M27 9 L24 18 L20 30 M24 18 L28 30" stroke="${GOLD}" stroke-width="3.5"/><path d="M26 11 L33 17" stroke="${GOLD}" stroke-width="3"/>`,
  ),
  dab: svg(
    `<path d="M16 6 V30 H8 Q6 30 6 34 V40 H34 V34 Q34 30 28 28 L26 6 Z" fill="${CREAM}" stroke="${INK}" stroke-width="2.5"/><path d="M4 44 H44" stroke="${GOLD}" stroke-width="3"/>`,
  ),
  wobble: svg(
    `<path d="M6 24 L12 16 L18 32 L24 16 L30 32 L36 16 L42 24" stroke="${TERRA}" stroke-width="4"/><path d="M8 10 H40" stroke="${CREAM}" stroke-width="4"/><circle cx="8" cy="10" r="3" fill="${CREAM}"/><circle cx="40" cy="10" r="3" fill="${CREAM}"/>`,
  ),
  catchLeft: svg(`<path d="M30 10 L14 24 L30 38" stroke="${GOLD}" stroke-width="6"/>`),
  catchRight: svg(`<path d="M18 10 L34 24 L18 38" stroke="${GOLD}" stroke-width="6"/>`),
  crashSlip: svg(
    `<path d="M6 40 Q20 34 42 38 M6 32 Q20 26 40 30" stroke="${INK}" stroke-width="3.5"/><circle cx="34" cy="16" r="7" stroke="${TERRA}" stroke-width="3.5"/><path d="M8 18 L22 14" stroke="${TERRA}" stroke-width="3.5"/>`,
  ),
  crashTipped: svg(
    `<circle cx="12" cy="30" r="7" stroke="${CREAM}" stroke-width="3"/><circle cx="36" cy="30" r="7" stroke="${CREAM}" stroke-width="3" transform="rotate(0)"/><path d="M4 42 H44" stroke="${TERRA}" stroke-width="4"/><path d="M12 30 L36 30" stroke="${TERRA}" stroke-width="4"/><path d="M22 18 L26 10 M26 18 L22 10" stroke="${GOLD}" stroke-width="3"/>`,
  ),
  crashThrown: svg(
    `${wheels}<circle cx="38" cy="8" r="4" fill="${TERRA}"/><path d="M36 12 L30 18 M38 12 L44 18" stroke="${TERRA}" stroke-width="3.5"/><path d="M22 20 Q28 6 34 8" stroke="${GOLD}" stroke-width="2.5" stroke-dasharray="3 3"/>`,
  ),
  crashEdge: svg(
    `<path d="M4 14 H24 L24 46" stroke="${CREAM}" stroke-width="4"/><path d="M24 22 L30 30 L26 38 L32 46" stroke="${INK}" stroke-width="3"/><circle cx="36" cy="16" r="5" stroke="${TERRA}" stroke-width="3"/><path d="M36 22 V34 M31 29 L36 34 L41 29" stroke="${TERRA}" stroke-width="3.5"/>`,
  ),
  surfaceDirt: svg(
    `<path d="M4 34 Q24 22 44 34 V42 H4 Z" fill="#b8793f"/><path d="M10 30 Q24 24 38 30" stroke="${CREAM}" stroke-width="2.5"/>`,
  ),
  surfaceGravel: svg(
    `<circle cx="12" cy="34" r="4" fill="#b5ab9c"/><circle cx="22" cy="38" r="3" fill="#b5ab9c"/><circle cx="31" cy="33" r="4.5" fill="#b5ab9c"/><circle cx="39" cy="39" r="3" fill="#b5ab9c"/><circle cx="17" cy="27" r="2.5" fill="#b5ab9c"/><path d="M4 44 H44" stroke="${CREAM}" stroke-width="2"/>`,
  ),
  surfaceRock: svg(
    `<path d="M4 42 L12 22 L24 28 L32 14 L44 42 Z" fill="#6f7078" stroke="${CREAM}" stroke-width="2.5"/><path d="M14 36 L30 30" stroke="${CREAM}" stroke-width="2"/>`,
  ),
  surfaceMud: svg(
    `<path d="M4 34 Q14 28 24 34 T44 34 V42 H4 Z" fill="#5a3d28"/><circle cx="16" cy="22" r="3" fill="#5a3d28"/><circle cx="30" cy="18" r="2.5" fill="#5a3d28"/>`,
  ),
  surfaceGrass: svg(
    `<path d="M8 42 L12 24 M16 42 L18 18 M24 42 L24 22 M32 42 L30 16 M40 42 L36 24" stroke="#8a8f3c" stroke-width="3.5"/><path d="M4 44 H44" stroke="${TERRA}" stroke-width="2"/>`,
  ),
  gyroEnable: svg(
    `${phone()}<path d="M6 16 Q4 24 6 32 M42 16 Q44 24 42 32" stroke="${GOLD}" stroke-width="3"/>`,
    ` style="color:${GOLD}"`,
  ),
  gyroOn: svg(
    `${phone(` fill="${GOLD}33"`)}<path d="M8 20 L4 24 L8 28 M40 20 L44 24 L40 28" stroke="${GOLD}" stroke-width="3"/>`,
    ` style="color:${GOLD}"`,
  ),
  gyroOff: svg(
    `${phone()}<path d="M6 42 L42 6" stroke="${TERRA}" stroke-width="3.5"/>`,
    ` style="color:${CREAM};opacity:.6"`,
  ),
  gyroInsecure: svg(
    `${phone()}<rect x="18" y="20" width="12" height="10" rx="2" fill="${TERRA}"/><path d="M20 20 V16 Q24 11 28 16 V20" stroke="${TERRA}" stroke-width="2.5"/>`,
    ` style="color:${CREAM}"`,
  ),
  gyroDenied: svg(
    `${phone()}<path d="M18 16 L30 28 M30 16 L18 28" stroke="${TERRA}" stroke-width="3.5"/>`,
    ` style="color:${CREAM}"`,
  ),
  gyroNoSignal: svg(
    `${phone()}<path d="M20 18 Q24 12 28 18 M24 22 V26 M24 30 V30.5" stroke="${TERRA}" stroke-width="3"/>`,
    ` style="color:${CREAM}"`,
  ),
  gyroFlat: svg(
    `<rect x="6" y="30" width="36" height="10" rx="3" stroke="${CREAM}" stroke-width="3"/><path d="M24 26 V8 M17 15 L24 8 L31 15" stroke="${GOLD}" stroke-width="3.5"/>`,
  ),
  calibrate: svg(
    `${phone()}<circle cx="24" cy="22" r="6" stroke="${GOLD}" stroke-width="2.5"/><path d="M24 12 V16 M24 28 V32 M14 22 H18 M30 22 H34" stroke="${GOLD}" stroke-width="2.5"/>`,
    ` style="color:${CREAM}"`,
  ),
  stick: svg(
    `<circle cx="24" cy="24" r="18" stroke="${CREAM}" stroke-width="3"/><circle cx="24" cy="24" r="7" fill="${CREAM}"/><path d="M24 4 L20 9 H28 Z" fill="${GOLD}"/><path d="M24 44 L20 39 H28 Z" fill="${TERRA}"/><path d="M4 24 L9 20 V28 Z M44 24 L39 20 V28 Z" fill="${CREAM}"/>`,
  ),
  holdRider: svg(
    `<circle cx="24" cy="24" r="19" stroke="${GOLD}" stroke-width="2.5" stroke-dasharray="4 4"/><path d="M22 40 V22 Q22 18 25 18 Q28 18 28 22 V30 L33 31 Q36 32 35 36 L33 44" stroke="${CREAM}" stroke-width="3"/><circle cx="25" cy="10" r="3" fill="${GOLD}"/>`,
  ),
} as const;

export type IconName = keyof typeof ICONS;
