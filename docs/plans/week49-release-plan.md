# Week 49 release plan, Bhaaag (Mon 2026-11-30 to Sun 2026-12-06)

Premium review seat (Opus), split seat. Input: `docs/reviews/week49-evidence-2026-11-30.md` (Haiku).
Spot checks: `PRODUCT.md`, the 11-28 verdict, `supabase/migrations/*`, `src/app/online/index.ts`, and
three read-only queries on the live Supabase project `bhaaag` (one was denied, see 1.4).
No gates, no builds, no device runs were done for this plan.

## 1. Where we stand

1. **Not market ready, but much closer than on 11-28.** The live site now matches `main` (79f7cc6,
   deployed 11-28). PR #61 (loading, retry, link preview, WebGL guard) and PR #64 (first two minutes)
   are merged. T351 (terrain under patches) and T352 (wall-hang stuck, thin air) are fixed in code.
2. **What changed since the 11-28 verdict:** its three "stale" points are now false (gh-pages date, PR #61,
   T351/T352). Its core gap still holds: no stranger has played, no phone frame time exists, and the
   success test has never been measured. None of the fixes have been seen on a device.
3. **Biggest risk, and it is live now: the leaderboard almost certainly rejects every run.**
   The live `runs` table holds exactly 1 run, dated 2026-11-19, with the old hash `8fe22192c3687801`.
   Nothing was accepted in the 11 days since, including after the 11-28 deploy. The build submits hash
   `ff48b1ef5a571571` (pinned in `tests/config/remoteConfig.test.ts`), which only migration
   `20261120000000_seed_cfg_versions_sprint.sql` adds. The client hides the failure (`submit` returns
   null). A stranger who sets a time sees no board entry. Caveat: my query of `cfg_versions` was denied,
   so "not applied" is inferred from the empty `runs` table plus the session log, not read directly.
4. **Chase board may also be broken.** Migration `20261119000500_chase_board.sql` was "not applied" at last
   record. It must go in before the sprint seed (file order). `delete_my_data` exists live, which closes
   evidence item 8 (it is applied).
5. **Second bug found in the code:** every Classic level submits as level `l1` with the L1 hash
   (`src/app/online/index.ts:31,87`). Nagarkot Home and Hay Run times land on one board. Harmless if only
   Nagarkot Home is visible in Classic; a real fairness bug if Hay Run stays.
6. **Budgets unknown on today's main.** Initial chunk was 256,152 B on 11-25 (cap 255,000). PR #64 delta
   is not measured. Low triangles were ~68k vs a 60k cap (SwiftShader, 11-18). The hero GLB branch adds
   +6.1 KB gz on top.
7. **Mission is still open:** `Users` is UNCONFIRMED and the success test is PROPOSED in `PRODUCT.md`.
   A release bar cannot be judged until the owner confirms both (decision D1).

## 2. Release definition

A market v1 (juice, onboarding, medals, music, hero) needs more than one week. **This week ships a
stranger playtest build (v0.9)**: the live URL, good enough that 5 first-time players can test the
success test honestly. v1 public is the target for week 50, gated on what the strangers show.

**v0.9 bar (all must pass, each is checkable):**

| # | Check | How it is checked |
|---|---|---|
| B1 | Live URL serves `main` and reaches PLAY within 5 s on the owner's iPhone 13 over 4G | Owner, stopwatch, note in `docs/verify-log.md` |
| B2 | Leaderboard accepts a run from the live build | One new row in `public.runs` with the current hash, dated this week |
| B3 | On iPhone 13 at 390x844 and 844x390, Low and High: 3 full Nagarkot Home runs each with zero stuck, camera-in-wall or floating moments | Owner device test, logged per tier and orientation |
| B4 | Frame time measured on the phone | `?fps` overlay numbers in `docs/verify-log.md`: High avg <= 16.7 ms on iPhone 13; Low avg <= 33 ms on any Android if one is at hand |
| B5 | Finish screen shows the time, the leaderboard place and a Retry button; retry starts a run in <= 1 s | Owner on phone, plus a unit or DOM test |
| B6 | Classic lobby shows only Nagarkot Home (Hay Run hidden) and Dragon Chase | Screenshot at 390x844 |
| B7 | Initial chunk within the cap the owner sets in D3 | Controller command: sum of gzip of the JS files `dist/index.html` loads |

**Success test, measured on Sat/Sun with 5 strangers** (people who have never seen the game):

- At least 4 of 5 finish Nagarkot Home within 10 minutes of play.
- Median finished run under 2 minutes.
- Every death to retry under 1 s (watch for it; any slow restart is a bug).
- Zero "stuck", "camera in wall" or "floating" moments across all 5.
- Note, without prompting: first hook fired within 15 s of PLAY; any "what do I do" moment.

If the stranger test passes, week 50 builds the v1 polish (juice, medals, music, teach by doing).
If it fails, week 50 fixes what the strangers hit, and nothing else.

## 3. Owner decisions needed first (ranked)

| # | Decision | Recommended answer | Why |
|---|---|---|---|
| D0 URGENT | Apply the unapplied Supabase migrations | **Yes, today.** Controller runs `list_migrations` first, then applies `20261119000500_chase_board` and then `20261120000000_seed_cfg_versions_sprint` | Both are idempotent inserts plus one function replace. The live leaderboard has accepted nothing since 11-19 |
| D1 | Target player and channel; confirm the success test | **Phone players who get the link from someone they know (DM, WhatsApp, Instagram story). Confirm the success test as written in section 2** | Matches the `instagram-ready` work already merged; no portal or store needs it yet |
| D2 | Hay Run in v1 | **Hide it** (one registry flag, not deleted) | Parkour-first, touch-only jumps, never device checked, the bot cannot test it, and it shares the `l1` board (1.5) |
| D3 | Initial chunk cap | **Measure first. If over by < 3 KB, raise the cap to 260,000 B for v0.9/v1 and freeze it there** | 1 KB means nothing to a player; a hard ceiling stops drift. Lazy-load work this week would crowd out the stranger test |
| D4 | GLB hero branch (`claude/hero-look-models-d9a864`, 573d28f) | **Park. Do not merge this week, do not amend the non-goal yet** | Breaks the "no GLB hero model" non-goal and adds +6.1 KB gz to a chunk already at the cap. Revisit in week 50 only if strangers call the hero a mannequin |
| D5 | Hunting spikes branch (`claude/bhaaag-two-phase`, 8 commits) | **Park: push the branch, remove the worktree, no merge** | Horse, bike, bow and rifle are outside the Product Purpose (a zipline rooftop game). Shipping it would be a new game |
| D6 | Supabase tester rows (player ...00aa) | **Delete them in Studio after B2 passes** | Keeps the board clean for strangers; do it after the new real row exists so B2 is visible |
| D7 | The cut-off "remove aim" instruction (11-25) | **Owner restates it or drops it** | Unknown meaning; nobody should build on a guess |
| D8 | Medal times for Nagarkot Home | **Defer to week 50; set them from stranger times** | Route bot clean run is 108.2 s; human times are unknown |

Not a decision this week: ladders stay climbable (owner, 11-25, built).

## 4. This week, day by day

Engines follow the routing rules: hunter for one-file tick-box work, cursor for one coherent multi-file
change, Haiku for failures and exploration, Sonnet for integration, owner for device tests and decisions.
"Controller" means a single fast command run through rtk.

### Mon 2026-11-30: decisions, live DB, housekeeping

| Task | Size | Engine | done_when |
|---|---|---|---|
| Owner answers D0-D3 (D4-D8 can wait to Wed) | S | owner | Answers logged in this file under "Decisions log" |
| List live migrations, apply chase_board then sprint seed | S | controller (Supabase MCP, after owner yes) | `list_migrations` shows both; a `select` on `cfg_versions` returns `ff48b1ef5a571571` and `e3734a98eae3643e` |
| Owner plays one Classic and one Chase run on the live URL with a name set | S | owner | B2: new rows in `public.runs` for both modes |
| Housekeeping in section 6 | S | controller | `git worktree list` shows main, spikes (if not yet pushed) and hero only; docs committed |
| Close stale queue cards (section 5) | S | controller | `config/queue/bhagdori.yaml` shows them DONE or SUPERSEDED |

### Tue 2026-12-01: measure

| Task | Size | Engine | done_when |
|---|---|---|---|
| Build main and measure the initial chunk (sum of gzip of JS in `dist/index.html`) | S | controller | Number in `docs/verify-log.md`; T333 baseline updated |
| `?fps` overlay: frame ms (avg, p95) and current tier, top corner, off by default | S | hunter (one new file plus one wiring line; hunter-pro only if hunter fails) | `?fps` shows the numbers in `vite preview`; unit test for the averaging; chunk grows <= 0.5 KB or the overlay is lazy-loaded |
| Hide Hay Run behind the mode registry | S | hunter | Lobby at 390x844 shows Nagarkot Home only in Classic (screenshot); `pnpm test` green |
| Check og/icon paths under `/bhaaag/` in `dist/index.html` | S | controller | grep shows every og and icon URL starts with `/bhaaag/` or is absolute |

### Wed 2026-12-02: finish screen

| Task | Size | Engine | done_when |
|---|---|---|---|
| Finish screen: your time, your board place (or "offline"), big Retry under the thumb, back to lobby | M | Sonnet (UI plus online plus run flow) | B5 passes in `vite preview`; DOM test for the screen; chunk inside D3 cap; works offline |
| Show a visible "time not saved" note when `submit` returns null | S | same Sonnet seat | Offline run shows the note; a future hash mismatch can no longer fail silently |
| Owner answers D4-D8 | S | owner | Logged below |

### Thu 2026-12-03: deploy and device test

| Task | Size | Engine | done_when |
|---|---|---|---|
| Gates (lint, typecheck, test, build) on main | S | controller | All green, logged |
| Push main to gh-pages | S | owner (manual by decision 11-17c) | gh-pages HEAD names the main commit; live URL returns 200 |
| Device test on the live URL: B1, B3, B4, B6; also look for the camera-below-geometry bug (11-25 screenshot 3) and the PR #61 loading/retry states | M | owner | Results per tier and orientation in `docs/verify-log.md` |
| Close T351 and T352 if B3 passes | S | controller | Cards DONE with the verify-log line as evidence |

### Fri 2026-12-04: fix what the device test found

| Task | Size | Engine | done_when |
|---|---|---|---|
| Fix device-test bugs, one card each | S-M each | Haiku for a known cause in one file; Sonnet for unknown cause or multi-file | Regression test per fix; owner rechecks on phone; redeploy |
| Prepare the playtest sheet: the 5 checks in section 2, a short form per player | S | Sonnet (doc only) | `docs/playtests/2026-12-06.md` exists with an empty table per player |
| Owner books 5 strangers for Sat/Sun | S | owner | 5 names (initials) in the sheet |

Hard stop: if a device-test bug is not fixed by Fri night, the stranger test still runs on Sat with the
bug noted. Do not slip the stranger test for polish.

### Sat 2026-12-05 and Sun 2026-12-06: stranger playtest

| Task | Size | Engine | done_when |
|---|---|---|---|
| 5 strangers play on their own phones from the live link; owner watches and says nothing | M | owner | 5 filled rows in the playtest sheet |
| Tally the success test and list the top 3 problems | S | Haiku collects to a file; owner reads | `docs/playtests/2026-12-06.md` has a pass/fail line per check |
| Week 50 plan from the tally | S | Sonnet (Opus review only if a design trade-off is open) | `docs/plans/week50-*.md` |
| Usage record and session file with a numbered pending list | S | controller | `budget record` done; `docs/sessions/2026-12-06.md` written |

## 5. Cut, park, defer

**Close now (landed on main, cards still DRAFT):** T334 (sprint), T336a, T336b, T336c, T337 (new level),
T339 (Classic time board), T340, T341 (mode registry), T345 (lazy graph levels), T346 (PRODUCT.md
amendments). Mark DONE with the merge commit.
**Close as superseded:** T291 (Cloudflare Pages; hosting is GitHub Pages since 11-17).
**Close after Thursday's device test passes:** T351, T352. Until then they stay open with "fixed in code,
device pending".
**Refresh:** T333 with Tuesday's chunk number.

**Defer to week 50 (after strangers):**
- Juice at the five moments, medals, music loop, teach by doing. They are cheap, but the stranger test
  should tell us which one matters most.
- T391 lobby icons and T326 key art: wait on the owner's reference images.
- Ground-mesh vertex growth from terrain breaks (#64 should-fix 2): measure with `?fps` first.
- Touch CLIMB vs JUMP near the 350 ms threshold (#64 nit): only if a stranger hits it.
- #61 double `play()` nit: optional, fold into any later edit of that file.
- Low triangles over 60k: decide from the `?fps` numbers, not from SwiftShader.
- Separate leaderboard key per Classic level: only if a second Classic level becomes visible.
- T310 iPhone "Script error" banner and T318 real-phone play-through: fold into Thursday's device test.

**Park (no work until v1 ships):** GLB hero branch, ultra look, hunting spikes and two-phase, Hay Run,
builder in the public lobby, T338 social login, friends profile and unfriend, T292 new control scheme,
T343 gyro camera, T335 sloped roofs, the remote-only parked branches, analytics and creator assets.

**Cut from this week on purpose:** any new mode, level or mechanic. Any PRODUCT.md amendment except
confirming Users and the success test (D1).

## 6. Housekeeping (Monday, controller)

1. Commit the untracked docs on a branch: `docs/sessions/2026-11-25.md`, `docs/sessions/2026-11-28.md`,
   `docs/reviews/market-readiness-*`, `docs/reviews/pr-review-2026-11-28/`, `docs/reviews/week49-*`,
   this plan.
2. Do not commit `.codegraph/`, `graphify-out/`, `roof-texture.png`, `docs/qr-builder.png`. Delete the QR
   PNG. Ask the owner whether `.codegraph/` and `graphify-out/` go into `.gitignore` (a one-line add).
3. Remove the six merged worktrees: `bhagdori-insta`, `bhagdori-ladder`, `bhagdori-terrain`, `bhagdori-v1`
   and the two `.claude/worktrees/worktree-agent-*`. Then `git worktree prune` and `git branch -d` for
   their merged local branches.
4. Spikes: push `claude/bhaaag-two-phase` (8 commits), then remove the `bhagdori-spikes` worktree.
5. Hero: commit nothing new; keep the worktree until D4 is answered, then push and remove it.
6. Session files: start `docs/sessions/2026-11-30.md` with a numbered pending list built from evidence
   section 3 (items 1-26), so "what's pending" has one answer.
7. Mark the old planning docs (`strategy-tracks.md`, `three-track-plan.md`, `work-breakdown.md`,
   `zipline-plan.md` section 8) as history at the top, one line each. They are not status trackers.

## 7. Risks, and what would change this plan

- **The migration theory is wrong** (runs are empty because nobody set a name): then D0 is still safe
  (idempotent), and B2 finds the real cause on Monday. If B2 fails after the migrations, the leaderboard
  becomes Tuesday's first task (Haiku to diagnose, Sonnet to fix).
- **Remote config changes the hash.** `resolveCfg` overlays the live `game_config` table. If any live
  override is set, the hash differs from the pinned one and the seed does not help. B2 catches this.
- **The device test finds the first two minutes still broken.** Then Friday becomes bug-fix day only, and
  the finish screen slips to week 50. The stranger test still runs.
- **The phone frame time is bad** (High over 20 ms on iPhone 13): the stranger test runs on the tier the
  game picks, and week 50 becomes a performance week. Juice and the hero wait.
- **The chunk is over by more than 3 KB:** the owner must pick between a bigger cap and lazy-loading
  before Wednesday's finish screen adds bytes.
- **The owner cannot find 5 strangers this weekend:** 3 is the minimum worth running. Fewer than 3 means
  the release bar moves to next weekend, and nothing new is built in between.
- **Scope pull.** A new idea mid-week goes on the later list, not into an amendment. The 11-28 verdict
  counted 12 amendments in 22 days; this week should add none beyond D1.

## Decisions log

(Owner answers to D0-D8 go here, dated.)

- 2026-11-30 D0: owner said "Yes, apply them". Applied `chase_board` then `seed_cfg_versions_sprint`; `list_migrations` and `cfg_versions` confirm. B2 still pending (a live run).
- 2026-11-30 D1: yes (target player and success test as recommended). D2: hide Hay Run; the owner will build a new main level with the builder. D3: cap 260,000 B. D4: the owner WANTS the GLB hero (overrides park; non-goal amended in PRODUCT.md; must fit the cap). D7: "remove aim" = remove the aim hint while revamping the lobby per the gamified-lobby rule (owner message 2026-11-25 07:12 UTC: "Hints - jump icon move icon remove aim", then a loading screen with the hints after PLAY).
- 2026-11-30: owner asked for the leaderboard, lobby and hero work as ready-to-start sessions, to run after the usage limit resets.
- 2026-12-01 B2 finding (controller, read-only DB): `game_config` is empty and both build hashes are in `cfg_versions`, so the hash theory is closed. The real Classic cause: the board mounted only for GameMode `classic` (hidden Descent), so Nagarkot Home never posted. Fix on branch `claude/busy-morse-76078e`: per-level Classic boards (level id + per-level version), a visible "not saved" note, and seed migration `20261201000000_seed_cfg_versions_per_level` (NOT applied; needs owner yes). B2 Classic needs merge + gh-pages push + that migration. Chase can be checked on the live build now. Details: `docs/sessions/2026-12-01.md`.
- 2026-12-01: owner "Yes, apply it"; `seed_cfg_versions_per_level` applied live and confirmed in `cfg_versions`. B2 Classic now waits only on merging PR #65 and the gh-pages push.
- 2026-12-01: PR #65 (per-level Classic boards, "not saved" note) merged as df1f6ec; gh-pages push left to the owner (manual).
