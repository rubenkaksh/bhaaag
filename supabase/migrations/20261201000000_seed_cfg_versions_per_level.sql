-- Per-level Classic boards (week-49 plan, B2 follow-up, 2026-12-01). Each Classic level now posts under its
-- own lobby level id with cfgHash(levelId, LEVEL_BOARD_VERSION[levelId] ?? 1, resolveCfg(level's GameMode))
-- (src/app/online/index.ts boardHash). Before this, only the hidden Descent level (`l1`) posted at all; the
-- visible Nagarkot Home never mounted the board. `l1` keeps ff48b1ef5a571571 and Chase keeps e3734a98eae3643e.
-- Values are pinned in tests/app/boardLevel.test.ts. NOT applied live until the owner says yes.
-- A new level (for example the owner's builder level, id 'b:<id>') needs its own row before it can post.
-- min_ticks: loose physical floors (trust-the-client). max_ticks 72000 = 20 min, so a slow first run is kept.
insert into public.cfg_versions (cfg_hash, level, min_ticks, max_ticks, note)
values ('4d7686ab3a1623dc', 'nagarkot-home', 600, 72000, 'default classic tuning, simVersion 1, level nagarkot-home board v1')
on conflict (cfg_hash) do nothing;
insert into public.cfg_versions (cfg_hash, level, min_ticks, max_ticks, note)
values ('803f1c37538bc2e7', 'hay-run', 240, 72000, 'default classic tuning, simVersion 1, level hay-run board v1')
on conflict (cfg_hash) do nothing;
