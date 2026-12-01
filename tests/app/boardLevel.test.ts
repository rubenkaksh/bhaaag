import { readFileSync } from 'node:fs';
import { describe, expect, it, vi } from 'vitest';
import { submitNote } from '../../src/adapters/ui/boardPanel';
import { L1_BOARD, boardHash, createOnline } from '../../src/app/online';
import { classicBoardLevel } from '../../src/app/modes/levels';
import type { LevelEntry } from '../../src/app/modes/levels';

const mem = () => {
  const m = new Map<string, string>();
  return {
    getItem: (k: string) => m.get(k) ?? null,
    setItem: (k: string, v: string) => void m.set(k, v),
  };
};
const json = (body: unknown, ok = true) =>
  Promise.resolve({ ok, json: () => Promise.resolve(body) } as Response);
const HOME = { id: 'nagarkot-home', tuning: 'home' } as const;
const HAY = { id: 'hay-run', tuning: 'g:hay-run' } as const;
const LEVELS: LevelEntry[] = [
  { id: 'nagarkot-home', label: 'Nagarkot Home', key: 'home' },
  { id: 'hay-run', label: 'Hay Run', key: 'g:hay-run' },
  { id: 'b:main', label: 'Main', key: 'strategy', builder: 'shipped' },
  { id: 'lib:x', label: 'Mine', key: 'strategy', builder: 'library' },
  { id: 'builder', label: 'My level', key: 'strategy', builder: 'local' },
];

describe('per-level Classic boards', () => {
  it('keys a Classic run on its lobby level id; Chase and device-only levels get no Classic board', () => {
    expect(classicBoardLevel({ mode: 'classic', level: 'nagarkot-home' }, LEVELS)).toBe(
      'nagarkot-home',
    );
    expect(classicBoardLevel({ mode: 'classic', level: 'hay-run' }, LEVELS)).toBe('hay-run');
    expect(classicBoardLevel({ mode: 'classic', level: 'b:main' }, LEVELS)).toBe('b:main');
    expect(classicBoardLevel({ mode: 'classic', level: 'lib:x' }, LEVELS)).toBeUndefined();
    expect(classicBoardLevel({ mode: 'classic', level: 'builder' }, LEVELS)).toBeUndefined();
    expect(classicBoardLevel({ mode: 'chase', level: 'nagarkot-home' }, LEVELS)).toBeUndefined();
    // An unknown id plays the first level, so it posts to that level's board.
    expect(classicBoardLevel({ mode: 'classic', level: 'gone' }, LEVELS)).toBe('nagarkot-home');
  });

  it('pins each board hash, keeps l1 and Chase unchanged, and the seed migrations carry them', async () => {
    expect(await boardHash('classic', L1_BOARD)).toBe('ff48b1ef5a571571');
    expect(await boardHash('chase')).toBe('e3734a98eae3643e');
    const home = await boardHash('classic', HOME);
    const hay = await boardHash('classic', HAY);
    expect(home).toBe('4d7686ab3a1623dc');
    expect(hay).toBe('803f1c37538bc2e7');
    const sql = readFileSync(
      'supabase/migrations/20261201000000_seed_cfg_versions_per_level.sql',
      'utf8',
    );
    expect(sql).toContain(`'${home}', 'nagarkot-home'`);
    expect(sql).toContain(`'${hay}', 'hay-run'`);
  });

  it('posts and reads a Classic run under its own level, never l1', async () => {
    const f = vi.fn(() => json([{ best_ticks: 6500, is_new_best: true }]));
    const o = createOnline({
      url: 'https://x.supabase.co',
      key: 'k',
      fetch: f as unknown as typeof fetch,
      store: mem(),
    });
    o.setPlayerName('Ruben');
    expect(await o.submit(6500, 'classic', HOME)).toEqual({ bestTicks: 6500, isNewBest: true });
    await o.top(8, 'classic', HOME);
    const [, init] = f.mock.calls[0] as unknown as [string, RequestInit];
    expect(JSON.parse(init.body as string)).toMatchObject({
      p_mode: 'classic',
      p_level: 'nagarkot-home',
      p_cfg_hash: '4d7686ab3a1623dc',
    });
    const url = (f.mock.calls[1] as unknown as [string])[0];
    expect(url).toContain('mode=eq.classic&level=eq.nagarkot-home&cfg_hash=eq.4d7686ab3a1623dc');
  });
});

describe('visible "not saved" note', () => {
  it('is empty when the run was saved and names the loss when submit returned null', () => {
    expect(submitNote(true, 'time')).toBe('');
    expect(submitNote(false, 'time')).toBe(
      'Your time was not saved to the leaderboard. It stays on this device.',
    );
    expect(submitNote(false, 'score')).toContain('score was not saved');
  });
  it('a rejected submit (unknown config) returns null, which is what shows the note', async () => {
    const f = vi.fn(() => json({ code: '22023', message: 'unknown_cfg' }, false));
    const o = createOnline({
      url: 'https://x.supabase.co',
      key: 'k',
      fetch: f as unknown as typeof fetch,
      store: mem(),
    });
    o.setPlayerName('Ruben');
    const res = await o.submit(6500, 'classic', HOME);
    expect(res).toBeNull();
    expect(submitNote(res !== null, 'time')).toContain('not saved');
  });
});
