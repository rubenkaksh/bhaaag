import { describe, expect, it } from 'vitest';
import { icon, iconBody, iconNames, levelIcon, modeIcon } from '../../src/adapters/ui/lobbyIcons';
import { classicLevels } from '../../src/app/modes/levels';
import { lobbyModes } from '../../src/app/modes/registry';

describe('lobby icons (T391)', () => {
  it('every icon is a distinct, decorative inline svg', () => {
    const names = iconNames();
    expect(new Set(names.map(iconBody)).size).toBe(names.length);
    for (const n of names) {
      const s = icon(n);
      expect(s).toContain('aria-hidden="true"');
      expect(s).not.toMatch(/href|url\(|https?:/);
    }
  });

  it('each lobby mode has its own icon', () => {
    const ids = lobbyModes().map((m) => modeIcon(m.id));
    expect(ids).not.toContain('mode-other');
    expect(new Set(ids).size).toBe(ids.length);
  });

  it('each Classic level (legacy flag on too) has its own icon', () => {
    const lv = classicLevels(true, true, []);
    const ids = lv.map((l) => levelIcon(l.id, l.builder));
    expect(ids).not.toContain('lvl-other');
    expect(new Set(ids).size).toBe(ids.length);
  });
});
