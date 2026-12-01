// Lobby icons (T391, owner rule 2026-11-25: every lobby option carries an icon). Inline SVG strings only:
// no images, no network, no deps. 24x24 grid, thick rounded strokes so they read at 20-28px.
// Colours: the main stroke is currentColor (cream on the dark pill, dark brown when the pill is checked);
// class "g" = gold (interactive: hooks, keys, taps), class "t" = terracotta (danger: dragon, fire),
// class "c" = cream (safe: ground, houses). lobby.css sets those strokes/fills.

export type IconName =
  | 'mode-classic'
  | 'mode-chase'
  | 'mode-other'
  | 'lvl-home'
  | 'lvl-hay'
  | 'lvl-descent'
  | 'lvl-valley'
  | 'lvl-street'
  | 'lvl-nagarkot'
  | 'lvl-village'
  | 'lvl-builder'
  | 'lvl-mine'
  | 'lvl-other'
  | 'gfx-low'
  | 'gfx-medium'
  | 'gfx-high'
  | 'or-auto'
  | 'or-landscape'
  | 'or-portrait'
  | 'key-move'
  | 'key-hook'
  | 'key-brake'
  | 'key-climb'
  | 'key-jump'
  | 'key-menu'
  | 'touch-move'
  | 'touch-aim'
  | 'touch-jump'
  | 'touch-hold'
  | 'hint-rotate';

const BODY: Record<IconName, string> = {
  // Classic: the hero hanging from a hook on a zipline rope
  'mode-classic':
    '<path class="g" d="M2 5 L22 12"/><path d="M11 8.2 L11 11"/><circle class="c" cx="11" cy="13" r="1.6"/><path d="M11 14.6 L11 18.5 M11 18.5 L9 21.5 M11 18.5 L13 21.5 M8.5 12 L11 11 L13.5 12"/>',
  // Dragon Chase: a terracotta dragon head breathing at a running hero
  'mode-chase':
    '<path class="t" d="M2 9 Q5 5 9 7 L11 9 L8 10 L11 11.5 L8 13 Q4 15 2 12"/><circle class="t f" cx="6" cy="8.6" r="0.6"/><path class="t" d="M12 9.5 L14 10.3 M12 11.2 L14.2 12"/><circle cx="19" cy="5.5" r="1.6"/><path d="M19 7.5 L18 12.5 L20.5 15.5 M18 12.5 L15.5 16 M16 9.5 L19 8.5 L21.5 10.5"/><path class="c" d="M2 20 L22 20"/>',
  'mode-other':
    '<path class="g" d="M12 3 L14.6 9 L21 9.5 L16 13.6 L17.6 20 L12 16.5 L6.4 20 L8 13.6 L3 9.5 L9.4 9Z"/>',
  // Nagarkot Home: a Newari house with a tiered roof
  'lvl-home':
    '<path class="t" d="M3 11 L12 4 L21 11Z"/><path class="t" d="M8 6.5 L12 3 L16 6.5"/><path class="c" d="M5 11 L5 21 L19 21 L19 11"/><path class="g" d="M10 21 L10 16 L14 16 L14 21"/>',
  // Hay Run: a round hay bale with its spiral
  'lvl-hay':
    '<circle class="g" cx="12" cy="12" r="8.5"/><path class="g" d="M12 12 m-1 0 a1 1 0 1 1 2 0 a3 3 0 1 1 -5 -1 a5 5 0 1 1 9 2"/><path class="c" d="M2 21 L22 21"/>',
  // Descent: rooftops stepping down with an arrow
  'lvl-descent':
    '<path class="c" d="M2 6 L7 6 L7 11 L12 11 L12 16 L17 16 L17 21 L22 21"/><path class="g" d="M5 3 L19 15 M19 15 L19 10.5 M19 15 L14.5 15"/>',
  // Valley Run: two hills and a valley path
  'lvl-valley':
    '<path class="c" d="M2 19 L8 7 L12 15 L16 7 L22 19Z"/><path class="g" d="M12 15 L12 21"/>',
  // Home Street: a row of three houses
  'lvl-street':
    '<path class="c" d="M2 21 L22 21"/><path class="t" d="M3 12 L6 9 L9 12 M9 10 L12 6 L15 10 M15 12 L18 9 L21 12"/><path class="c" d="M4 12 L4 21 M8 12 L8 21 M10 10 L10 21 M14 10 L14 21 M16 12 L16 21 M20 12 L20 21"/>',
  // Nagarkot Run: mountain peak with sun
  'lvl-nagarkot':
    '<path class="c" d="M2 20 L9 7 L13 13 L16 9 L22 20Z"/><path class="c" d="M7 10.5 L9 9.5 L11 10.5"/><circle class="g" cx="18" cy="4.5" r="2"/>',
  // Cloud Village: a cloud over a house
  'lvl-village':
    '<path class="c" d="M5 10 A3 3 0 0 1 7 4.5 A4 4 0 0 1 14.5 4 A3 3 0 0 1 19 9.5 Z"/><path class="t" d="M7 16 L12 12 L17 16"/><path class="c" d="M8.5 16 L8.5 21 L15.5 21 L15.5 16"/>',
  // Builder levels: stacked blocks
  'lvl-builder':
    '<rect class="c" x="3" y="13" width="8" height="8" rx="1.5"/><rect class="c" x="13" y="13" width="8" height="8" rx="1.5"/><rect class="g" x="8" y="3" width="8" height="8" rx="1.5"/>',
  // My level: a pencil drawing a line
  'lvl-mine': '<path class="g" d="M15 4 L20 9 L9 20 L4 20 L4 15Z"/><path d="M13 6 L18 11"/>',
  'lvl-other':
    '<path class="c" d="M5 21 L5 3"/><path class="g" d="M5 4 L18 4 L15 8 L18 12 L5 12"/>',
  // Graphics: rising bars, filled up to the tier
  'gfx-low': '<path class="g" d="M5 20 L5 15"/><path class="dim" d="M12 20 L12 10 M19 20 L19 4"/>',
  'gfx-medium':
    '<path class="g" d="M5 20 L5 15 M12 20 L12 10"/><path class="dim" d="M19 20 L19 4"/>',
  'gfx-high': '<path class="g" d="M5 20 L5 15 M12 20 L12 10 M19 20 L19 4"/>',
  // Screen: phone glyphs
  'or-auto':
    '<rect x="8" y="5" width="8" height="14" rx="2"/><path class="g" d="M4 8 A9 9 0 0 1 9 2.6 M9 2.6 L6.2 2.4 M20 16 A9 9 0 0 1 15 21.4 M15 21.4 L17.8 21.6"/>',
  'or-landscape':
    '<rect x="2.5" y="6.5" width="19" height="11" rx="2.5"/><path class="g" d="M18.5 10.5 L18.5 13.5"/>',
  'or-portrait':
    '<rect x="6.5" y="2.5" width="11" height="19" rx="2.5"/><path class="g" d="M10.5 18.5 L13.5 18.5"/>',
  // Desktop controls: the keys / mouse themselves
  'key-move':
    '<rect class="g" x="9" y="3" width="6" height="6" rx="1.5"/><rect class="g" x="2" y="11" width="6" height="6" rx="1.5"/><rect class="g" x="9" y="11" width="6" height="6" rx="1.5"/><rect class="g" x="16" y="11" width="6" height="6" rx="1.5"/><path class="c" d="M12 21 L12 19"/>',
  'key-hook':
    '<rect x="6" y="3" width="12" height="18" rx="6"/><path d="M12 3 L12 10 M6 10 L18 10"/><path class="g f" d="M7 9.5 L7 8 A5 5 0 0 1 11.5 3.6 L11.5 9.5Z"/>',
  'key-brake':
    '<rect class="g" x="4" y="9" width="11" height="11" rx="2"/><path class="g" d="M7.5 17 L7.5 12 L10 12 A1.5 1.5 0 0 1 10 15 L7.5 15 M10 15 L12 17"/><path class="t" d="M18 4 L18 12 M15.5 9.5 L18 12 L20.5 9.5"/>',
  'key-climb':
    '<path class="c" d="M2 10 L13 10 L13 21"/><path class="g" d="M18 21 L18 5 M15 8 L18 5 L21 8"/><rect class="g" x="3" y="13" width="7" height="7" rx="1.5"/>',
  'key-jump':
    '<rect class="g" x="2" y="14" width="20" height="7" rx="2"/><path d="M12 11 L12 3 M8.5 6.5 L12 3 L15.5 6.5"/>',
  'key-menu':
    '<rect class="g" x="3" y="5" width="18" height="14" rx="2.5"/><path d="M7 9 L17 9 M7 12 L17 12 M7 15 L17 15"/>',
  // Touch controls: the gesture
  'touch-move':
    '<circle cx="12" cy="12" r="9"/><circle class="g f" cx="14.5" cy="10" r="3.2"/><path class="c" d="M12 1.5 L12 3.5 M12 20.5 L12 22.5 M1.5 12 L3.5 12 M20.5 12 L22.5 12"/>',
  'touch-aim':
    '<circle class="g" cx="12" cy="12" r="7"/><circle class="g f" cx="12" cy="12" r="2"/><path d="M12 2 L12 5 M12 19 L12 22 M2 12 L5 12 M19 12 L22 12"/>',
  'touch-jump':
    '<circle class="g" cx="12" cy="13" r="8"/><path d="M12 17 L12 9 M8.5 12.5 L12 9 L15.5 12.5"/><path class="c" d="M4 3 L6 5 M20 3 L18 5"/>',
  'touch-hold':
    '<circle class="g" cx="12" cy="12" r="9" stroke-dasharray="40 17"/><circle class="g f" cx="12" cy="12" r="4.5"/>',
  'hint-rotate':
    '<rect x="3" y="7" width="7" height="12" rx="1.8"/><rect x="12" y="11" width="10" height="7" rx="1.8"/><path class="g" d="M9 4 A6 6 0 0 1 18 7 M18 7 L18 4 M18 7 L15 7"/>',
};

export function icon(name: IconName): string {
  return `<svg class="ico" viewBox="0 0 24 24" aria-hidden="true" focusable="false">${BODY[name]}</svg>`;
}

export function iconNames(): IconName[] {
  return Object.keys(BODY) as IconName[];
}

export function iconBody(name: IconName): string {
  return BODY[name];
}

const MODE_ICON: Record<string, IconName> = { classic: 'mode-classic', chase: 'mode-chase' };
export function modeIcon(id: string): IconName {
  return MODE_ICON[id] ?? 'mode-other';
}

const LEVEL_ICON: Record<string, IconName> = {
  'nagarkot-home': 'lvl-home',
  'hay-run': 'lvl-hay',
  l1: 'lvl-descent',
  'valley-1': 'lvl-valley',
  'home-street': 'lvl-street',
  nagarkot: 'lvl-nagarkot',
  village: 'lvl-village',
};
export function levelIcon(id: string, builder?: string): IconName {
  if (builder === 'local') return 'lvl-mine';
  if (builder !== undefined) return 'lvl-builder';
  return LEVEL_ICON[id] ?? 'lvl-other';
}
