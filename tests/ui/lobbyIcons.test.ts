import { describe, expect, it } from 'vitest';
import { icon, iconIds, iconSprite, levelIcon } from '../../src/adapters/ui/lobbyIcons';
import { classicLevels } from '../../src/app/modes/levels';
import { lobbyModes } from '../../src/app/modes/registry';

describe('lobby icons (T391)', () => {
  it('the sprite is decorative, offline and holds every icon once', () => {
    const sprite = iconSprite();
    expect(sprite).toContain('aria-hidden="true"');
    expect(sprite).not.toMatch(/url\(|https?:/);
    for (const id of iconIds()) expect(sprite.split(`id="ic-${id}"`).length).toBe(2);
  });

  it('each lobby mode has its own icon', () => {
    for (const m of lobbyModes()) expect(icon(m.id)).not.toBe('');
  });

  it('each Classic level (legacy flag on too) has its own icon', () => {
    const lv = classicLevels(true, true, []);
    const ids = lv.map((l) => levelIcon(l.id, l.builder));
    expect(ids).not.toContain('level');
    for (const id of ids) expect(icon(id)).not.toBe('');
    // Builder levels share the blocks picture; every named level is distinct.
    const named = lv.filter((l) => l.builder === undefined).map((l) => levelIcon(l.id));
    expect(new Set(named).size).toBe(named.length);
  });

  it('the aim hint is gone', () => {
    expect(iconIds()).not.toContain('aim');
  });
});
