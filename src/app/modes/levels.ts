// Two public modes (ADR 0016): Classic (finite levels) and Dragon Chase (endless). A Classic level is
// data; `playKey` maps (mode, level) to the internal GameMode that selects tuning, best key and HUD flags.
import { GRAPH_INFO as GRAPH_LEVELS } from '../../content/graph/info';
import { LIBRARY_PREFIX, visibleLibrary } from '../../content/builder/library';
import type { LibraryMeta } from '../../content/builder/library';
import { shippedBuilderMeta } from '../../content/builder/shippedMeta';
import type { GameMode } from './mode';

/** A lobby mode id; the set of valid ids lives in the registry (registry.ts, ADR 0017). */
export type Mode = string;
const DEFAULT_MODE_IDS: readonly string[] = ['classic', 'chase'];

export interface LevelEntry {
  id: string;
  label: string;
  key: GameMode;
  /** 'local' = the builder's last Play level (localStorage), 'shipped' = content/builders file. */
  builder?: 'local' | 'shipped' | 'library';
  /** Kept playable (URLs, playKey) but left out of the lobby's level row (owner D2, 2026-11-30). */
  hidden?: boolean;
}

export const LOCAL_BUILDER_ID = 'builder';
export const DEFAULT_LEVEL = 'nagarkot-home';

/**
 * The one flag (T340, ADR 0016): false = Classic shows only `nagarkot-home`; true re-enables the hidden
 * legacy levels (l1, graph levels, nagarkot, village, builder levels). Nothing is deleted. With the flag
 * off, old `?mode=g:...` / `?level=` URLs and saved choices fall back to the default level.
 */
export const SHOW_LEGACY_LEVELS = false;

const HOME_LEVEL: LevelEntry = { id: DEFAULT_LEVEL, label: 'Nagarkot Home', key: 'home' };

/** v2 (2026-12-12): ~30 houses, roads lethal, own board and best time. `DEFAULT_LEVEL` flips only after the owner finishes it three times on a phone. */
export const HOME_V2_ID = 'nagarkot-home-v2';
const HOME_V2_LEVEL: LevelEntry = { id: HOME_V2_ID, label: 'Nagarkot Home v2', key: 'home2' };

/** Hay Run (2026-11-20): hidden from the lobby by owner decision D2 (2026-11-30); `?level=hay-run` still plays it. */
const HAY_LEVEL: LevelEntry = { id: 'hay-run', label: 'Hay Run', key: 'g:hay-run', hidden: true };

const LEGACY_LEVELS: readonly LevelEntry[] = [
  { id: 'l1', label: 'Descent', key: 'classic' },
  ...GRAPH_LEVELS.filter((g) => g.id !== HAY_LEVEL.id).map((g): LevelEntry => ({
    id: g.id,
    label: g.label,
    key: `g:${g.id}`,
  })),
  { id: 'nagarkot', label: 'Nagarkot Run', key: 'strategy' },
  { id: 'village', label: 'Cloud Village', key: 'village' },
];

/** Classic's levels: the default level, then (flag on) the legacy ones, shipped builder levels and the local builder level when present. */
export function classicLevels(
  hasLocalBuilder = false,
  showLegacy: boolean = SHOW_LEGACY_LEVELS,
  library: readonly LibraryMeta[] = visibleLibrary(),
): LevelEntry[] {
  // Saved builder levels flagged visible are listed whatever the legacy flag says.
  const saved = library.map((b): LevelEntry => ({
    id: LIBRARY_PREFIX + b.id,
    label: b.name,
    key: 'strategy',
    builder: 'library',
  }));
  // Shipped builder levels (content/builders) reach the phone whatever the legacy flag says, after Hay Run.
  const shipped = shippedBuilderMeta().map((b): LevelEntry => ({
    id: 'b:' + b.id,
    label: b.name,
    key: 'strategy',
    builder: 'shipped',
  }));
  if (!showLegacy) return [HOME_LEVEL, HOME_V2_LEVEL, HAY_LEVEL, ...shipped, ...saved];
  const out: LevelEntry[] = [HOME_LEVEL, HOME_V2_LEVEL, HAY_LEVEL, ...LEGACY_LEVELS, ...shipped];
  if (hasLocalBuilder) {
    out.push({ id: LOCAL_BUILDER_ID, label: 'My level', key: 'strategy', builder: 'local' });
  }
  return [...out, ...saved];
}

/** The levels the lobby lists: every entry not flagged `hidden`. */
export const lobbyLevels = (levels: readonly LevelEntry[]): LevelEntry[] =>
  levels.filter((l) => l.hidden !== true);

export interface Selection {
  mode: Mode;
  level: string;
}

export function playKey(
  sel: Selection,
  levels: readonly LevelEntry[] = classicLevels(true),
): GameMode {
  if (sel.mode === 'chase') return 'chase';
  return (levels.find((l) => l.id === sel.level) ?? levels[0]).key;
}

/**
 * The online board a Classic run posts to: the level id, so every Classic level has its own board. Other modes
 * (Chase) have their own board elsewhere; local and library builder levels live on one device, so they post nothing.
 */
export function classicBoardLevel(
  sel: Selection,
  levels: readonly LevelEntry[] = classicLevels(true),
): string | undefined {
  if (sel.mode !== 'classic') return undefined;
  const e = levels.find((l) => l.id === sel.level) ?? levels[0];
  if (e === undefined || e.builder === 'local' || e.builder === 'library') return undefined;
  return e.id;
}

/** Old `?mode=` values (strategy, village, g:<id>) are a Classic level now. */
export function legacyLevel(modeParam: string | null): string | null {
  if (modeParam === null) return null;
  if (modeParam === 'strategy') return 'nagarkot';
  if (modeParam === 'village') return 'village';
  if (modeParam.startsWith('g:')) return modeParam.slice(2);
  return null;
}

export const LEVEL_KEY = 'zt.level';
export const MODE_STORE_KEY = 'zt.mode2';
type Store = Pick<Storage, 'getItem' | 'setItem'>;

function defaultStore(): Store | undefined {
  try {
    return typeof localStorage === 'undefined' ? undefined : localStorage;
  } catch {
    return undefined;
  }
}

/** URL (?mode, ?level) beats the saved choice, which beats Classic / the default level. */
export function loadSelection(
  q: URLSearchParams,
  levels: readonly LevelEntry[],
  store: Store | undefined = defaultStore(),
  modeIds: readonly string[] = DEFAULT_MODE_IDS,
): Selection {
  const get = (k: string): string | null => {
    try {
      return store?.getItem(k) ?? null;
    } catch {
      return null;
    }
  };
  const known = (id: string | null): id is string => id !== null && levels.some((l) => l.id === id);
  // A hidden level resolves from the URL only; a saved pick of it falls back to the default level.
  const listed = (id: string | null): id is string =>
    id !== null && levels.some((l) => l.id === id && l.hidden !== true);
  const m = q.get('mode');
  const legacy = legacyLevel(m);
  const saved = get(MODE_STORE_KEY);
  const mode: Mode =
    m !== null && modeIds.includes(m)
      ? m
      : legacy !== null
        ? 'classic'
        : saved !== null && modeIds.includes(saved)
          ? saved
          : 'classic';
  const fromUrl = q.get('level') ?? legacy;
  if (fromUrl !== null) return { mode, level: known(fromUrl) ? fromUrl : DEFAULT_LEVEL };
  const stored = get(LEVEL_KEY);
  return { mode, level: listed(stored) ? stored : DEFAULT_LEVEL };
}

export function saveSelection(sel: Selection, store: Store | undefined = defaultStore()): void {
  try {
    store?.setItem(MODE_STORE_KEY, sel.mode);
    store?.setItem(LEVEL_KEY, sel.level);
  } catch {
    // Blocked storage: the choice is simply not remembered.
  }
}
