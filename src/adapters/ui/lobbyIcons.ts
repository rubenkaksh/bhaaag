// Lobby and loading-screen icons (owner rule 2026-11-25: every option reads at a glance).
// Flux-generated glossy 3D icons (owner 2026-12-02: the hand-drawn SVG sprite was "slop"), 128 px WebP
// in public/assets/lobby/icons, loaded lazily as plain <img> so the initial JS chunk does not grow.

const IDS = [
  'classic',
  'chase',
  'lvl-home',
  'lvl-hay',
  'lvl-descent',
  'lvl-valley',
  'lvl-street',
  'lvl-nagarkot',
  'lvl-village',
  'lvl-builder',
  'lvl-mine',
  'level',
  'auto',
  'portrait',
  'landscape',
  'move',
  'jump',
  'hook',
  'brake',
  'climb',
  'menu',
  'tier-1',
  'tier-2',
  'tier-3',
] as const;
const KNOWN: ReadonlySet<string> = new Set(IDS);

const src = (id: string): string => `${import.meta.env.BASE_URL}assets/lobby/icons/${id}.webp`;

/** An icon image; decorative (the button carries the aria-label). Mode cards pass `ic-mode`. */
export const icon = (id: string, cls = 'ic'): string =>
  KNOWN.has(id)
    ? `<img class="${cls}" src="${src(id)}" alt="" aria-hidden="true" width="128" height="128" decoding="async" draggable="false">`
    : '';

/** Graphics tier: 1, 2 or 3 (Low, Medium, High) medal. */
export const tierIcon = (n: number): string => icon(`tier-${Math.min(3, Math.max(1, n))}`);

const LEVEL_ICON: Record<string, string> = {
  'nagarkot-home': 'lvl-home',
  // v2 shares the home picture until it has its own Flux icon (queued); the lobby label tells them apart.
  'nagarkot-home-v2': 'lvl-home',
  'hay-run': 'lvl-hay',
  l1: 'lvl-descent',
  'valley-1': 'lvl-valley',
  'home-street': 'lvl-street',
  nagarkot: 'lvl-nagarkot',
  village: 'lvl-village',
};
/** The sprite id for a Classic level: its own picture, a pencil for My level, blocks for builder levels. */
export function levelIcon(id: string, builder?: string): string {
  if (builder === 'local') return 'lvl-mine';
  if (builder !== undefined) return 'lvl-builder';
  return LEVEL_ICON[id] ?? 'level';
}

/** Icon ids, for tests. */
export const iconIds = (): string[] => [...IDS];
