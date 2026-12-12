# PR review verdict (2026-11-28): PR #61 and PR #64

Seat: Opus review, from `evidence.md` plus spot checks in source (PR #64 checkout `bhagdori-v1` at 5e490da;
PR #61 via `git show origin/claude/instagram-ready:<path>`). No gates run. Nothing here is verified on a device.

## Verdicts

| PR | Verdict |
|---|---|
| #61 (PLAY loading/retry, OG/meta, WebGL guard) | **MERGE** (two nits, optional) |
| #64 (T352 wall-hang, edge slip, ladders, terrain breaks, builder) | **MERGE AFTER FIXES** (one should-fix in core, one should-fix to measure) |

No blockers found in either PR.

---

## PR #64 findings

### 1. should-fix: stale wall normal drives the new wall jump
- `src/core/sim.ts:803-806` (wallHit) writes `hangNx/hangNz` only when `scratchHit.ny === 0`; nothing else ever
  resets them (only writers: sim.ts:780, 804-805; `releaseHero` sim.ts:565 does not clear them).
- `hangStep` (sim.ts:831-840) now uses them for the wall jump: `s.vx = wnx * jumpFwd`, `s.yaw = atan2(wnx, wnz)`.
- Failure: in one run the hero hangs on wall A (normal +x) and wall-jumps. Later a rope ride is `blocked`
  (sim.ts:707) by an eave underside or the AT_END probe (sim.ts:726) hits a face with `ny !== 0`. `wallHit` sets
  HERO_HANGING but keeps A's normal. A tap of JUMP then launches the hero along +x, away from a wall that is not
  there (often off the roof). Before this PR the jump followed yaw.
- Smallest fix: in wallHit add `else { s.hangNx = 0; s.hangNz = 0; }` so the `wnx !== 0 || wnz !== 0` guard falls
  back to the old jump. Optional test: cling with ny = -1 after a wall hang, jump, expect no +x push.

### 2. should-fix (measure before merge): terrain breaks multiply the ground-mesh grid
- `src/adapters/render/decor/groundMesh.ts:107-116` adds every break to the x and z axis lists of a full
  `nx * nz` grid. `sunkBreaks` (`src/content/graph/place.ts:111-124`) emits 3 lines per rect edge, so 6 x-lines
  and 6 z-lines per patch and per merged sunk rect.
- Risk: each line spans the whole terrain, so 10-20 rects can add ~60-120 rows and columns, several times the
  stock vertex count, on graph levels (Home Street, Hay Run) on Low-tier phones. Not measured. Unverified size.
- Smallest action: the controller logs `ground.geometry.attributes.position.count` for hay-run and home-street with
  and without breaks. If it grows more than ~2x, clip break lines to the rect span (only add vertices near
  patches) or drop the `0` line and keep the ±0.25 pair.

### 3. nit: touch CLIMB held from the press can mantle and then jump on a near-threshold tap
- `src/adapters/input/touch.ts:172` now sends BTN_CLIMB from the first sample. The release at touch.ts:426 turns a
  press shorter than `CLIMB_HOLD_MS` (350, `tapGesture.ts:9`) into BTN_JUMP. The sim mantles at
  `climb.holdSec` = 0.35 s (`config.ts:382`, sim.ts:866-868). The thresholds are equal.
- Failure: the first sample's frame dt can count time from before the press, so `climbT` can pass 0.35 s while
  `dur` is still below 350 ms, a window of up to one frame (~16 ms, more on a hitch). The hero mantles, then the
  queued JUMP makes a roof jump. Rare. Not a stuck state.
- Smallest fix: set the release cut-off a frame under the sim's threshold (for example `dur < CLIMB_HOLD_MS - 20`),
  or drop the deferred JUMP when the hero is no longer HANGING. The core never reads BTN_CLIMB outside hangStep
  (sim.ts:862 is the only reader), so holding it after a mantle is harmless.

### 4. nit: `load.ts:182` `pushBoxes(w.ladders, data.ladders)` has no indent. Run prettier.

### 5. nit: new core literals `EDGE_CORE/EDGE_SLIP/EDGE_REST/LADDER_FEET_TOL` (sim.ts:92-101) are not in tuning.
The portable-core rule that required this was dropped by lean-scope item 1, so this is allowed.

### Rejected leads (checked, not bugs)
- **setTerrainBreaks clobbered by chaseRowsView.ts:45**: rejected. `ChaseRowsView` exists only when
  `isChase` (game.ts:305), and chase mode has no graph, so null is correct there. The only readers,
  `buildGroundMesh` (via placeDecor.ts:1003) and `buildGully` (levelView.ts:334), run synchronously inside
  the same `buildLevelMeshes` call that set the value (levelView.ts:269). Same pattern as setTerrainField/Profile.
- **edgeSlip per-frame cost**: rejected. Two early exits (stick, speed). At rest it runs one extra
  `groundHeight` solids loop, and a second loop only while the centre is past the edge, which lasts about 0.1 s.
  That is negligible next to the existing per-frame `groundHeight` calls. The sequential x-then-z sweep is the
  normal pattern and is correct. Pull-back is toward the support (`step` is negative on the away vector) and stops
  once the 0.1 m core is supported.
- **levelOverrideFor double compileLevel in a silent catch** (main.ts:114-119): rejected as a bug. It is one
  compile per library PLAY, async, not per frame (`builderHome` uses `buildNodeSet`, not a second compile). The
  fallback to the stored level is deliberate. The cost of the silent catch: an old save that now hits a
  blocking validate error plays its stale stored level with no message. Acceptable.
- **Wall-jump direction**: hangN points from the wall to the hero (hero.ts:64), and mantleHero uses
  `atan2(-n)` to face the wall, so `atan2(n)` faces away. Consistent.
- Core imports: only `ladderAt, World` from `./world`. No three or DOM. No camera-angle changes. Stock material in
  gully (MeshLambertMaterial).

---

## PR #61 findings

### 1. nit: immersive and orientation retry run twice on the pending path
- `src/app/main.ts` (PR61) `play()`: `requestImmersive()` and `orientation.setPref(pref())` run before the
  `tuningSettled` check. The settle callback re-enters `play(waiting)` outside the gesture.
- Checked effect: the second `requestFullscreen` rejects and is swallowed (main.ts:28-35, `.catch`). The second
  `setPref` resets `lockActive`, saves the same pref, fires listeners, dispatches `resize`, and retries `lock`. The
  lock either succeeds (already fullscreen) or fails into the CSS fallback, which only rotates when w/h disagree
  with pref. Benign, plus one extra resize and listener call per deferred start and per RESUME.
- The `?level=builder` deep-link `play()` also runs at module load with no gesture. It is harmless for the same
  reason.
- Smallest fix (optional): pass a `fromTap` flag, `play(sel, fromTap = true)`, and call `play(waiting, false)`
  from the settle callback and the deep link. Skip the two calls when it is false.

### 2. nit (unverified): OG and icon paths under the `/bhaaag/` base
- og:image and og:url are absolute with `/bhaaag/`, which is correct. `<link rel="icon" href="/favicon.png">` and
  apple-touch-icon rely on Vite rewriting public-dir URLs with `--base=/bhaaag/`. The controller checks
  `dist/index.html` after the build shows `/bhaaag/favicon.png`.

### Checked, fine
- The WebGL guard is clean: `createGameScene` is the first DOM- or GL-touching call in `startGame` (game.ts
  ~278, after world load only), so a throw leaves no HUD or listeners behind, and a retry is safe.
- Busy state never sticks. Every exit of `play()` either clears `setBusy` (resume, non-lazy, `.then`,
  `startFailed`) or hands off to a path that clears it. `if (starting) return` is unreachable while the button is
  disabled.
- **Bundle** 256,483 B vs the 255,000 B cap: this is not a reason to block. The PR adds +331 B over main
  (256,152 B), main is already over, nothing enforces the cap, and the owner decision is pending
  (`docs/sessions/2026-11-25.md`). Tell the owner. PR #64's initial-chunk delta is **not measured**: it changes
  sim, terrain and the lobby level list in the initial chunk. Measure it too.

---

## Merge order and main.ts

1. **PR #61 first.** It is small and self-contained, and it gives the error/retry UI that PR #64's builder plays
   rely on: a `levelOverrideFor` throw now lands in `startFailed`.
2. **PR #64 second**, after fix 1 and the mesh-size measurement (fix 2).

main.ts: `git merge-tree origin/claude/instagram-ready claude/v1-first-two-minutes` reports no conflicts. The
hunks are disjoint: PR #61 touches the import, `play()` and `startFailed`; PR #64 touches only the
`levelOverrideFor` library branch. The two also work together: the new recompile sits inside `prepare()`, so an
uncaught failure there shows PR #61's "Couldn't load the level" notice. Nothing to resolve by hand.

Housekeeping: local `main` in `workspaces/bhagdori` is 8 commits ahead of origin with the PR #64 builder
commits (b03f6f7 and the 7 before it), unpushed. After PR #64 merges, fast-forward or reset local main to
origin/main and do not push it separately.
