# Bhaaag week-49 release-planning evidence (2026-11-30, Haiku, read-only)

Collected by a Haiku Explore seat for the Opus week-plan review. Facts with sources, no recommendations.

## Headline facts
- Live site matches main. `origin/gh-pages` HEAD `71d73af` "Deploy main 79f7cc6 (v1 item 1 fixes, PR #61 link preview)", 2026-11-28 16:21 UTC. Main HEAD `79f7cc6` (PR #64 merge) 16:18 UTC. Nothing on main since. Live URL not loaded.
- The 2026-11-28 market verdict is stale on three points: says gh-pages last moved 11-20 (false), PR #61 unmerged (false, merged `cf287d7`), T351/T352 blockers (both fixed on main; cards still DRAFT; device not verified).
- Queue: 65 cards: 18 DONE, 46 DRAFT, 1 SUPERSEDED. Only T391 has a priority (high).
- Untracked on main: docs/sessions/2026-11-25.md, 2026-11-28.md, docs/reviews/market-readiness-*, docs/reviews/pr-review-2026-11-28/, plus .codegraph/, docs/qr-builder.png, graphify-out/, roof-texture.png.
- Session files have no numbered PENDING lists; section 3 is built from Open / Not verified / Next lines.

## 1. Mission (PRODUCT.md)
- Users (l.9): "UNCONFIRMED: owner to fill." (implied phone + desktop browser players, "open the link, play").
- Purpose (l.13-15): third-person single-player web game; zipline hook at anchors, house to house down a Newari Kathmandu hillside at golden hour; bad landings kill, instant restart; one hand-tuned rooftop descent playable in under 2 min; light on phone (bundle cap).
- Success test (l.17): PROPOSED, owner to confirm: first-time player opens link, plays a run in under 2 min, retries instantly, JS within budget.
- Amendments widening scope: 11-10b strategy maze, 11-12 Cloud Village, 11-13 graph levels, 11-17 two modes, 11-17b "NOT FROZEN", 11-17f one new Classic level (Home Street houses), 11-17g initial chunk <= 255,000 B gz (sum of gzip of each JS file index.html loads).
- Non-goals (l.36-47): no portable-core rules; no validator/CI gates; no multi-level content beyond listed; no melee (MVP1); no modes beyond two; no health pips/checkpoints; no level select; no GLB asset pipeline; no custom shaders, no GLB hero model (procedural + stock materials; small baked textures OK since 11-09).
- Principles (l.49-58): momentum never thrown away; near-instant restart; three-colour language (gold interactive, cream safe, terracotta danger); readable sunlit rooftops; light on load and phone (texture caps Low 150 KB / Med 300 KB / High 600 KB); one-hit death, hand-brake as skill answer.

## 2. Release state
- "Release" in docs: lean-scope.md:3 "Miniclip-style game, open the link, play"; zipline-plan.md:42 MVP0 ship first; work-breakdown.md:160/170 M7 "Hosting hardening, playtest, v0.1" + release tag (no status). No itch/app-store plan. Only release doc is the market verdict.
- 2026-11-24 Instagram organic-readiness audit: "Ready with one blocker" (PLAY gave no loading feedback). Built and merged (PR #61): PLAY loading/retry, OG/link-preview meta + icons, WebGL guard. Not built, not ordered: share-my-time, cookieless UTM/analytics, `?clean` capture mode, ghost/daily, creator assets (logo, trailer).

Market verdict (docs/reviews/market-readiness-verdict-2026-11-28.md, Opus):
- "No, not market ready." (a) first two minutes break on Nagarkot Home (stuck on walls, camera in houses, ladder decor, floating); (b) scope grew via 12 amendments in 22 days; (c) never played by a stranger, no phone frame time, success test never measured.
- Budgets: initial chunk 256,152 B on main 11-25 (cap 255,000, over ~1.2 KB); PR #64 delta not measured. Low triangles ~68k vs 60k cap (SwiftShader 11-18). Device frame time never measured. Runtime textures at Low cap.
- Ordered v1 asks: 1 fix first two minutes of Nagarkot Home (M) [code fixes since landed: stuck-hang, thin-air, ladders, terrain]; 2 phone frame-time overlay `?fps` logged to docs/verify-log.md (S); 3 juice at five moments (S-M); 4 teach by doing, needs owner lobby reference images (S-M); 5 medals bronze/silver/gold + finish screen + retry (S); 6 one CC0 music loop loaded after first tap (S); 7 hero GLB swap (M-L, currently a non-goal); 8 ship to gh-pages and share with 10 strangers (S).
- Keep: Classic Nagarkot Home, time trial, leaderboard. Freeze Dragon Chase. Hide Hay Run for v1 (owner's call). Keep hidden: Home Street, Valley Run, Nagarkot Run, Cloud Village, L1. Park hunting spikes and ultra look. Ladders: owner chose climbable 11-25 (built).
- Flags vs PRODUCT.md: hero GLB and ultra look conflict with non-goals; hunting spikes outside purpose; budgets broken; Users UNCONFIRMED, success test PROPOSED.
- Owner decisions listed: target player and channel; chunk cap; Hay Run in v1; GLB/ultra amendments; park spikes; cut-off "remove aim" instruction (meaning unknown).

PR review 2026-11-28 (docs/reviews/pr-review-2026-11-28/), both PRs merged since:
- #64 should-fix 1 stale wall normal: FIXED `888a5cb`.
- #64 should-fix 2 terrain breaks multiply ground-mesh grid (src/adapters/render/decor/groundMesh.ts:107-116): OPEN, vertex count never measured.
- #64 nit touch CLIMB vs JUMP near 350 ms threshold (touch.ts:172, tapGesture.ts:9): OPEN.
- #64 initial-chunk delta: not measured.
- #61 nit double play() on pending path: OPEN (optional). #61 og/icon paths under /bhaaag/ in dist/index.html: never checked.

Market evidence doc gaps: routeBot "plays nagarkot-home" reported failing (spikes worktree session 11-27); strategyLevel 3/6 failing on parked branch; neither re-run.

## 3. Recent history: pending list (11-18 to 11-28)
1. Owner phone-test fixes 11-18 (houses runway, rope-leg hazard, dive pads, bend): resolved in code, not verified on device.
2. "Ground like water" / below ground: terrain-under-patches merged (T351); device not verified.
3. Hillside soft-landing + climb back: built, never verified (feel at 2 m/s not measured).
4. Route bot clean finish 108.2 s (seed 20261142): merged.
5. Remote-config tuning (PLAY waits up to 3 s): built, not verified on slow network.
6. Live DB: tester rows (player ...00aa) to delete: OPEN (owner to run in Studio).
7. Migration 20261119000500_chase_board.sql: NOT applied live at last record.
8. delete_my_data RPC (L6): session 11-19 contradicts itself (applied vs unapplied). UNRESOLVED.
9. Migration 20261120000000_seed_cfg_versions_sprint.sql: NOT applied live at last record; session says "apply before the new build goes out or run submissions for the new hash are rejected". The new build IS live since 11-28. Status unknown: possible live leaderboard breakage.
10. Brand SSO / Facebook / Google login: backlog, plan only (T338).
11. Friends: unfriend, rename propagation, profile page not built.
12. art-src/backdrop (1.2 MB) tracked in git; haze-pulse animation: owner calls open.
13. Builder library/UX not verified in a browser.
14. Hay Run jump edges touch-only; bot can't play jump: OPEN.
15. Tilt-assist High-tier shadow edge unchecked; Low clay tile JPEG blocky: OPEN.
16. Not verified on device at 390x844/844x390 Low/High: OPEN (recurring).
17. Initial chunk cap decision: OPEN owner decision.
18. Creator assets, analytics/UTM: not built, not ordered.
19. Not verified in Instagram in-app browser.
20. PR #61 LOADING/retry/WebGL states never seen by owner on phone (load itself fine).
21. Lobby gamify rule (icons per option, hints on loading screen): T391 high; owner reference images not in repo.
22. Playtest bugs 11-25: ladder climb FIXED (PR #62); stuck FIXED (5e490da, 888a5cb); camera below/inside geometry (screenshot 3) OPEN, never reproduced.
23. "Remove aim" instruction cut off: OPEN, unclear.
24. v1 item 1 owner phone test: OPEN ("Next" in 11-28).
25. Hero-look branch claude/hero-look-models-d9a864: 1 unmerged commit 573d28f "Kiran GLB hero on Medium/High" (+6.1 KB gz initial chunk); conflicts with GLB-hero non-goal unless amended. Name mismatch Kiran vs hero_newari.
26. Owner decisions pending: target player, chunk cap, park spikes, GLB/ultra amendments, Hay Run.

## 4. Queue (sandbox config/queue/bhagdori.yaml)
DONE 18, DRAFT 46, SUPERSEDED 1.
Stale DRAFT (repo shows landed): T334, T336a/b/c, T337, T339, T340, T341, T345, T346, T351, T352.
Live DRAFT cards relevant to release: T310 iPhone "ERR Script error" banner; T315 Valley Run glitches (hidden level); T316 mantle pop; T318 hand play-through on real phone; T320 fork markers on Low draw calls; T321 path camera follow-ups; T333 record frozen chunk baseline (stale numbers); T391 lobby icons (high); T401 launch icon per variant; T292 new control scheme; T326 lobby key art (owner image).
Strategy/parked/backlog DRAFTs: T291 Cloudflare (superseded by GH Pages decision), T294-T296, T305 (blocked on owner), T307, T317, T319, T322-T325, T327-T332 parked branches, T335, T338, T342-T344.

## 5. Strategy docs
- strategy-tracks.md (11-10): S0-S5 tracks, no status markers; 4 open owner questions.
- three-track-plan.md (11-10): 32 checklist items, none ticked, though chase/portrait/graphics are on main.
- work-breakdown.md (11-05): M0-M7, no status. zipline-plan.md section 8: 69 items, 0 ticked.
- All planning docs are stale as status trackers.

## 6. Branches and worktrees
| branch | path | unmerged | uncommitted | last commit |
|---|---|---|---|---|
| claude/instagram-ready | bhagdori-insta | 0 | 0 | merged PR #61 |
| claude/climbable-ladders | bhagdori-ladder | 0 | 0 | merged PR #62 |
| claude/bhaaag-two-phase | bhagdori-spikes | 8 | 0 | 91c6b7a 11-28 "Spikes: two-phase obstacles (bike over logs)..." hunting spike, unmerged |
| claude/terrain-under-patches | bhagdori-terrain | 0 | 0 | merged |
| claude/v1-first-two-minutes | bhagdori-v1 | 0 | 0 | merged PR #64 |
| claude/hero-look-models-d9a864 | .claude/worktrees/hero-look-models-d9a864 | 1 | 0 | 573d28f "Kiran GLB hero" |
| worktree-agent-a48e... | .claude/worktrees | 0 | 0 | merged |
| worktree-agent-ab72... | .claude/worktrees | 0 | 0 | merged |
Six worktrees are fully merged and removable. Remote-only parked branches: chore/strategy-diag-tests, claude/busy-pasteur-9ttkfq, claude/cool-fermat-ekic5n, feat/t290e-ribbon-dragon, docs/dragon-sprite-prompts, claude/bhaaag-hero-spikes-0a5eiv.

## 7. Live deploy
gh-pages = main 79f7cc6 (11-28). Deploy is manual by owner decision. Live URL response not checked.

## Not verified by this collection
Live URL, gates/tests, Supabase DB state, device performance, routeBot/strategyLevel failures.
