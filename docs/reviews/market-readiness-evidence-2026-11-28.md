# Market-readiness evidence, Bhaaag (2026-11-28)

Factual evidence only, no recommendations. Each fact cites a file (path:line) or a commit. Sources read: `PRODUCT.md`, `docs/lean-scope.md`, `docs/sessions/*.md`, `CLAUDE.md`, `docs/adr/0009-mobile-budgets.md`, `docs/graphics-spec.md`, `docs/art-style-guide.md`, `docs/session-state.md`, `config/queue/bhagdori.yaml` (sandbox), `src/`, and the spikes worktree `/Users/rubenk/projects/sandbox/workspaces/bhagdori-spikes` (branch `claude/bhaaag-two-phase`).

Not done in this pass: the live URL was not loaded in a browser; `pnpm build` and `pnpm test` were not run (the brief forbids writes outside this file, and `pnpm build` rewrites `dist/`). Numbers below come from docs and session logs, marked as such.

---

## 1. What ships today

**Live URL:** https://rubenkaksh.github.io/bhaaag/ (`PRODUCT.md:7`). Hosting is GitHub Pages legacy mode serving branch `gh-pages`, pushed by hand (`CLAUDE.md` Locked decisions; queue card T333 note in `config/queue/bhagdori.yaml`). The last recorded manual push is `gh-pages 9355269`, 2026-11-20 (`docs/sessions/2026-11-20.md:19`). Later `main` work (e.g. PR #61 on 2026-11-25, `docs/sessions/2026-11-25.md:4`) was phone-tested on a LAN preview, not on the live URL. **Not verified:** what the live URL serves today.

**Lobby on `main` (code as shipped to main):**
- Mode switch: two public modes, Classic and Dragon Chase, from `MODE_DEFS` (`src/app/modes/registry.ts:52-73`, both `enabled: true`).
- Classic row (`src/app/modes/levels.ts:29, 67`): `SHOW_LEGACY_LEVELS = false` (`levels.ts:29`). Visible: Nagarkot Home (default, `levels.ts:22`), Hay Run (`levels.ts:33-34`, added to default row by commit `f742e56`), shipped builder levels (none exist: `content/builders/` contains only `.gitkeep`), and saved builder-library levels flagged visible.
- Hidden (not deleted; flag re-enables them, `levels.ts:24-28`): Classic L1 "Descent" (`levels.ts:37`), Home Street and Valley Run graph levels (`levels.ts:38-41`, data in `src/content/graph/info.ts:17-18`), Nagarkot Run (`levels.ts:43`), Cloud Village (`levels.ts:44`), the local builder level.
- Old URLs (`?mode=g:home-street`, `?mode=village`, `?mode=strategy`) fall back to Nagarkot Home when the level is not in the visible list (`levels.ts:89-95, 135-136`).
- Builder (`?builder`, `content/builders` flow): tool present, `src/adapters/builder/builderPage.ts`; zero shipped levels (`content/builders/` is empty apart from `.gitkeep`).

**Status per item.** Basis: session logs, queue cards, and whether the code is reachable from the lobby. "Playable-rough" means it runs but has open phone bugs or DRAFT cards. None of these has a device check recorded except where noted.

| Item | Reachable on main | Status | Basis |
|---|---|---|---|
| Nagarkot Home (default Classic level) | Yes (`levels.ts:22`) | Playable-rough | Owner phone screenshots 2026-11-25: cannot climb ladder, gets stuck, camera inside geometry (`docs/sessions/2026-11-25.md:10-12`). Ladders are render-only decor (`2026-11-25.md:11`). Cards T351 (terrain clip) and T352 (stuck on wall edge) are DRAFT. |
| Hay Run (graph level, parkour-first) | Yes (`levels.ts:33`) | Playable-rough | Merged PR 56, "not verified on device", jump edges are touch-only and the bot cannot play jumps (`docs/sessions/2026-11-20.md:17-20`). |
| Dragon Chase (endless score mode) | Yes (`registry.ts:62-70`) | Playable, rough | Shown on lobby with the owner's phone test of 2026-11-25 ("lobby ... and game load fine", `2026-11-25.md:4`). 3D dragon T304 DONE (queue). Ribbon dragon T331 and dragon catch art T326 DRAFT. |
| Classic leaderboard (best time) | Yes | Finished for L1 | Supabase migration applied, PR #54 (`docs/sessions/2026-11-19.md:9,12`); merged in tranche 1e2bff8 (`2026-11-20.md:2`). Queue card T339 still reads DRAFT (conflict, see section 7). |
| Home Street (`g:home-street`) | No (hidden) | Rough, never hand-played | Owner "Dont see any home street" (2026-11-15). Hand play-through T318 is DRAFT. Visual cards T319, T320, T323 DRAFT. |
| Valley Run (`g:valley-1`) | No (hidden) | Rough | Red hill floor fixed (T314 DONE); pixel shimmer T315 DRAFT; invisible trampoline noted as a bug (`queue` T317). |
| Nagarkot Run (`strategy`, 100-house maze) | No (hidden) | Rough, bugs in phone test | Houses, windows, height cards T308/T309/T311 DONE. Owner's 2026-11-18 phone test: hero died on the zipline when legs touched the hazard band (`docs/sessions/2026-11-18.md:42`). Strategy level test: queue T327 says 3 of 6 `strategyLevel` tests fail (as of 2026-11-15). |
| Cloud Village (`village`) | No (hidden) | Rough | T297 DONE. T307 DRAFT: a 0.5 m zigzag fails the frozen-aim bot, "flat lanes make the level an L1 clone in the sky" (queue). T325 DRAFT: backdrop ring upside down. |
| Classic L1 "Descent" (`l1`) | No (hidden) | Finished as data, hidden | Frozen level (`levels.ts:37`, `lean-scope.md` Amendment 2026-11-13). |
| Sprint (run speed to 11 m/s) | Yes, in Classic and Chase | Finished in code, not device-checked | Merged 2026-11-20 (`docs/sessions/2026-11-20.md:3`); queue T334 still DRAFT (conflict). |
| Builder (`?builder`, library) | Yes, tool | Tool finished, no shipped levels | `content/builders/` empty; owner "supplies them" (`PRODUCT.md` Amendment 2026-11-17). |

**Hunting spikes (not in the main build).** Branch `claude/bhaaag-two-phase`, worktree `/Users/rubenk/projects/sandbox/workspaces/bhagdori-spikes`. Dev-only page `spike.html`; `docs/spikes/playable.md:3, 7-8`: "Not in the production build, not linked from the lobby."
- Horse + bow and bike + rifle **ride and camp**: playable-rough. Bot-verified (horse wins 10 of 20 nights, bike 15 of 20, `playable.md:29`). No creature art (placeholders), no sounds or hit feedback (`playable.md:37`), "Not verified on device" (`playable.md:33`).
- Trails (THREE.Terrain, 3 lives): stub-to-rough. Built and committed locally, uncommitted on `claude/bhaaag-two-phase` (`docs/sessions/2026-11-27.md:31-49`); owner has not answered the two-phase question (`2026-11-27.md:32`).
- Two-phase obstacles and painted heightmap (`2026-11-27.md:51-56`): uncommitted.
- "No limits" look spike `src/spikes/view/ultra.ts` (`docs/spikes/ultra-look.md`): prototype, uncommitted, SwiftShader only.
- Earlier pushed branch `origin/claude/bhaaag-hero-spikes-0a5eiv` @ 1968cde (`handoff-local.md:3`): not merged, no PR.

---

## 2. Scope growth over time

**Original (lean scope), decided 2026-11-06** (`docs/lean-scope.md:3, 7-9, 17`): "Open the link, play one hand-tuned Kathmandu rooftop descent in under 2 minutes." Dropped: GLB pipeline, validator, level select, multi-level content, "exactly ONE level (L1)". Budget: JS under ~600 KB gz, primitives only.

**Amendments and additions in order** (dates from the amendment headings):

| Date | Change | Source |
|---|---|---|
| 2026-11-09 | Graphics overhaul: small baked textures, clutter, atmosphere on Medium/High | `lean-scope.md:22-23` |
| 2026-11-10 | Portrait allowed (no rotate overlay); second mode Dragon Chase (score, endless) | `lean-scope.md:25-26`; `PRODUCT.md` |
| 2026-11-10b | Strategy maze: one generated ~100-house Nagarkot to Bhaktapur level, fixed zipline, trampolines, cushions, graph with dead ends | `lean-scope.md:28-49`; `PRODUCT.md:19-23` |
| 2026-11-12 | Cloud Village, a "fourth mode", one hand-placed level | `lean-scope.md:51-52`; `PRODUCT.md:25-29` |
| 2026-11-13 | Graph levels: each a lobby entry, built from `content/graphs/*.graph.json` (ADR 0013); parkour moves (T312 DONE) | `lean-scope.md:54-61`; `PRODUCT.md:31-34` |
| 2026-11-15 | Runtime texture caps per tier: Low 150 KB, Medium 300 KB, High 600 KB | `PRODUCT.md:29, 57` |
| 2026-11-17 | ADR 0016: exactly two modes (Classic, Dragon Chase); everything else is a Classic level behind a registry | `PRODUCT.md:60-63`; `docs/adr/0016-two-modes.md` |
| 2026-11-17b | Classic time mode with leaderboard; Supabase; login optional; sprint; gyroscope spike | `PRODUCT.md:65-70` |
| 2026-11-17e/f | Exactly one new Classic level (Home Street houses), no spiral; other levels hidden, not deleted | `PRODUCT.md:72-79` |
| 2026-11-17g | Initial JS chunk budget 255,000 B gz (replaces 215 KB and 264,521 B) | `PRODUCT.md:81` |
| 2026-11-18 | Home Street houses built; soft-landing ground rule; remote tuning overrides ("make all tuning values overridable remotely", `docs/sessions/2026-11-18.md:135`) | `2026-11-18.md:107, 135, 150-152` |
| 2026-11-19 | Leaderboard L1 migration; remote config; CSP build step | `2026-11-19.md:9, 18, 69` |
| 2026-11-20 | Hay Run in default Classic row; sprint and leaderboard merged; PR 56 (C1/C2/C3 house archetypes, camera tilt assist) | `levels.ts:33`; `2026-11-20.md:2-3, 17` |
| 2026-11-25 | Owner orders: gamified lobby (icons, loading-screen hints); ladders "make them climbable" (new mechanic) | `2026-11-25.md:9-11` |
| 2026-11-27 | Hunting spikes (horse, bike) started, kept off the main build | `docs/sessions/2026-11-27.md` (spikes worktree) |

**Net:** the lean scope allowed one level and one mode. `main` now has two modes, about 7 hidden Classic level entries plus 2 visible by default (Nagarkot Home, Hay Run), a leaderboard, remote config, a builder, sprint, and a dev-only hunting spike branch. The `PRODUCT.md` non-goal list still says "no multi-level content" and "no level select" (`PRODUCT.md:42-44`); amendments lift these in pieces. Queue card T346 ("amend PRODUCT.md") is DRAFT (`bhagdori.yaml`).

---

## 3. Owner feedback from playtests (dated, quoted)

Praise is rare in the record. The quotes below are the only explicit positive or accepting statements found; most entries are complaints or orders.

**Complaints and bug reports**
- 2026-11-07: "we need walkable roofs as well" (added walkable roofs, kept sloped ones; `CLAUDE.md` Misreads).
- 2026-11-08: "tall buildings" meant the 2-3 storey rule (`CLAUDE.md` Misreads).
- 2026-11-11: "Pls revert it" (camera-angle change reverted; `CLAUDE.md` Camera and dragon).
- 2026-11-13, phone screenshots: "houses are missing windows" (`config/queue` T309); "same sized houses, cap at 2 storeys" (T308).
- 2026-11-13: whole Valley Run hill renders red (T314); "pixel glitches (shimmer / z-fighting)" on phone (T315, no screenshot supplied).
- 2026-11-13: "climb animation is needed, its so sudden right now" (T316).
- 2026-11-13: red "ERR Script error. @:0" banner on iPhone (T310, low priority).
- 2026-11-15: "Dont see any home street" (`CLAUDE.md` Done = phone-visible).
- 2026-11-17: "still glitching" (`CLAUDE.md` Done = phone-visible); the deck stripes and red borders reproduced in swiftshader (`docs/sessions/2026-11-17.md:4`).
- 2026-11-18: hero died mid-zipline when legs touched the lethal hillside band (`docs/sessions/2026-11-18.md:42`); camera did not readjust at the nagarkot-home bend (`2026-11-18.md:81`).
- 2026-11-20: "hero stands on thin air at some spots (Nagarkot Home)"; "lobby in landscape: could not reach mode switch" (`docs/sessions/2026-11-20.md:8`). Air bug not reproduced (`2026-11-20.md:14`).
- 2026-11-25: four phone screenshots of Nagarkot Home: "can't climb ladder; stuck; camera below/inside graphics" (`docs/sessions/2026-11-25.md:10-12`).

**Accepted fixes after phone tests (rules the owner ordered)**
- 2026-11-18: "ground is not hazard anymore on soft landings and short jumps but will result in really slow walking and some option to climb back to roofs" (`docs/sessions/2026-11-18.md:152-153`).
- 2026-11-13: "trampoline was invisible, but that could be a good hide during strategy maze game" (queue T317 note, `docs/sessions/2026-11-13.md:6`).

**Praise or acceptance (the complete set found)**
- 2026-11-25: owner phone-tested PR #61: "lobby (RESUME, Best score 185, Dragon Chase mode) and game load fine on iPhone" (`docs/sessions/2026-11-25.md:4`). Fixes "work as far as seen". Owner has not said to merge.
- 2026-11-18: "fewer dead ends, more connectivity, suits time mode" (on a level change, `docs/sessions/2026-11-18.md:107`).
- 2026-11-27: owner "Yes, trial horse" and "Yes, build it" (spikes `docs/sessions/2026-11-27.md:16, 32`).
- 2026-11-28: "What would it look like if we remove all limits ... I want to see a visual spike" (`docs/spikes/ultra-look.md:3-4`, spikes worktree).

**Owner direction on scope (not feedback on quality)**
- 2026-11-25: "Gamified lobby = a rule for the game" (`2026-11-25.md:9`).
- 2026-11-27: "Owner said lazy-loading is not needed now" (`docs/spikes/handoff-local.md:10`, spikes worktree).

---

## 4. Performance facts

**Budgets, binding (as written)**
- Total JS gz: ~600 KB (`PRODUCT.md:15, 17`; `lean-scope.md:17`). Total measured in sources read: none.
- Initial chunk gz: 255,000 B (`PRODUCT.md:81`, Amendment 17g). ADR 0009 says 215 KB (`docs/adr/0009-mobile-budgets.md:14`). The two documents disagree; PRODUCT.md is the later one.
- Per-frame JS <= 4 ms at 4x CPU throttle; instanced meshes <= 24; additive meshes <= 5 (`docs/adr/0009-mobile-budgets.md:14-16`).
- Draw calls and triangles per tier, ADR 0009 table (`docs/adr/0009-mobile-budgets.md:8-12`):

| Tier | Pixel ratio cap (coarse / fine) | Main calls | Shadow calls | Triangles (main + shadow) |
|---|---|---|---|---|
| Low | 1.0 / 1.5 | <= 55 | 0 | <= 60k |
| Medium (phone default) | 1.25 / 2 | <= 70 | <= 14 | <= 110k |
| High | 1.5 / 2 | <= 85 | <= 24 | <= 170k |

**Pixel ratio caps in code:** `src/adapters/render/graphicsTier.ts:181-185` (`PIXEL_RATIO_CAP`: low [1, 1.5], medium [1.25, 2], high [1.5, 2]). Applied in `src/adapters/render/scene.ts:218`. Governor: average frame > 20 ms drops auto-tier to Low (`graphicsTier.ts:176, 208`).

**Initial chunk history (gz, bytes)**

| Date | Value | Source |
|---|---|---|
| 2026-11-17 | 264,521 (T333 baseline) | `docs/session-state.md:31` |
| 2026-11-17 | 252,890 after lazy-loading graph levels, builder, Cloud Village | `docs/session-state.md:31` |
| 2026-11-18 | 248,228 / 247,499 | `docs/sessions/2026-11-18.md:16, 38` |
| 2026-11-19 | 252,743 | `docs/sessions/2026-11-19.md:77` |
| 2026-11-25 | 256,483, cap 255,000; main already 256,152 | `docs/sessions/2026-11-25.md:6` |
| 2026-11-27 (spikes branch) | 257,593 (+978 from the hero look) | `docs/sessions/2026-11-27.md:7`; `docs/spikes/hero-look.md:23` |

The owner's decision on the cap is recorded as pending (`2026-11-25.md:6`). Breakdown from 2026-11-17 minified JS of 909 KB: three.js 413 KB (about 45%), zod 88 KB (`docs/session-state.md:34`).

**Measured draw calls and triangles (SwiftShader, not a device)**
- Main, Low, 2026-11-18: 22-25 draw calls, about 68k triangles (`docs/sessions/2026-11-18.md:16`); 22-28 calls (`2026-11-18.md:38`). The ~68k figure is above the ADR 0009 Low cap of 60k (`ADR 0009` line 10).
- Graphics spec caps repeat ADR 0009 (`docs/graphics-spec.md:62-63`).
- Spikes branch, SwiftShader: zipline hero 1,437 tris Low, 2,432 High, 6 draws (`docs/spikes/hero-look.md:20`). Horse + bow rider 2,831 Low, 22 draws. Bike + rifle 2,294 Low, 16 draws (`hero-look.md:21-22`). Playable ride about 24-36 calls and 20-28k tris; camp about 30 calls (`docs/spikes/playable.md:34`). Trails: horse 79k tris, bike 120k tris High before chunking (`docs/sessions/2026-11-27.md:47`).

**Texture budgets**
- Runtime texture bytes per tier: Low 150 KB, Medium 300 KB, High 600 KB (`PRODUCT.md:29, 57`); test `tests/adapters/textureBudget.test.ts` (`queue` T323). On 2026-11-20 a clay tile "overrode Home Street roof_home and broke the 150 KB Low budget" and was re-added on its own piece (`docs/sessions/2026-11-20.md:18`).

**Device evidence**
- None recorded. ADR 0009: "the measured numbers are SwiftShader draw/triangle counts, not device frame times" (`docs/adr/0009-mobile-budgets.md:62`). Hand-tested on iPhone only by the owner's screenshots; no frame-time numbers in any session note. `docs/sessions/2026-11-12.md:6`: "real phone frame time with 100 houses" open. `docs/spikes/playable.md:33`: "No iPhone or Android check yet ... frame rate on Low and High".
- Target device: iPhone 13 is the High target (`CLAUDE.md` Look).

**Tiers**
- Three tiers, Low / Medium / High, in `src/adapters/render/graphicsTier.ts`. Auto-chosen tier above Low drops if the warmed-up average frame is slower than 20 ms (`graphicsTier.ts:176, 208`).
- Low hides small decor: rails, canopies, brackets, planters and others (`graphicsTier.ts:190-207`).
- Post-processing is lazy-loaded: `src/adapters/render/postFx.ts`; bloom only High fine-pointer (ADR 0009:24-26).
- Shadow casters opt-in (ADR 0009:30-32). Normal maps High only (`graphicsTier.ts:166`).

---

## 5. Feel and juice inventory (grep of `src/`)

| Feature | Present? | Where / evidence |
|---|---|---|
| Audio, sound effects | Present (procedural, no audio files) | `src/adapters/audio/sfx.ts` (class `Sfx`, methods `unlock`, `fire`, `attach`, `land`, `die`, `wind`, `roar`, `dispose`) |
| Background music | Absent | grep "music" in `src/`: no matches |
| Camera shake and FOV kick | Present | `src/adapters/render/cameraFx.ts:3-19` (deterministic shake, landing kick `SHAKE_LAND` 0.1) |
| Particles | Partly: one dust ring per event | `src/adapters/render/dustPuff.ts` (landing, jump, death ring, 0.4 s). Dust points and god-ray cards only on Medium/High fine pointer (`docs/adr/0009-mobile-budgets.md:27-28`) |
| Speed lines | Absent | grep "speed line" in `src/`: no matches |
| Hit-stop / slow motion | Config only, unused | `src/core/config.ts:131-132, 341-342` (`slowmoScale` 0.35, `slowmoSec` 0.4). No other reference to `slowmo` in `src/` |
| Haptics / vibration | Absent | grep "vibrate" and "haptic" in `src/`: no matches |
| Hit flash, damage feedback | Partly | Chase danger flash `src/adapters/ui/chaseDanger.ts`; HUD flash `src/adapters/ui/hud.ts` |
| Score | Present | Dragon Chase score rules `src/app/modes/registry.ts:31-34` (higher is better). Chase scored in ticks (`docs/sessions/2026-11-19.md:75`) |
| Timed best (Classic) | Present | `src/app/modes/registry.ts:22-28` (`TIMED_RULES`, lower is better); local best in localStorage `registry.ts:98-114` |
| Medals or ranks | Absent | grep "medal" in `src/`: no matches |
| Ghosts (replay of best run) | Absent | grep "ghost" hits only CSS class `touch.css:82` |
| Leaderboard, local | Present | `src/app/leaderboard.ts:43` (`createLocalLeaderboard`) |
| Leaderboard, online (Supabase) | Present, opt-in by env | `src/app/online/index.ts` (`appOnline()` line 256; `BoardRow`, `FriendRow` lines 37-42); `.env.production` has `VITE_SUPABASE_URL` and `VITE_SUPABASE_KEY` (names only); migration `supabase/migrations/20261119000000_leaderboard_v1.sql` applied (`docs/sessions/2026-11-19.md:9`) |
| Friends | Partly | `FriendRow` type (`online/index.ts:42`); `supabase/tests/friends.sql` (L5) passes on scratch Postgres (`docs/sessions/2026-11-19.md:62`) |
| Login (Google / Facebook) | Absent | "Google/Facebook login does not exist (plan only)" (`docs/sessions/2026-11-20.md:4`) |
| Unlocks or progression | Absent | grep "unlock" hits only the audio unlock (`sfx.ts:115`, `game.ts:1359`). `PRODUCT.md` allows per-level progression for best times only |
| Remote config | Present | `src/app/remoteConfig.ts` (clamped allow-list, `docs/sessions/2026-11-19.md:18`) |
| Tutorial or onboarding | Absent as a tutorial | grep "tutorial" / "onboarding" in `src/`: no matches |
| How-to-play strip in lobby | Present | `src/adapters/ui/lobby.ts:91` (`<div class="how">`); card T273 DONE |
| Route hint (shows next zipline) | Present | `src/app/hint.ts:52` (`pickHintAnchor`); HUD in `src/adapters/ui/hud.ts`; card T299 DONE |
| Lobby key art | Procedural only | Ship lobby uses CSS/SVG; owner ChatGPT key art T326 DRAFT |
| Loading screen with hints | Absent | Owner order 2026-11-25 (`2026-11-25.md:9`); not built |

---

## 6. Visual consistency

**Style documents**
- `docs/art-style-guide.md` (2026-11-08): a Sonnet draft comparing FLUX references to a target `ui-reference.webp`. "Not yet judged by Opus" (line 3). Lists gaps: roofs "duller and flatter", plaster "too pure white or pastel", balconies "thin, ornate" (lines 6-15). Palette and shape rules at lines 17-27.
- `docs/graphics-spec.md`: tiers and caps, pointing to ADR 0009 for budgets (lines 56-63).
- Spikes: `docs/spikes/hero-look.md` (2026-11-27), a shared look for the zipline hero and the riders. Owner decisions D1(b), D2, D3 (lines 5-9). "Not verified on device" (line 29). Primitives cannot match: cloth, leather, fur, fingers, faces (lines 25-26).
- Spikes: `docs/spikes/ultra-look.md` (2026-11-28, spikes worktree). **Scope note:** this spike is a horse-and-bike rider look (`spike.html?spike=horse|bike&gfx=ultra`), not the zipline hero or the Bhaaag dragon. Findings: rendering "closes the light/finish gap"; remaining gap is geometry: boxy legs, faceted joints, no fingers, flat face, no mane (lines 33-35). Ranked holdbacks: no 3D models of the GPT designs; primitives; phone GPU; bundle size; locked "stock materials only" decision; no rigged animation (lines 39-55). Not verified on device (line 57).
- GPT reference images are "NOT on this Mac" (`docs/sessions/2026-11-27.md:57`, spikes worktree). Prompts for them: `docs/spikes/image-prompts.md`.

**Art sources available**
- `~/projects/sandbox/workspaces/vidanta3d/assets/models`: 35 GLB files (counted with `find`). Known licences: `hero_base_rigged.glb` CC-BY, pagoda CC-BY, platform CC-BY (`docs/session-state.md:5`). Used for Bhaaag only as reference, not in the build (GLB rule, `docs/lean-scope.md` item 4).
- `art/` in the repo: 352 MB, gitignored by rule (`CLAUDE.md` Repo weight). Subfolders: `experiments/`, `refs-2026-11-20/` (owner-generated clay tile, `2026-11-20.md:18`), `shots/`.
- `~/projects/sandbox/workspaces/assets-gamedev`: evaluated 2026-11-27. Only the wild-west horse (`horse.glb`, rigged, 1,416 tris, no gallop clip) and the campfire fit (`docs/spikes/README.md:57-58`, spikes worktree). Recommendation there: keep primitives, optional horse and campfire trial.
- TripoSR image-to-3D: dragon result was "a blob with no face" (`CLAUDE.md` Look).

**Owner resources:** the brief states the owner has no artists and paid image-to-3D is on hold. No repo file names an artist.

---

## 7. Open items

**Queue** (`/Users/rubenk/projects/sandbox/config/queue/bhagdori.yaml`, 569 lines, 63 cards)
- DONE: 18
- DRAFT (open): 44
- SUPERSEDED: 1 (T290, `bhagdori.yaml` line 24)
- Priority: the file has no priority field. Searching for `P0`, `P1`, `P2` or `priority` finds only text inside titles and notes (lines 202, 209). Cards cannot be counted by priority from this file.
- Status conflicts with session logs: T339 (Classic leaderboard) and T334 (sprint) are DRAFT in the queue but merged per `docs/sessions/2026-11-20.md:2-3`. T305 is DRAFT and marked blocked on owner input (`bhagdori.yaml`). T333 says the frozen baseline is "about 268 KB"; measured values in section 4 differ.
- Blocked on the owner: T326 (owner ChatGPT image), T318 (needs a phone), T305 (owner level-graph spec), T317 (design approval).
- Open owner decisions named in docs: initial-chunk cap (`docs/sessions/2026-11-25.md:6`); PR #61 merge (`2026-11-25.md:4`); the owner's "remove aim" instruction, which was cut off (`2026-11-25.md:9`).

**Failing tests**
- Known failure: `routeBot` "plays nagarkot-home" fails on committed code and is pre-existing (spikes worktree `docs/sessions/2026-11-27.md:48`). Not re-run here (`pnpm test` not executed).
- Queue T327: 3 of 6 `strategyLevel.test.ts` tests fail against `src/content/strategy/gen.ts` as of 2026-11-15, on a parked branch (`bhagdori.yaml`). Not re-run here.
- Last recorded gate counts: 927 tests on 2026-11-20 (`docs/sessions/2026-11-20.md:13`); 1,060 tests on the spikes branch 2026-11-27 (`docs/sessions/2026-11-27.md:21`).

**Not verified anywhere in the record:** device frame time on iPhone or Android; live-site behaviour after 2026-11-20; touch feel and thumb reach (spikes and main).

---

## Gaps in this evidence

- Sections 1 and 4: the live URL was not loaded, and no fresh `pnpm build` was run. Bundle numbers are from session logs, dated in section 4.
- Section 7: test failures are taken from docs and cards; not reproduced.
- "What makes an awesome game" (owner's question) has no source in the repo. `PRODUCT.md` lists success tests (`PRODUCT.md:17, 22, 34, 78`), but no playtest measurement of them exists in the record.
