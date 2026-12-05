import { describe, expect, it } from 'vitest';
import { CREAM, GOLD, ICONS, INK, TERRA } from '../../src/ride/icons';

const REQUIRED = [
  'seated',
  'standing',
  'dab',
  'wobble',
  'catchLeft',
  'catchRight',
  'crashSlip',
  'crashTipped',
  'crashThrown',
  'crashEdge',
  'surfaceDirt',
  'surfaceGravel',
  'surfaceRock',
  'surfaceMud',
  'surfaceGrass',
  'gyroEnable',
  'gyroOn',
  'gyroOff',
  'gyroInsecure',
  'gyroDenied',
  'gyroNoSignal',
  'gyroFlat',
  'calibrate',
  'stick',
  'holdRider',
];
// the trail strip's surface colours are allowed too
const ALLOWED = new Set(
  [GOLD, TERRA, CREAM, INK, '#b8793f', '#b5ab9c', '#6f7078', '#5a3d28', '#8a8f3c'].map((c) =>
    c.toLowerCase(),
  ),
);

describe('ride icons', () => {
  it.each(REQUIRED)('%s is an svg in the palette', (k) => {
    const s = (ICONS as Record<string, string>)[k];
    expect(s).toBeDefined();
    expect(s.startsWith('<svg')).toBe(true);
    expect(s).toContain('viewBox');
    for (const m of s.match(/#[0-9a-f]{6}/gi) ?? [])
      expect(ALLOWED.has(m.toLowerCase())).toBe(true);
  });
});
