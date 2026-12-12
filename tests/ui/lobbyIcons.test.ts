import { describe, expect, it } from 'vitest';
import { icon, iconIds, levelIcon } from '../../src/adapters/ui/lobbyIcons';
import { classicLevels } from '../../src/app/modes/levels';
import { lobbyModes } from '../../src/app/modes/registry';

describe('lobby icons (T391)', () => {
  it('icons are decorative images from the bundled assets, no network', () => {
    for (const id of iconIds()) {
      const html = icon(id);
      expect(html).toContain('aria-hidden="true"');
      expect(html).toContain(`assets/lobby/icons/${id}.webp`);
      expect(html).not.toMatch(/https?:/);
    }
  });

  it('each lobby mode has its own icon', () => {
    for (const m of lobbyModes()) expect(icon(m.id)).not.toBe('');
  });

  it('each Classic level (legacy flag on too) has its own icon', () => {
    const lv = classicLevels(true, true, []);
    const ids = lv.map((l) => levelIcon(l.id, l.builder));
    expect(ids).not.toContain('level');
    for (const id of ids) expect(icon(id)).not.toBe('');
    // Builder levels share the blocks picture; every named level is distinct, except v2, which shares the
    // home picture until its own Flux icon exists (queued).
    const named = lv
      .filter((l) => l.builder === undefined && l.id !== 'nagarkot-home-v2')
      .map((l) => levelIcon(l.id));
    expect(new Set(named).size).toBe(named.length);
  });

  it('the aim hint is gone', () => {
    expect(iconIds()).not.toContain('aim');
  });
});
