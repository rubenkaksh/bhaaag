import type { GraphicsTier } from './graphicsTier';

/**
 * Every runtime-loaded texture file under public/assets/textures and the tiers that fetch it
 * (owner decision 2026-11-15: Low 150 KB, Medium 300 KB, High 600 KB of runtime-loaded textures).
 * tests/adapters/textureBudget.test.ts sums the file sizes per tier from this list and fails on a
 * shipped file that is not listed. Add a row here when a texture starts loading; `tiers: []` means
 * shipped but never loaded.
 *
 * The six wall/roof/stone tiles (colour + normal) are fetched eagerly on every tier (the normal
 * map is only applied on High, but the file is still requested). The look 'home' files load only
 * on Medium/High through render/homeTextures.ts applyTierMaps; their normals only on High.
 */
export type TextureEntry = { file: string; tiers: readonly GraphicsTier[] };

export const TIER_BUDGET_KB: Record<GraphicsTier, number> = { low: 150, medium: 300, high: 600 };

const ALL: readonly GraphicsTier[] = ['low', 'medium', 'high'];
const RICH: readonly GraphicsTier[] = ['medium', 'high'];
const HIGH: readonly GraphicsTier[] = ['high'];

export const TEXTURE_MANIFEST: readonly TextureEntry[] = [
  { file: 'wall_brick.jpg', tiers: ALL },
  { file: 'wall_brick_n.jpg', tiers: ALL },
  { file: 'wall_plaster.jpg', tiers: ALL },
  { file: 'wall_plaster_n.jpg', tiers: ALL },
  { file: 'roof_tile.jpg', tiers: ALL },
  { file: 'roof_tile_n.jpg', tiers: ALL },
  { file: 'stone_warm.jpg', tiers: ALL },
  { file: 'stone_warm_n.jpg', tiers: ALL },
  { file: 'terracotta_a.jpg', tiers: ALL },
  { file: 'terracotta_a_n.jpg', tiers: ALL },
  { file: 'brick_a.jpg', tiers: [] },
  { file: 'brick_a_n.jpg', tiers: [] },
  { file: 'tin.jpg', tiers: RICH },
  { file: 'straw.jpg', tiers: RICH },
  { file: 'roof_home.jpg', tiers: RICH },
  { file: 'roof_clay.jpg', tiers: RICH },
  { file: 'roof_clay_128.jpg', tiers: ['low'] },
  { file: 'facade.jpg', tiers: RICH },
  { file: 'roof_home_n.jpg', tiers: HIGH },
  { file: 'facade_n.jpg', tiers: HIGH },
  { file: 'tin_n.jpg', tiers: HIGH },
  { file: 'straw_n.jpg', tiers: HIGH },
  { file: 'terrace.jpg', tiers: ['low'] },
  { file: 'terrace_hi.jpg', tiers: RICH },
  { file: 'terrace_hi_n.jpg', tiers: HIGH },
  // painted backdrop (render/backdrop.ts, built by tools/backdrop-build.mjs): lazy, per tier
  { file: 'backdrop/plate_low.webp', tiers: ['low'] },
  { file: 'backdrop/near_low.webp', tiers: ['low'] },
  { file: 'backdrop/plate_medium.webp', tiers: ['medium'] },
  { file: 'backdrop/far_medium.webp', tiers: ['medium'] },
  { file: 'backdrop/near_medium.webp', tiers: ['medium'] },
  { file: 'backdrop/plate_high.webp', tiers: ['high'] },
  { file: 'backdrop/far_high.webp', tiers: ['high'] },
  { file: 'backdrop/near_high.webp', tiers: ['high'] },
];

/** Total bytes loaded on a tier, given a size lookup (the test passes fs.statSync). */
export function tierBytes(tier: GraphicsTier, sizeOf: (file: string) => number): number {
  let t = 0;
  for (const e of TEXTURE_MANIFEST) if (e.tiers.includes(tier)) t += sizeOf(e.file);
  return t;
}

/**
 * Base colour of the near ridge card per tier (card T511), written by tools/near_base.py (--check compares this block).
 * NEAR_BASE: mean of the last opaque row (alpha >= 0.98; the rows below fade to transparent) of near_<tier>.webp.
 * NEAR_BASE_TINT: that colour as the card draws it (map x fog tint 0.12). The sky dome below the horizon, the ground
 * ring's outer edge and the skirt (backdrop.ts) all use it, so they meet the card with no step.
 */
export const NEAR_BASE: Record<GraphicsTier, { hex: string; row: number; rows: number }> = {
  low: { hex: '#272b1f', row: 220, rows: 256 },
  medium: { hex: '#282b1f', row: 344, rows: 400 },
  high: { hex: '#272a1f', row: 764, rows: 887 },
};

export const NEAR_BASE_TINT: Record<GraphicsTier, string> = {
  low: '#27291d',
  medium: '#27291d',
  high: '#26281d',
};

/** Near ridge card geometry shared by backdrop.ts (the card) and skyView.ts (haze peak): 450 m radius, image repeated
 *  4 times round the circle for sizing, 1774x428 aspect, 0.8 height factor; eyeRow 0.9 of the height is below the eye. */
export const NEAR_CARD_HEIGHT = ((2 * Math.PI * 450) / 4 / (1774 / 428)) * 0.8;
export const NEAR_CARD_EYE_ROW = 0.9;

/** Height, in metres relative to the camera, of the bottom edge of the near card's last opaque row. The ground skirt
 *  starts here, and the horizon haze peaks here. */
export function skirtTopOffset(tier: GraphicsTier): number {
  const b = NEAR_BASE[tier];
  return NEAR_CARD_HEIGHT * (1 - NEAR_CARD_EYE_ROW - (b.row + 1) / b.rows);
}
