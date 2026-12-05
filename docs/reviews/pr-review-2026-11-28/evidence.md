# PR review evidence (2026-11-28): PR #61 and PR #64

Evidence only. No review verdicts, no edits, no gates run. Sources:
- PR #61: `pr61.diff` (this folder) and `git show origin/claude/instagram-ready:<path>`.
- PR #64: `pr64.diff` (this folder). Callers and tests were grepped in the PR #64 checkout
  `/Users/rubenk/projects/sandbox/workspaces/bhagdori-v1` (branch `claude/v1-first-two-minutes`), so line numbers for PR #64 are that checkout's.
- Line numbers marked "PR61 diff" refer to `pr61.diff`, not to a file.

Coverage: PR #61 src files COVERED: 4/4. PR #64 src files COVERED: 24/24 (enumerated from the diff headers: 24 files under `src/`).
Skipped by rule: docs/ files (PR #64: 4 docs, PR #61: 1 session note), binary `public/*.png` (PR #61: 4), `index.html` and `tools/brand-build.mjs` (PR #61, non-src).

---

## PR #61: lobby disable state, WebGL-unavailable error, startFailed

Files changed under src/ (4): `src/adapters/render/scene.ts`, `src/adapters/ui/lobby.css`, `src/adapters/ui/lobby.ts`, `src/app/main.ts`.
Non-src: `index.html`, `public/apple-touch-icon.png`, `public/favicon.png`, `public/icon-512.png`, `public/og.png`, `tools/brand-build.mjs` (new, dev-only, runs playwright; not in build), `docs/sessions/2026-11-24.md`.

### 1. Per-file change and exported functions with callers

**src/adapters/render/scene.ts**: adds `export class WebGLUnavailableError`, wraps `new WebGLRenderer` in try/catch inside `createGameScene`.
- `WebGLUnavailableError` (new export, PR61 diff line 104): callers: `src/app/main.ts` import only (PR61 diff line 11). Tests: NO TEST.
- `createGameScene(canvas)` (changed body): caller `src/app/game.ts:278` (`const gs = createGameScene(canvas);`, PR #64 checkout line). Tests: NO TEST (grep of tests/ for createGameScene is empty).

**src/adapters/ui/lobby.ts**: `Lobby` type gains `setBusy(label | null)` and `notice(text | null)`; new `#lobby-notice` `<p role="alert" hidden>`; `createLobby` returns them.
- `createLobby(root, h)` (changed return value): caller `src/app/main.ts:42`. Tests: NO TEST.
- `setBusy` and `notice` (new inner functions): callers are `play()` and `startFailed()` in main.ts (see below). Tests: NO TEST.

**src/adapters/ui/lobby.css**: `#lobby-play:not(:disabled)` hover/active rules, `#lobby-play:disabled` (opacity 0.75, cursor progress), `#lobby-notice` style. CSS only.

**src/app/main.ts**: `play(sel)` reordered; `startFailed(e)` new (not exported); imports `WebGLUnavailableError`.
- `play(sel)` (PR61 diff `@@ -130,13 +131,14 @@` and later hunks): caller is the lobby handler (main.ts, not re-grepped). Tests: NO TEST (DOM/async).
- `startFailed(e)` (new): caller `play()` (`.catch(startFailed)` and the non-lazy catch). Tests: NO TEST.

### 2. Hunks to look at (PR #61)

Per-frame / hot path: none. Lobby and startup code only.

Error handling (scene.ts, PR61 diff lines ~104-115):
```
export class WebGLUnavailableError extends Error {
  constructor(message: string, options?: { cause?: unknown }) {
    super(message, options);
    this.name = 'WebGLUnavailableError';
  }
}

export function createGameScene(canvas: HTMLCanvasElement): GameScene {
  let renderer: WebGLRenderer;
  try {
    renderer = new WebGLRenderer({ canvas, antialias: true });
  } catch (e) {
    throw new WebGLUnavailableError('WebGL unavailable', { cause: e });
  }
```

Error handling and state (main.ts, PR61 diff):
```
 function play(sel: Selection): void {
+  requestImmersive(); // must run inside the tap, so it goes before any wait
+  if (orientation.pref() !== 'auto') orientation.setPref(orientation.pref()); // retry the lock inside this tap
+  lobby.notice(null);
   if (!tuningSettled) {
     pendingPlay = sel;
+    lobby.setBusy('LOADING…');
     return;
   }
-  lobby.hide();
-  requestImmersive();
...
   if (!lazy) {
-    game = startGame(canvas, document.body, key);
-    runningId = id;
+    lobby.setBusy(null);
+    try {
+      game = startGame(canvas, document.body, key);
+      runningId = id;
+      lobby.hide();
+    } catch (e) {
+      startFailed(e);
+    }
     return;
   }
...
-    .catch(() => {
-      // Chunk fetch failed (offline): bring the lobby back instead of a black screen.
-      lobby.show();
-    })
+    .catch(startFailed)
...
+function startFailed(e: unknown): void {
+  lobby.setBusy(null);
+  lobby.show();
+  lobby.notice(
+    e instanceof WebGLUnavailableError
+      ? 'This browser can’t run 3D here. Open the link in Safari or Chrome.'
+      : 'Couldn’t load the level. Check your connection and tap PLAY to retry.',
+  );
+}
```
Observation for the reviewer (not a verdict): `requestImmersive()` and the orientation retry now run before the `tuningSettled` check, so they run on every tap, including the pending path. The `pendingPlay` path re-enters `play()` later, so these calls may run twice. Cross-checked: `pendingPlay` at main.ts line 61 in both branches; the settle callback at line 73-76 calls the waiting play.

Shared globals: `pendingPlay`, `tuningSettled`, `game`, `runningId`, `starting` (module-level in main.ts) read and written in `play()`; unchanged set, reordered only.

Lobby CSS and markup (lobby.ts, PR61 diff): `setBusy` sets `playBtn.disabled`; `notice` sets `noticeEl.hidden`. No per-frame code.

Magic numbers: none new in src/core (PR #61 does not touch src/core).
Core imports: none touched.
Load/async: `play()` lazy branch unchanged except `setBusy` and `.catch(startFailed)`.

### 3. Bundle note for PR #61 (initial chunk cap)

PR #61 body/measure: initial chunk 256,483 B vs cap 255,000 B (its session note `docs/sessions/2026-11-24.md`).
What the repo says about the cap:
- `PRODUCT.md:81`: "Amendment 2026-11-17g (owner decision, supersedes the 215 KB and 264,521 B figures in 17f): initial chunk budget is <= 255 KB gz (255,000 B, measured as the sum of gzip of each JS file index.html loads). T345 ... already brought it to 252,890 B ... Remaining headroom is about 1.5 KB."
- `PRODUCT.md:23`, `:29`, `:79` still show the older 215 KB and 264,521 B figures (superseded by line 81).
- `docs/plans/backdrop-polish.md:6`, `:157`: same definition, cap 255,000 B.
- `docs/builder-sync-plan.md:11`, `:122` (new in PR #64): cap 255,000 B, ~1.5 KB headroom.
- `docs/sessions/2026-11-25.md:6`, `:17`, `:26`: PR branch 256,483 B; main 256,152 B; "this branch adds 331 B. Main already exceeds the 255,000 B cap on this measure ... Owner to decide on the cap." Status: owner decision still pending.
- `docs/sessions/2026-11-17.md:73`: an earlier note already recorded the stack above the 255,000 B cap (265,282 B at that time).
Enforcement: no script or CI job checks the cap. Searched `tools/`, `package.json`, `.github/`, `vite.config.*`: no match for 255000, 255_000, "initial chunk", or gzip checks. The `scripts/` folder does not exist. So the cap is a manual measure, not a gate. This evidence did not re-measure the bundle (gates not run per job).

---

## PR #64: four parts

Files changed under src/ (24): builder adapter (`builderPage.ts`, `dress.ts`, `icons.ts`, `preview2d.ts`), input (`touch.ts`), render (`groundMesh.ts`, `gully.ts`, `heroPose.ts`, `levelView.ts`, `terrain.ts`), app (`game.ts`, `main.ts`, `modes/levels.ts`), content builder (`compile.ts`, `format.ts`, `hayFinish.ts` new, `model.ts`, `sample.ts`), content graph (`place.ts`), content house (`houseKit.ts`, `houseSpec.ts`), content (`load.ts`), core (`sim.ts`, `world.ts`).
Grouping as requested:
- (a) wall-hang T352 and edge-slip thin-air: `src/core/sim.ts`, `src/adapters/input/touch.ts`.
- (b) climbable ladders: `src/core/sim.ts`, `src/core/world.ts`, `src/adapters/render/heroPose.ts`, `src/content/house/houseKit.ts`, `src/content/house/houseSpec.ts`, `src/content/load.ts`, `src/content/graph/place.ts`, `src/content/builder/compile.ts`, `src/app/game.ts`.
- (c) terrain under patches: `src/adapters/render/terrain.ts`, `src/adapters/render/decor/groundMesh.ts`, `src/adapters/render/gully.ts`, `src/adapters/render/levelView.ts`, `src/content/graph/place.ts`, `src/app/game.ts`.
- (d) builder (8 commits): `src/adapters/builder/builderPage.ts`, `dress.ts`, `icons.ts`, `preview2d.ts`, `src/content/builder/*` (compile, format, hayFinish, model, sample), `src/app/main.ts` (levelOverrideFor), `src/app/modes/levels.ts`.

### 3(a). Wall-hang T352 and edge-slip (sim.ts, touch.ts)

Exports/functions changed:
- `edgeSlip(s, w, cfg, gh, dt)` (new, private, `src/core/sim.ts:316`). Caller: `src/core/sim.ts:1518` (in `moveFree`, grounded branch). Tests: `tests/core/edgeSlip.test.ts` (2 `it`s, via step). No direct unit test of edgeSlip.
- `wallHit(s, w, cfg)` (changed, `sim.ts:789`; new hangNx write at 804). Callers: `sim.ts:708`, `sim.ts:730`. Tests: `tests/core/stuckHang.test.ts` (diff `:3531`).
- `hangStep(s, input, world, cfg, dt)` (changed, `sim.ts:824`; wall jump block 831-840). Caller: `sim.ts:1113`. Tests: `tests/core/stuckHang.test.ts`, "a wall jump from a hang pushes off the wall".
- `moveFree` (changed, `sim.ts:1178`; edgeSlip call at 1518). Caller: `sim.ts:1115`. Tests: `tests/core/edgeSlip.test.ts`, `tests/core/ladder.test.ts`.
- `TouchInput.sample(out)` (changed body, `src/adapters/input/touch.ts:154`). Caller: `src/app/game.ts:646` (`input.sample(frame)`). Tests: NO TEST for this change (tapGesture.test.ts covers only CLIMB_HOLD_MS timing).

Hunks to look at:

Edge slip (sim.ts, new constants at 92, 99-101, and the call site):
```
const LADDER_FEET_TOL = 0.5; // m above the feet probed against ladder zones
...
const EDGE_CORE = 0.1; // metres: centre support radius
const EDGE_SLIP = 2.5;
const EDGE_REST = 0.5; // m/s: below this horizontal speed the hero counts as at rest
...
// Thin air: when only the rim of the footprint is on a solid top ...
function edgeSlip(s: HeroState, w: World, cfg: Tuning, gh: number, dt: number): void {
  if (stickMag >= STICK_MIN || s.vx * s.vx + s.vz * s.vz > EDGE_REST * EDGE_REST) return;
  if (groundHeight(w, s.px, s.pz, EDGE_CORE, gh + SLAB_TOL) >= gh - cfg.hero.stepUp) return;
  const r = cfg.hero.radius;
  let dx = 0;
  let dz = 0;
  for (let i = 0; i < w.solids.length; i++) {
    const b = w.solids[i];
    if (b.max.y < gh - SLAB_TOL || b.max.y > gh + SLAB_TOL) continue;
    if (!circleOverlapsAabbXZ(b, s.px, s.pz, r)) continue;
    dx += s.px - clampScalar(s.px, b.min.x, b.max.x);
    dz += s.pz - clampScalar(s.pz, b.min.z, b.max.z);
  }
  const l = Math.sqrt(dx * dx + dz * dz);
  if (l < 1e-6) return;
  const step = -(EDGE_SLIP * dt) / l; // toward the support
  const h = cfg.hero.height;
  s.px += sweepAxis(w, s.px, s.py, s.pz, h, r, 0, dx * step);
  s.pz += sweepAxis(w, s.px, s.py, s.pz, h, r, 2, dz * step);
}
...
      if (s.hill === 0 && groundRamp < 0) edgeSlip(s, world, cfg, gh, dt);
```
Per-frame note: `edgeSlip` runs every grounded frame in `moveFree`. Its early-exit checks (stick, speed) are cheap. When the hero is at rest, `groundHeight(...)` (a loop over solids) runs each frame, then a second solids loop runs only when the centre is off the top. Cost on phones is not measured.
Note on line 1518: `s.px` is updated by `sweepAxis` in the first call before the second call reads `s.px`/`s.py` for z (sequential, not symmetric). Reviewer should judge.
Also: `s.px += sweepAxis(... dx * step)` mutates the sweep inputs in the same expression for the z sweep (uses the updated `s.px`). Confirm intent.

Wall-hang face normal and wall jump (sim.ts 800-806, 826-846):
```
  // The face normal is kept even without a ledge, so a wall jump can push off it (T352).
  if (scratchHit.ny === 0) {
    s.hangNx = scratchHit.nx;
    s.hangNz = scratchHit.nz;
  }
...
  if (wasPressed(input, BTN_JUMP)) {
    // Wall jump (T352): push off the face. ...
    const wnx = s.hangNx;
    const wnz = s.hangNz;
    releaseHero(s, cfg, true);
    if (wnx !== 0 || wnz !== 0) {
      s.vx = wnx * cfg.release.jumpFwd;
      s.vz = wnz * cfg.release.jumpFwd;
      s.yaw = Math.atan2(wnx, wnz);
    }
    return;
  }
```
Note: `cfg.release.jumpFwd` exists (`src/core/config.ts`, `src/app/remoteConfig.ts`). `s.yaw = Math.atan2(wnx, wnz)` uses the yaw convention, not re-verified against heroPose.
Note: `hangNx`/`hangNz` are existing fields (`src/core/hero.ts:64`); `hangStep` line 830 also reads `hangNx` for the push-back, so this changes hang behaviour, not only wall jump.

Touch input (touch.ts, PR64 diff `@@ -166,8 +166,10 @@`, `sample()` at line 154):
```
       else if (this.pressMode === 'brake' && this.tapper.holding(now, BRAKE_HOLD_MS))
         buttons |= BTN_REEL;
-      else if (this.pressMode === 'climb' && this.tapper.holding(now, CLIMB_HOLD_MS))
-        buttons |= BTN_CLIMB;
+      // CLIMB is held from the press: the sim's own climb.holdSec times the mantle, so a hold
+      // waits one threshold, not this one plus the sim's (T352). A release before
+      // CLIMB_HOLD_MS still becomes a wall jump (onJumpUp).
+      else if (this.pressMode === 'climb') buttons |= BTN_CLIMB;
```
Observation: `CLIMB_HOLD_MS` is still used by the release path at touch.ts:424 (`if (this.pressMode === 'climb' && dur >= 0 && dur < CLIMB_HOLD_MS)`), so the import is not dead. Behaviour question for the reviewer: a short tap now holds BTN_CLIMB from the first sample, so the sim receives climb input before the release decides between wall jump and climb. The core handling of BTN_CLIMB on a short tap is not checked here.
Input handling: this change is per-frame (`sample()` runs every frame, game.ts:646).

Core constants: `LADDER_FEET_TOL`, `EDGE_CORE`, `EDGE_SLIP`, `EDGE_REST` are new literal constants in `src/core/sim.ts` (92-101), not in tuning.json. Core does not import three or DOM (the only import change is `import { ladderAt, type World } from './world'`).

Tests (PR #64 test diff): `tests/core/edgeSlip.test.ts` ("a hero at rest with its centre past a roof edge ...", "a hero standing just inside the edge stays..."); `tests/core/stuckHang.test.ts` ("a real hay-run edge hang leaves HERO_HANGING", "no hang on any solid or ramp face", "a wall jump from a hang pushes off the wall").

---

### 3(b). Climbable ladders (sim.ts, world.ts, heroPose.ts, houseKit, houseSpec, load, place, compile, game.ts)

Exports/functions changed:
- `ladderAt(w, x, y, z)` (new export, `src/core/world.ts:124`). Callers: `src/core/sim.ts:1461` (in moveFree). Tests: `tests/core/ladder.test.ts:12,51-55`.
- `World` class gains `ladders: AABB[]` (`world.ts`, field and constructor init). Callers: `world.ts` constructor; `load.ts` (pushBoxes); `place.ts` (world build); `sim.ts:1461` (`world.ladders.length`). Tests: `tests/core/ladder.test.ts` ("level JSON ladders load into world.ladders").
- `moveFree` (changed, `sim.ts:1178`): onLadder branch at 1461-1464. Tests: `tests/core/ladder.test.ts` ("holding the stick into the wall at the ladder ...", "outside the zone the hero never leaves ...", "a world without a ladder zone has no climb").
- `selectPose(st, inp)` (changed: CLINGING returns POSE_CLIMB when `inp.climbing`, `heroPose.ts:485`). Caller: `heroPose.ts:982` (in stepHeroPose). Tests: `tests/adapters/heroPose.test.ts:599` ("H9b climbing cling selects the climb pose").
- `writeClimb(st, inp)` (new private, `heroPose.ts:665`; called from stepHeroPose at 1031). Tests: `tests/adapters/heroPose.test.ts:599`.
- `stepHeroPose(st, inp, yaw)` (changed: one added call, 1031). Callers: `src/adapters/render/heroRig.ts:466`. Tests: `tests/adapters/heroPose.test.ts:65,88`; `tests/adapters/padBounce.test.ts:71`.
- `newHeroPoseInput()` (changed: `climbing: false` field). Callers: `src/adapters/render/heroView.ts:40`. Tests: `tests/adapters/heroPose.test.ts:77,84`; `tests/adapters/padBounce.test.ts:64`.
- `POSE_CLIMB` (new export, 9) and `POSE_COUNT` (now 10), `FADE_TAU` (10th entry 0.08). Tests: `heroPose.test.ts:18`, `:599`.
- `HeroPoseState.climbPhase` (new field, `heroPose.ts:436`). Tests: via heroPose.test.ts.
- `emitHouse(h, out)` (changed: ladder zone push, `houseKit.ts:54` onwards). Callers: `src/content/graph/place.ts:681,972`; `src/content/builder/compile.ts:650`; `src/adapters/render/decor/houseV2.ts` (comment only). Tests: `tests/core/ladder.test.ts:5` ("emitHouse pushes one zone for a house with a ladder"); `tests/content/houseKit.test.ts`.
- `LevelJsonDraft` type and `newDraft()` (changed: `ladders: []`, `houseSpec.ts`). Callers: `place.ts:679,970`, `compile.ts:635`, `houseKit.ts:27` (re-export). Tests: `tests/core/ladder.test.ts`, `tests/content/houseKit.test.ts`.
- `loadWorldFromObject(obj)` (changed: `ladders` pushed). Callers: `src/app/game.ts:270,272,274`; `src/content/builder/library.ts:125`; `src/content/builder/store.ts:35`; `src/content/load.ts:117`. Tests: `tests/core/ladder.test.ts` (load test).
- `startGame` (game.ts:205, changed: `hv.climbing` assigned at 1171 in the per-frame render sync). Callers: `src/app/main.ts:163,173,177,190,193`. Tests: NO TEST for startGame.

Hunks to look at:

Ladder zone in sim.ts (moveFree, 1459-1464):
```
  // Hillside climb: stick held into a house wall for climbHoldSec starts the climb to its ledge.
  // A ladder zone allows the same climb off the hillside.
  const onLadder = world.ladders.length > 0 && ladderAt(world, s.px, s.py + LADDER_FEET_TOL, s.pz);
  if ((hillG || onLadder) && stickMag >= STICK_MIN) {
```
Per-frame note: `ladderAt` loops over `world.ladders` each frame while the hero is in moveFree and the list is non-empty. Short loop, inclusive AABB test; no allocation.

Ladder geometry (houseKit.ts, emitHouse):
```
  // Ladder climb zone: from the wall face 0.7 m outward, ground to deck.
  if (h.ladder !== undefined) {
    const lr = faceRect(h, h.ladder, -0.45, 0.45, k, k + 0.7);
    out.ladders.push({
      min: [round6(lr.x0), round6(g), round6(lr.z0)],
      max: [round6(lr.x1), round6(deck), round6(lr.z1)],
    });
  }
```
Hardcoded -0.45, 0.45, 0.7 in the kit (not tuning).

Pose (heroPose.ts, writeClimb, 665-683 region):
```
function writeClimb(st: HeroPoseState, inp: HeroPoseInput): void {
  if (st.active === POSE_CLIMB && inp.dt > 0) {
    st.climbPhase = (st.climbPhase + inp.dt * CLIMB_HZ) % 1;
  }
  const o = copyRow(st, POSE_CLIMB, CLING_ROW);
  const r = st.rows;
  const a = Math.sin(st.climbPhase * TWO_PI);
  r[o + CH_HIPS_Y] += 0.015 * Math.abs(a);
  ...
```
Per-frame: yes (called every stepHeroPose). Allocation-free. Magic numbers (0.015, 0.3, 0.08, 0.25, CLIMB_HZ 1.6) are render-only, not core.

Game render sync (game.ts:1168-1172, per frame):
```
    hv.rolling = cur.rollT > 0;
    hv.sliding = cur.slideT > 0;
    hv.climbing = cur.mode === HERO_HANGING && cur.hillClimb === 1;
```
Shared state: `hv` is the hero view input object (per-frame write).

Place (place.ts, attempt, placeSegmentedOnce): ladders pushed with `...(draft.ladders.length > 0 ? { ladders: draft.ladders } : {})`. Note: the same spread appears in `compile.ts` (`compileLevel`) and `place.ts` (both `attempt` and `placeSegmentedOnce`). `attempt` at place.ts:671, called from place.ts:1203. `placeSegmentedOnce` at place.ts:850, called from place.ts:1188.

Load (load.ts, PR64 diff, `loadWorldFromObject`):
```
   ladders: z.array(boxSchema).optional(),   // line 85, indented at 2 spaces inside the object
...
+pushBoxes(w.ladders, data.ladders);        // line 182, no indentation
```
Cosmetic: the `pushBoxes` line has no leading indentation (prettier would change it). Function itself is fine.

Tests: `tests/core/ladder.test.ts` (ladderAt, moveFree climb, emitHouse zone, load into world.ladders).

---

### 3(c). Terrain under patches (terrain.ts, groundMesh.ts, gully.ts, levelView.ts, place.ts, game.ts)

Exports/functions changed:
- `setTerrainBreaks(b)` (new export, `src/adapters/render/terrain.ts:90`). Callers: `src/adapters/render/levelView.ts:269`. Tests: `tests/adapters/terrainMeshHelpers.ts:10,20,37`.
- `terrainBreaks()` (new export, terrain.ts, returns module global). Callers: `src/adapters/render/decor/groundMesh.ts:112,115`; `src/adapters/render/gully.ts:119`. Tests: via terrainMeshHelpers.ts.
- `buildGroundMesh()` (changed: break lines added to x and z axis lists, `groundMesh.ts:107`). Callers: `src/adapters/render/decor/placeDecor.ts:1003`. Tests: `tests/adapters/groundMesh.test.ts`, `tests/adapters/terrain.test.ts:55`, `tests/adapters/terrainMeshHelpers.ts:38`.
- `buildGully(world, patches)` (changed: ribbon split and bilinear `groundY`, `gully.ts:114-170` region). Caller: `src/adapters/render/levelView.ts:334`. Tests: `tests/adapters/gullyPatch.test.ts` (diff `:2341`, "ribbon is 0..0.5 m above the mesh"). No direct test of the new `bracket`/`groundY` closures.
- `buildLevelMeshes(world, opts)` (changed: calls `setTerrainBreaks(opts.graph?.breaks ?? null)`, `levelView.ts:264-269`). Callers: `src/adapters/render/scene.ts:434`; `src/adapters/render/chase/chaseRowsView.ts:45`. Tests: `tests/content/thinAir.test.ts:127`; `tests/adapters/terrainMeshHelpers.ts:37`.
- `BuildLevelOpts.graph.breaks` (new optional field, levelView.ts ~258). Callers: `src/app/game.ts:296` (`breaks: placed.breaks`). Tests: via terrainMeshHelpers.
- `placeSegmentedOnce(g, base)` (changed: sunk rects, profileField, field, breaks; `place.ts:850`). Callers: `place.ts:1188`. Tests: `tests/content/graphSunk.test.ts`, `tests/adapters/terrainUnderPatches.test.ts`, `tests/adapters/terrainPatchMesh.test.ts`.
- `mergeSunk(list)` and `sunkBreaks(sunk, patches)` (new, private, `place.ts:85` and `:111`). Callers: `place.ts` only. Tests: via graphSunk.test.ts.
- `PlacedLevel` gains `sunk?: SunkRect[]` and `breaks?: {xs, zs}`; `SunkRect` is a new exported interface (`place.ts:63-65`). Tests: graphSunk.test.ts.
- `startGame` (game.ts:293-296): passes `breaks: placed.breaks` into `buildLevelMeshes`. Callers and tests: see 3(b).

Hunks to look at:

Shared module global (terrain.ts, ~87-96):
```
let breaksNow: TerrainBreaks | null = null;

/** Sets (or clears with null) the extra mesh grid lines of a segmented graph level. */
export function setTerrainBreaks(b: TerrainBreaks | null): void {
  breaksNow = b;
}

export function terrainBreaks(): TerrainBreaks | null {
  return breaksNow;
}
```
Shared-state note: `buildLevelMeshes` sets this global on every call, including `chaseRowsView.ts:45` (`buildLevelMeshes(this.mini, { scenery: false })`), which passes no `graph`. That call sets `breaksNow` to null. Whether `buildGroundMesh`/`buildGully` read the right value depends on call order. This matches how setTerrainField/Profile already work (pre-existing pattern), but it is new state that the PR extends. Reviewer to judge.

Ground mesh (groundMesh.ts, 109-116):
```
  const zMin = terrainZMin();
  let zs = axis(zMin, TERRAIN_Z_MAX, 3, -156, 46, 1.12, [40, terrainValleyZ(), -104, 26, ...(terrainBreaks()?.zs ?? [])]);
```
Note: line 115 is over the repo's line width (not a bug, style only).

Gully ribbon (gully.ts, 116-165 region): new `bracket` and `groundY` closures and nested loops over `quads`, `zEdges`, `xList`:
```
  const br = terrainBreaks();
  const bracket = (list: readonly number[], v: number): [number, number] | null => {
    for (let i = 0; i + 1 < list.length; i++)
      if (v > list[i] + 1e-6 && v < list[i + 1] - 1e-6 && list[i + 1] - list[i] <= 0.2501)
        return [list[i], list[i + 1]];
    return null;
  };
  const groundY = (x: number, z: number): number => {
    const bx = bracket(br?.xs ?? [], x);
    const bz = bracket(br?.zs ?? [], z);
    if (bx === null && bz === null) return terrainY(x, z);
    ...
    return lo * (1 - tz) + hi * tz;
  };
```
Build-time only (not per frame): the loops run once per level build. `bracket` is linear over break lines per vertex, so cost scales with break count. Magic numbers: `0.2501`, `1e-6`.

Place (place.ts, 1124-1166 region): the field now lowers each sample inside every sunk rect and patch rect, and `own` overrides when `d < 1e-9`:
```
  const field = (x: number, z: number): { h: number; d: number } => {
    const f = profileField(x, z);
    let h = f.h;
    for (const r of mergedSunk) if (inRect(r, x, z)) h = Math.min(h, r.y);
    for (const p of patches) if (inRect(p, x, z)) h = Math.min(h, p.y - SUNK_DROP);
    return { h, d: h < f.h ? 0 : f.d };
  };
```
Per-frame? `field` is a view-only ground function evaluated at mesh build time (not per frame). Confirmed by the caller path (buildGroundMesh is build-time). Note: `d` returned as 0 in lowered areas.
Also the `own` change in profileField (place.ts:1130, 1137): `if (d < 1e-9) own = groundAt(prof, lz + st.r.zOff);` then `return { h: own ?? sh / sw, d: dm };`. This changes the blend: where a strip overlaps, a later run wins (documented in the comment).

Magic numbers in place.ts: `SUNK_MARGIN = 1`, `SUNK_DROP = 0.5`, `BREAK_D = 0.25` (module constants, place.ts 58-60); `round6`. Not core.

Game (game.ts:293-296):
```
                    patches: placed.patches,
                    field: placed.field,
                    breaks: placed.breaks,
```

Tests: `tests/adapters/terrainUnderPatches.test.ts`, `terrainPatchMesh.test.ts` (sunk/mesh under patches, "mesh is at least 0.4 m under every patch"), `tests/adapters/groundMesh.test.ts` ("stock ground mesh is unchanged without graph"), `tests/adapters/gullyPatch.test.ts` ("ribbon is 0..0.5 m above the mesh"), `tests/content/graphSunk.test.ts` ("no hazard is lowered under a patch outside ..."), `tests/content/graphFreeze.test.ts`, `tests/content/thinAir.test.ts` (thin-air checks on nagarkot-home and hay-run).

---

### 3(d). Builder (8 commits): builderPage, dress, icons, preview2d, compile, format, hayFinish, model, sample, levels, main

Exports/functions:
- `mountBuilder(root)` (changed, builderPage.ts; prop tool, finish select, parkour checkbox, window name `'bhaaag-play'`). Caller: `src/app/main.ts:230` (dynamic import). Tests: NO TEST (DOM).
- `drawHouseSpec(ctx, spec, x, y, s)` (new export, `src/adapters/builder/preview2d.ts:19`). Caller: `builderPage.ts:391`. Tests: NO TEST.
- `builderHome(src, level)` (changed: hay and prop specs/patches, `dress.ts`). Callers: `src/app/main.ts:132-133`. Tests: `tests/content/builderDress.test.ts:4,9,24,40,57`; `tests/content/builderProps.test.ts:9`.
- `buildNodeSet(l)` (changed: `cushion` empty for hay finish, `compile.ts:86-89`). Callers: `compile.ts:498,634`; `src/adapters/builder/dress.ts:6,39`. Tests: NO direct test (exercised by builderCompile/builderDress).
- `validate(l)` (changed: hay checks, prop checks, props note, `compile.ts:274`; hay block ~428-455, prop block ~461-490). Callers: `src/content/builder/shipped.ts:3`; `builderPage.ts` (validate on each edit). Tests: `tests/content/builderHay.test.ts`, `builderProps.test.ts`, `builderCompile.test.ts`, `builderStore.test.ts`, `builderProblems.test.ts`.
- `compileLevel(l)` (changed: hay patch/haystack, props solids, hazard lowering under patches, parkour, ladders; `compile.ts:628`). Callers: `src/app/main.ts:116`; `src/content/builder/shipped.ts:33`; `builderPage.ts:727,740`. Tests: `builderDress`, `builderCompile`, `builderProps`, `builderStore`, `builderParkour`, `builderLibrary`, `builderHay` tests.
- `hayFinish(l)` (new, `hayFinish.ts:38`). Callers: `compile.ts:429,686`; `dress.ts:67`; `builderPage.ts:347`. Tests: `tests/content/builderHay.test.ts`.
- `propPlacement(p)` (new, `hayFinish.ts:86`). Callers: `compile.ts:471,695,712`; `dress.ts:135`; `builderPage.ts:360`. Tests: indirect via builderProps/builderDress.
- `patchHitsHouse`, `patchesOverlap`, `propSize` (new, `hayFinish.ts`). Callers: `compile.ts:449,473,483`; `builderPage.ts:258,368`. Tests: NO direct test (indirect via validate in builderProps.test.ts).
- `propById`, `addProp`, `moveProp`, `removeProp` (new, `src/content/builder/model.ts:101-125`). Callers: `builderPage.ts:538,548,562,607,699`. Tests: `tests/content/builderProps.test.ts:7,18,22,42-44,59,62`.
- `PROP_KINDS`, `PropKind`, `BuilderProp`, `levelSchema` (changed, `format.ts`). Callers: `builderPage.ts:20,842`; `compile.ts`; `hayFinish.ts`. Tests: `builderProps.test.ts` ("round-trips through parse and serialize", "rejects duplicate prop ids").
- `sampleLevel()`, `kitSampleLevel()` (changed: `finish: 'hay'`, `sample.ts`). Callers: `builderPage.ts:152,981,984`. Tests: `tests/content/builderDress.test.ts:2,7,38,56`; `tests/content/builderCompile.test.ts:16,141,149,163,171`.
- `classicLevels(showLegacy, ...)` (changed: shipped builder levels now listed even with the legacy flag off, `src/app/modes/levels.ts:48-70`). Callers: `src/app/main.ts:18`; `src/app/modes/levels.ts:82`; `src/app/modes/registry.ts:6,56,91`; `src/adapters/ui/lobby.ts:9,158`. Tests: `tests/app/levelsShipped.test.ts` (PR #64 diff `:2765`: "flag off: a shipped entry follows Hay Run", "flag on: listed exactly once"), `tests/app/levels.test.ts`, `tests/app/registry.test.ts`, `tests/content/builderLibrary.test.ts`.
- `levelOverrideFor(sel)` (changed, `src/app/main.ts:80`; library branch recompiles source at 111-120). Caller: `main.ts:192`. Tests: NO TEST.
- `emitHouse` and `newDraft` (also used by the builder): see 3(b).

Hunks to look at:

Builder page per-edit, drag path (builderPage.ts, drag `prop` branch, ~603-620). This runs `validate()` on each pointer move, which is per-frame-ish during drag:
```
    } else if (drag.kind === 'prop') {
      const cand = moveProp(
        hist.present,
        drag.id,
        Math.round(fromX(p.x) + drag.ox),
        Math.round(fromZ(p.y) + drag.oz),
      );
      const bad = newProblem(report, validate(cand));
```
Note: `validate` runs per pointermove during a prop drag (DOM path, not core). Same pattern as the house drag branch (pre-existing).

Builder page, prop placement and select (builderPage.ts ~534-552):
```
    const hitP = hit === -1 ? hitProp(p.x, p.y) : -1;
    if (tool === 'prop' && hit === -1 && hitP === -1) {
      const at = { x: Math.round(fromX(p.x)), z: Math.round(fromZ(p.y)) };
      if (commitChecked(addProp(l, propKind, at.x, at.z))) {
        const ps = hist.present.props ?? [];
        selProp = ps[ps.length - 1].id;
```
Note: `addProp` id is `nextId(props)`; new prop is the last element, reading `ps[ps.length-1]` relies on append order in `addProp`.

Window open (builderPage.ts ~727-731):
```
      msg = 'Opened in a new tab.';
      window.open(location.pathname + '?mode=classic&level=builder', 'bhaaag-play');
```
Changed from `_blank` to a named tab (commit b69f71c). Behaviour: reuses one tab. Unchanged error path.

Finish default (builderPage.ts "new" action):
```
      return commit({
        ...emptyLevel('level-' + Date.now().toString(36), 'New level'),
        finish: 'hay',
      });
```

Parkour toggle (builderPage.ts input handler):
```
    else if (f === 'parkour') {
      const { parkour: _p, ...rest } = l;
      void _p;
      commit(t.checked ? { ...rest, parkour: true } : rest);
    }
```

Preview 2D (preview2d.ts 19-40): pure canvas drawing, `ctx.save()/restore()` present, `setLineDash([5,3])` reset after use. Several magic numbers (0.06, 0.94, 0.14, 0.2, 0.025, 0.05, 0.09) are drawing-only.

Compile (compile.ts, validate hay block):
```
  const hay = hayFinish(l);
  if (hay !== null) {
    const gh = houseById(l, l.goal) as BuilderHouse;
```
`as BuilderHouse` cast on the goal (no undefined check; `hayFinish` already returns null when goal house is missing, so the cast is covered by that guard).

Compile (compileLevel, hazard lowering under patches, ~705-720):
```
  for (let z = zMax + HAZARD_PAST; z > zEnd; z -= HAZARD_STRIP) {
    let top = planeY(z) + HAZARD_LIP;
    for (const p of patches)
      if (p.z1 > z - HAZARD_STRIP && p.z0 < z) top = Math.min(top, p.y - 0.5);
```
`0.5` literal here (not named), same value as SUNK_DROP in place.ts.

Hay finish geometry (hayFinish.ts 26-35 constants):
```
const PATCH_HALF_X = 4;
const PATCH_DEPTH = 5;
const HAY_OFFSET = 1.6; // hay centre this far below the goal house's downhill wall
const GOAL_HALF = 1.2;
const GOAL_REACH = 3;
const PROP_MARGIN = 1.5; // ground patch reaches this far past a prop's footprint
```
Core rule check: these are builder/content constants, not core; they are not in tuning.json.
Imports: hayFinish.ts imports `planeY` from `../strategy/gen` (content, not core). Builder code is loaded lazily (builderPage via dynamic import in main.ts:230; compile/dress via dynamic imports in main.ts:116 and 132).

Dress (dress.ts, builderHome): the goal roof node gets `used[goalNode][3] = true` for hay finish (no guard rail). Props and hay specs and patches are fed to the bundle.

Levels (levels.ts 57-70): shipped builder levels are added before saved levels when the legacy flag is off:
```
  const shipped = shippedBuilderMeta().map((b): LevelEntry => ({
    id: 'b:' + b.id,
    label: b.name,
    key: 'strategy',
    builder: 'shipped',
  }));
  if (!showLegacy) return [HOME_LEVEL, HAY_LEVEL, ...shipped, ...saved];
```
Lobby reads this (`lobby.ts:158`). `shippedBuilderMeta` import is from content (lobby loads light meta per docs/session-state.md).

Main (levelOverrideFor, main.ts 111-121): library source is recompiled from the saved source:
```
        source = f.parseBuilderLevel(f.serializeBuilderLevel(source));
        // Recompile from the saved source so compile fixes reach old saves; the stored level stays the fallback.
        try {
          level = (await import('../content/builder/compile')).compileLevel(source);
        } catch {
          // keep the stored compiled level
        }
```
Error handling: silent catch on compile failure falls back to the stored level (intentional per comment). This adds a second `compileLevel` on every library play (async, once per play, not per frame).
Note: `level` here is the `let level` declared at main.ts:92 (function scope), so it is local to `levelOverrideFor`.

Shared state: `builderPage` keeps module-scope `hist`, `report`, `live`, `drag`, `selProp`, `propKind` (closure state inside mountBuilder). No module-level globals added.

Tests for (d): `tests/content/builderProps.test.ts`, `builderHay.test.ts`, `builderParkour.test.ts`, `builderDress.test.ts`, `builderCompile.test.ts`, `builderStore.test.ts`, `levelsShipped.test.ts`. No test covers mountBuilder, drawHouseSpec, or levelOverrideFor.

---

## Cross-PR: files both PRs change

Overlap (computed from both diff headers): ONLY `src/app/main.ts`.
PR #61 hunks in main.ts: import of `WebGLUnavailableError` (PR61 diff `@@ -8,6 +8,7 @@`), and `play()` plus new `startFailed()` (PR61 diff `@@ -130,13 +131,14 @@`, `@@ -144,6 +146,8 @@`, `@@ -154,13 +158,20 @@`, `@@ -201,15 +212,23 @@`, quoted in section 2 of PR #61 above).
PR #64 hunk in main.ts (`@@ -111,6 +111,12 @@`, `levelOverrideFor` library branch):
```
       try {
         const f = await import('../content/builder/format');
         source = f.parseBuilderLevel(f.serializeBuilderLevel(source));
+        // Recompile from the saved source so compile fixes reach old saves; the stored level stays the fallback.
+        try {
+          level = (await import('../content/builder/compile')).compileLevel(source);
+        } catch {
+          // keep the stored compiled level
+        }
       } catch {
         source = null;
       }
```
Merge-conflict read: the two hunks are at different line ranges (PR64 at 111-121, PR61 at 8-11 and 130-230 in its own numbering). No overlapping lines. The import block is touched only by PR61. Both diffs are against the same base (`81e6f40` in both headers), so a textual merge should be clean; a semantic check is for the reviewer.

Same-name symbols in other files: none across PRs (PR64 has no WebGL or lobby changes; PR61 has no builder, sim, or terrain changes).

Also notable for merge order: PR61 `index.html` and `public/*.png` (PR #61 only) do not overlap PR #64. PR #64 does not touch `docs/sessions/2026-11-24.md` (PR #61 only).

---

## Summary of items for the reviewer (facts only)

1. PR #61: `requestImmersive()` and orientation retry now run before the `tuningSettled` branch in `play()`, so they run on every tap, including the pending path that re-enters `play()`.
2. PR #61: no test covers `WebGLUnavailableError`, `createGameScene`'s try/catch, `startFailed`, `setBusy`, `notice`.
3. PR #64 (a): `touch.ts` holds `BTN_CLIMB` from the first sample of a climb press; release path still uses `CLIMB_HOLD_MS` (touch.ts:424). No test for `TouchInput.sample` change.
4. PR #64 (a): `edgeSlip` calls `groundHeight` each grounded frame when at rest; its constants are literals in `sim.ts` (92-101), not tuning.json.
5. PR #64 (c): `setTerrainBreaks` is a module global, reset to null by every `buildLevelMeshes` call (including chaseRowsView.ts:45).
6. PR #64 (d): `validate()` runs on every prop-drag pointermove; `levelOverrideFor` runs a second `compileLevel` per library play.
7. PR #64 (b): `load.ts:182` (`pushBoxes(w.ladders, data.ladders)`) lacks indentation (cosmetic).
8. Bundle cap: 255,000 B is an owner-defined manual measure (PRODUCT.md:81); no script or CI enforces it; main is already at 256,152 B per docs/sessions/2026-11-25.md, and the owner decision is still pending there.
9. The `lobby.ts` `ART` svg and `tools/brand-build.mjs` are not in the test or build path (dev-only script).
10. No `tests/` coverage for `mountBuilder`, `drawHouseSpec`, `touch` changes, `startGame`, `levelOverrideFor`, `buildGully` closures.
