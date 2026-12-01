// Lobby and loading-screen icons (owner rule 2026-11-25: every option reads at a glance).
// Inline SVG symbols, no network, no raster; one sprite, referenced with <use>. Line icons use
// currentColor so a checked (gold) button flips them dark with its text.

const G = '#ffd35a'; // gold = interactive
const T = '#c4553a'; // terracotta = danger

const LINE =
  'fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"';

/** The hero, small, mid-stride: head + limbs as strokes (24x24 space, translated by the caller). */
// currentColor: cream on a plain card, dark on the checked (gold) one.
const RUNNER = `<circle cx="15" cy="4" r="2.4" fill="currentColor"/><path d="M14 7l-3 6 4 3-1 5M11 13l-4 3M13.5 8l4 3 3-1M12.5 9l-4 1" ${LINE}/>`;

const SYMBOLS: Record<string, [string, string]> = {
  // Classic: the hero hangs from a zipline above the rooftops.
  classic: [
    '0 0 48 24',
    `<path d="M0 24v-6l7-5 7 5v6zM30 24v-5l8-6 8 6v5z" fill="${T}"/><path d="M1 2l46 10" stroke="currentColor" stroke-width="1.5"/><g transform="translate(10 4) scale(.7)">${RUNNER}</g>`,
  ],
  // Dragon Chase: the dragon's open jaws right behind the running hero.
  chase: [
    '0 0 48 24',
    `<path d="M1 7q9-6 18 0l8 2-7 3 7 4-8 1q-9 5-18-1z" fill="${T}"/><path d="M4 5l2-4 2 4M10 4l2-4 2 4" fill="${T}"/><circle cx="14" cy="9" r="1.6" fill="${G}"/><path d="M27 19h4M25 14h4" stroke="currentColor" stroke-width="1.5" stroke-linecap="round"/><g transform="translate(26 1)">${RUNNER}</g>`,
  ],
  level: ['0 0 24 24', `<path d="M3 11l9-7 9 7M5 10v10h14V10M10 20v-5h4v5" ${LINE}/>`],
  auto: [
    '0 0 24 24',
    `<rect x="8" y="5" width="8" height="14" rx="1.5" ${LINE}/><path d="M3 10a9 9 0 0 1 6-7M21 14a9 9 0 0 1-6 7M9 3l-1 3M15 21l1-3" ${LINE}/>`,
  ],
  portrait: [
    '0 0 24 24',
    `<rect x="7" y="2" width="10" height="20" rx="2" ${LINE}/><path d="M11 18h2" ${LINE}/>`,
  ],
  landscape: [
    '0 0 24 24',
    `<rect x="2" y="7" width="20" height="10" rx="2" ${LINE}/><path d="M18 11v2" ${LINE}/>`,
  ],
  // Controls: move stick, jump, hook, brake (hold), climb, menu.
  move: [
    '0 0 24 24',
    `<circle cx="12" cy="12" r="10" ${LINE}/><circle cx="12" cy="12" r="3.5" fill="currentColor"/><path d="M12 4l-2 2M12 4l2 2M12 20l-2-2M12 20l2-2M4 12l2-2M4 12l2 2M20 12l-2-2M20 12l-2 2" ${LINE}/>`,
  ],
  jump: ['0 0 24 24', `<path d="M3 22h18M12 17V3M7 8l5-5 5 5M8 22l4-5 4 5" ${LINE}/>`],
  hook: [
    '0 0 24 24',
    `<circle cx="12" cy="4" r="2" ${LINE}/><path d="M12 6v12M5 14q0 7 7 7t7-7M3 16l2-2 2 2M17 16l2-2 2 2" ${LINE}/>`,
  ],
  brake: [
    '0 0 24 24',
    `<circle cx="12" cy="12" r="10" ${LINE}/><circle cx="12" cy="12" r="5" fill="currentColor"/>`,
  ],
  climb: ['0 0 24 24', `<path d="M6 22V2M18 22V2M6 7h12M6 12h12M6 17h12" ${LINE}/>`],
  menu: ['0 0 24 24', `<path d="M4 6h16M4 12h16M4 18h16" ${LINE}/>`],
};

/** One hidden <svg> holding every symbol; append once to the document. */
export function iconSprite(): string {
  let out = '<svg width="0" height="0" style="position:absolute" aria-hidden="true">';
  for (const [id, [vb, body]] of Object.entries(SYMBOLS))
    out += `<symbol id="ic-${id}" viewBox="${vb}">${body}</symbol>`;
  return out + '</svg>';
}

/** An icon from the sprite; `wide` symbols (mode cards) are 2:1. */
export const icon = (id: string, cls = 'ic'): string =>
  SYMBOLS[id] === undefined
    ? ''
    : `<svg class="${cls}" aria-hidden="true" focusable="false"><use href="#ic-${id}"/></svg>`;

/** Graphics tier: 1, 2 or 3 lit bars (Low, Medium, High). */
export const tierIcon = (n: number): string =>
  '<svg class="ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false">' +
  [0, 1, 2]
    .map(
      (i) =>
        `<rect x="${3 + i * 7}" y="${15 - i * 5}" width="4.5" height="${6 + i * 5}" rx="1" fill="currentColor"${i < n ? '' : ' opacity=".3"'}/>`,
    )
    .join('') +
  '</svg>';
