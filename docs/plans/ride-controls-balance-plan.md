# Ride prototype: controls, balance and gyro plan (2026-12-01)

Plan seat: Opus (high). Build: Sonnet, juniors only where marked. Branch `claude/peaceful-ptolemy-sf4lrb`, page `/ride.html`.
Inputs: `docs/reviews/ride-2026-12-01/evidence.md` (owner request verbatim, decisions, measured numbers), the two reference sheets, `slip-tuning.diff`.

## 0. Mission check

- `PRODUCT.md` Purpose is the zipline game. The ride page is an owner-ordered prototype outside it (separate page, not a mode, no lobby entry, ADR 0016 untouched). It does not touch Classic, Dragon Chase, the lobby or `tuning.json`. No conflict as long as that holds.
- Non-goal "modes beyond Classic and Dragon Chase": respected (no mode, no lobby row).
- Budget: `ride.html` is a second Vite entry. It must not grow what `index.html` loads (initial chunk sum of gz JS; current main baseline in the latest session file). Gate in T9.
- Principle 3 (colour language) applies to the new icons: gold = something you can touch (stance badge, gyro buttons), cream = safe/steady, terracotta = danger (tip warning, wobble, crash).
- Note: `vite.config.ts` already builds `ride.html`, so the prototype goes public with the owner's next manual gh-pages push.

Reference sheets, what they set: the helmet cam (slatey loose climb, 2nd gear, dash reads 9-15, unit not visible) shows constant small bar corrections and a rear that wanders and comes back, never a big drift. The game sheet shows a high chase cam, the bike leaning into turns, a small rear kick with a dust plume. So: lean is visible and follows the turn; slides are small and frequent; big events are rare and deadly.

## 1. Controls decision

**Recommended: one left floating stick (steer x, throttle/brake y) plus a swipe toggle for standing, started anywhere right of the stick zone (the rider and the empty right side).**
Why: the owner asked for exactly this; one thumb does all speed and direction so speed becomes a continuous choice (needed for the balance bands), and the right thumb is free and only acts on a rare, deliberate event.

Alternatives (rejected):
- Hold-to-stand (finger resting on the rider): ties the right thumb up for most of the ride, which is the stable state.
- Auto-stand above 6 m/s with swipe override: removes the decision the owner wants to feel.

### 1.1 Left stick (steer + throttle/brake)

- Zone: x < 45% of width in portrait, x < 40% in landscape; y from 25% of height down to the bottom safe-area inset. Floating origin at touch-down.
- Reach: 64 px from the origin to full value on both axes (CSS px). Ring drawn 110 px across (as now). If the thumb goes past 1.6 x reach (102 px) the origin follows the thumb so it never runs out.
- Axes (dx right +, dy down + in screen px, nx = dx/64, ny = dy/64, each clamped to -1..1):
  - steer = sign(nx) * ((|nx| - 0.08) / 0.92)^1.3, 0 inside the dead zone |nx| < 0.08 (5 px). Right = +1.
  - throttle = clamp((-ny - 0.18) / 0.82, 0, 1). Up = gas. Dead zone 0.18 (12 px) so steering drift never adds gas.
  - brake = clamp((ny - 0.18) / 0.82, 0, 1). Down = brake.
- Release: steer, throttle and brake all go to 0. The bike coasts (drag, rolling, surface drag, slope stay as now) and the bars return to centre at `steerSmooth` (7 1/s). Coasting slows the bike, which moves it toward the tippy band: letting go has a cost, by design.
- Ring feedback: top half of the ring fills gold with throttle, bottom half terracotta with brake; knob moves in 2D.

### 1.2 Stand on the pegs (swipe)

Reading stated (owner may veto): "swipe on the rider" is taken as "a vertical swipe that starts on the rider or anywhere on the empty right side". The rider sits mid-screen and the right side is empty, so a strict rider-only box (about 130x170 px) would miss many thumb swipes for no gain.

- Hit area: everything right of the stick zone, below the HUD (y > 25%), excluding the restart button. The projected rider box (from `main.ts`, rider hip projected to screen, min 130x170 px) is drawn as the hint target and pulses on change.
- Told apart from the stick: by where the pointer goes down. Left of the split = stick, right = gesture. Each pointer id owns one role for its life, so a stick drag can never become a swipe and both thumbs work at once.
- Swipe: |dy| >= 36 px within 400 ms of pointer-down and |dy| >= 1.5 x |dx|. Up (dy < 0) = stand, down = sit. Fires once per pointer, on the move that crosses the threshold (not on release, so it feels instant). Taps and horizontal swipes do nothing.
- **Owner chose HOLD (2026-12-01), overriding the toggle recommendation:** standing lasts while a finger rests on the rider/gesture area (a swipe up or a press there starts it); lifting the finger sits. The swipe-down-to-sit rule is dropped. Keyboard: hold Shift or E.
- Cost of standing (all in the sim, section 2): higher centre of mass so slow riding tips faster, self-stability starts later (3 m/s instead of 2 m/s), no foot dab, steer authority x0.85. Benefit: much more roll damping and self-stability in 7-12 m/s, surface kicks reach the bike at x0.6. No fatigue meter (more UI, not asked).
- Below 1.2 m/s the rider drops to the seat in the sim (foot down) whatever the toggle says, and stands again on the requested stance once above 1.2 m/s.

### 1.3 Right side, keyboard, layouts

- Right side: no buttons. Only the restart button (top right, as now) and, on `?gyro=1`, the gyro and calibrate buttons (top right, under restart).
- Keyboard: W / ArrowUp = throttle 1; S / ArrowDown / Space = brake 1; A, D / ArrowLeft, ArrowRight = steer -1 / +1 (the sim's bar smoothing ramps it); Shift or E = toggle stand/sit; R = restart; C = calibrate gyro (desktop no-op).
- Portrait 390x844: HUD top 25%. Stick zone x 0-175 px, y 211-844 px. Gesture area x 176-390 px. Rider projects near x 195, y 560-650 px; its box is clipped to the gesture side. Stance badge sits above the rider box.
- Landscape 844x390: HUD top 25% (98 px). Stick zone x 0-338 px. Gesture area x 339-844 px. Rider near x 422, y 230-290 px. Badge at the right of the rider box.
- Remove `#r-gas`, `#r-brake` and their CSS. `#r-steer-zone` becomes `#r-stick-zone`, plus a new `#r-swipe-zone`.

## 2. Balance and feel model (pure sim, `src/ride/bikeSim.ts`)

Stays pure TS, no three/DOM, fixed 60 Hz, deterministic (hash noise only). Two small additions: a roll state (lean) and a wobble state.

### 2.1 New input and state

- `RideInput.stand?: boolean` (optional, default false, so existing tests compile).
- `BikeState` adds:
  - `lean` (rad, + = leaning right, toward the cliff), `leanRate` (rad/s).
  - `standBlend` (0 = seated .. 1 = standing), moves at `standBlendRate`.
  - `wobble` (0..1, share of the full-lock bar oscillation), `wobblePhase` (rad).
  - `dab` (boolean, foot down), `cause`: `'none' | 'slip' | 'tipped' | 'wobble' | 'edge'`.
- `RideStatus` unchanged (`crashed` now also covers tipped and thrown, told apart by `cause`).
- New helper `placeBike(trail, s, v)` in `bikeSim.ts` (moved from `main.ts` `placeAt`) for tests and main.

### 2.2 Update rules (per tick, dt = 1/60 s), in order

Notation: v = `vf` (m/s), sb = `standBlend`, lerp(a, b) = a + (b - a) * sb, ss(lo, hi, v) = smoothstep.

1. Stance: target = (input.stand and v >= dabSpeed) ? 1 : 0; sb moves toward target at `standBlendRate` (1/s).
2. Bars as now. Yaw-rate command r = bars * authority * speedFactor * lerp(1, standSteerScale) + wobble * wobbleYaw * sin(wobblePhase) (rad/s, + = turning right). The old `lowSpeedWobble` sine is removed (roll replaces it).
3. dYaw = r * dt, then the existing throttle step-out term.
4. Lean the turn needs: leanReq = atan(v * r / g) (rad).
5. Kick (as now) scaled by kickScale = lerp(1, standKickScale) into `vl`.
6. Roll:
   - sf = ss(lerp(selfLoSit, selfLoStand), lerp(selfHiSit, selfHiStand), v): self-stability share, 0 slow, 1 fast.
   - e = lean - leanReq.
   - alpha = (lerp(tipSit, tipStand) - lerp(selfSit, selfStand) * sf) * e
     - (rollDampMin + lerp(rollDampSit, rollDampStand) * sf) * leanRate
     + rollKickGain * kick * kickScale
     + rollNoise * hash2(floor(time * rollNoiseHz), 29) * (1 - sf)   (rad/s^2)
   - Foot dab: if sb < 0.05 and v < dabSpeed: dab = true, leanRate = -lean * dabRate (overrides alpha). Else dab = false, leanRate += alpha * dt.
   - lean += leanRate * dt (semi-implicit Euler; max stiffness ~6 1/s^2 is far inside the 60 Hz stability limit).
7. Grip: gripBudget as now, times (1 - wobbleGripCost * wobble).
8. Slip as now. Wobble seed: if v > vWobble and the slip crosses `skidSeedSlip` upward this tick (old `s.slip` below, new at or above), wobble = max(wobble, wobbleSeed).
9. Wobble growth, if wobble > 0:
   - grow = wobbleGrow * clamp((v - vWobble) / (vWobbleFull - vWobble), 0, 1) * (0.5 + |input.steer|) * (0.5 + throttle)
   - wobble += wobble * (grow - wobbleDecay) * dt; wobblePhase += 2 pi * wobbleHz * dt; wobble < wobbleMin -> 0.
10. End checks, first match wins: slipHold >= crashTime -> crashed/'slip'; |lean| > tipOver -> crashed/'tipped'; wobble >= 1 -> crashed/'wobble' (thrown); |d| > edgeDrop -> fell/'edge'; finish as now.

What this does (the owner's three bands):
- Slow (below ~4 m/s seated, ~5 m/s standing): tip gain beats self-stability, so the lean grows away from what the turn needs (e-fold ~0.7 s seated, ~0.6 s standing). Slow noise starts the tip.
- A bit faster (7-12 m/s): self-stability beats tip gain; the bike leans into turns by itself and shrugs off kicks. Standing: net stiffness 3.2 1/s^2 and damping 2.5 1/s at 8 m/s, against 1.8 and 1.5 seated, and kicks at x0.6. This is the stable band.
- Fast (above 13 m/s): existing grip falloff (`stability(v)`) and bigger kicks make small slides that grip pulls back (ride-out-able). A slip crossing 0.9 m/s seeds a 3 Hz weave. Calm input lets it die below ~16 m/s; fighting the bars or holding gas grows it; above 18 m/s it grows even when calm. The weave spends grip, so the camber (0.05 toward the cliff) and kicks walk the bike sideways: off the cliff or thrown.

How the player catches a fall:
- Slow tip: steer into the fall (stick toward the side you lean to). At 2.5 m/s full lock buys a leanReq of ~0.22 rad (13 deg), so small tips are savable, big ones are not.
- Or give gas: speed raises self-stability and the reachable leanReq.
- Or stop seated: below 1.2 m/s the foot goes down and the bike is held up.
- Wobble: ease off the gas and keep the bars near centre until speed falls under ~15 m/s.

### 2.3 Reuse and replace

- `stability(v)` stays: it still shapes grip budget and kick size (surface feel). The new balance feel sits on top; it does not replace it.
- Slip crash (6.5 m/s held 0.45 s) and edge fall (|d| > 6.5 m) stay. Tip-over and wobble-throw are added.
- `lowSpeedWobble` is removed. `leanPerSlip` stays visual only: `main.ts` draws lean = sim `lean` + vl * leanPerSlip instead of the current bars-based guess.

### 2.4 New tunables (`src/ride/tuning.ts`, `RIDE`)

| Name | Start | Unit, direction |
|---|---|---|
| tipSit / tipStand | 2.2 / 2.8 | 1/s^2; higher = falls faster when slow |
| selfSit / selfStand | 4.0 / 6.0 | 1/s^2; higher = steadier once fast |
| selfLoSit / selfHiSit | 2 / 6 | m/s; self-stability ramps in between |
| selfLoStand / selfHiStand | 3 / 7 | m/s |
| rollDampSit / rollDampStand | 1.2 / 2.2 | 1/s, scaled by sf |
| rollDampMin | 0.3 | 1/s, always on |
| rollKickGain | 0.35 | rad/s^2 per m/s^2 of surface kick |
| rollNoise | 0.6 | rad/s^2, slow-speed sway, fades with sf |
| rollNoiseHz | 3 | new noise value 3 times a second |
| tipOver | 0.8 | rad (46 deg) of lean = crash |
| dabSpeed | 1.2 | m/s; seated below it the foot is down |
| dabRate | 5 | 1/s, how fast the foot rights the bike |
| standBlendRate | 4 | 1/s (0.25 s to stand or sit) |
| standKickScale | 0.6 | share of kicks that reach the bike standing |
| standSteerScale | 0.85 | share of steer authority standing |
| vWobble | 13 | m/s (47 km/h); no weave seeds below |
| vWobbleFull | 18 | m/s; full growth at and above |
| skidSeedSlip | 0.9 | m/s of lateral slip crossing up = seed |
| wobbleSeed | 0.15 | share of full lock at seed |
| wobbleGrow | 3.0 | 1/s at full speed share, see 2.2 step 9 |
| wobbleDecay | 0.9 | 1/s, always on |
| wobbleHz | 3.0 | Hz of the weave |
| wobbleYaw | 1.4 | rad/s of yaw rate at wobble = 1 |
| wobbleGripCost | 0.5 | share of grip lost at wobble = 1 |
| wobbleMin | 0.02 | below this the weave is cleared |

Removed: `lowSpeedWobble`. Expected growth checks (from 2.2 step 9): at 16 m/s calm (steer 0.1, throttle 0.2) the net rate is -0.14 1/s (dies slowly); fighting (steer 0.8, throttle 1) +2.6 1/s (seed to throw in ~0.7 s); at 14 m/s fighting +0.27 1/s; at 18 m/s calm +0.36 1/s. Estimates by hand; T3 measures them.

## 3. Gyro steering spike (`?gyro=1`)

- One variant: `?gyro=1`. Tilt steers; the stick keeps throttle/brake (vertical) and its horizontal axis is ignored while gyro is live. If gyro is off, denied, without signal or on plain HTTP, the stick steers as normal (fallback).
- Sensor: `devicemotion` `accelerationIncludingGravity` (one permission call; no Euler gimbal trouble, works at any holding pitch). Rotate device (gx, gy) by `screen.orientation.angle` (fallback `window.orientation`) into screen axes (sx, sy). Steering-wheel angle theta = atan2(sx, -sy). Portrait and both landscapes use the same formula; only the rotation angle differs.
- Flat-phone guard: if hypot(sx, sy) < 3 m/s^2 the angle is not trusted: hold the last steer and show the "tilt up" icon.
- Permission (iOS): a gold phone-tilt button "enable tilt" on load. In its `click` handler, call `DeviceMotionEvent.requestPermission()` first, with no `await` before it (user-gesture rule). `granted` -> add listener. No `requestPermission` (Android, desktop) -> add listener directly. `!window.isSecureContext` -> show the locked-phone icon and stay on the stick.
- Signal check: no event within 1000 ms of enabling -> state `nosignal`, stick steers.
- Calibration: the first good sample sets neutral = theta (hold the phone how you ride). Calibrate button (crosshair icon) or C re-sets it. Orientation change -> recalibrate 300 ms later.
- Mapping: delta = wrap(theta - neutral) (rad, + = turn right). Dead zone 0.052 rad (3 deg); full lock at 0.44 rad (25 deg); linear between, clamp -1..1. A full sign flip of both axes (iOS vs Android convention) is absorbed by calibration; a mirrored axis is not, so `&flip=1` inverts steer as an escape hatch.
- Smoothing: one-pole low-pass on theta, tau 0.08 s, computed from the real event interval; the sim's bar smoothing (7 1/s) comes on top.
- Code: pure `tiltSteer(gx, gy, angleDeg, neutral, cfg)` in `src/ride/gyro.ts` (unit-tested), plus a small `GyroSteer` class with states `off | asking | denied | insecure | nosignal | flat | on`.
- Prior art: branch `claude/spike-gyro-camera-d76ff7` (T343, never merged, never device-checked). The builder may have Haiku read its permission code; do not merge it.

**HTTPS for the iPhone test (picked): a Cloudflare quick tunnel to the local preview.** `cloudflared` is already installed (`/opt/homebrew/bin/cloudflared`), needs no account, and adds no project dependency. Command: `cloudflared tunnel --url http://localhost:4174 --http-host-header localhost` (the host header keeps Vite's preview host check happy). The tunnel prints `https://<random>.trycloudflare.com`; the QR points at `<that>/ride.html?gyro=1`. If Vite still blocks the host, add `preview.allowedHosts: ['.trycloudflare.com']` to `vite.config.ts` on this branch and say so. The URL is public while the tunnel runs: stop it after the test. Not picked: gh-pages (manual push by owner decision, would publish an untested spike), `@vitejs/plugin-basic-ssl` (new dependency, plus a self-signed warning on iPhone).

## 4. Visuals and states

Inline SVG icons in one module `src/ride/icons.ts`, colours from Principle 3. Every state below has its own icon or 3D cue; text is at most a short label next to it.

| State | Icon / visual |
|---|---|
| Seated | gold badge: rider silhouette on the seat; 3D rider crouched on the seat |
| Standing | gold badge: rider upright on pegs; 3D rider raised (+0.25 m), legs straight, torso forward |
| Stance change | badge flips with a 150 ms pop; rider box pulse |
| Foot down (dab) | small boot icon by the badge; 3D left leg out |
| Lean / balance | cream arc gauge under the badge, needle = lean, cream band = savable range (leanReq reach), terracotta ends = tipOver |
| Balance warning (|e| > 0.12 rad and growing) | arc turns terracotta and a gold arrow points the catch direction (steer into it) |
| Wobble (> 0.15) | terracotta zig-zag handlebar icon, shaking; 3D bars oscillate; camera shake 0.03 m x wobble |
| Gyro: enable | gold phone with tilt arrows |
| Gyro on / off | phone-tilt icon solid gold / greyed with slash |
| Gyro insecure / denied | phone with a lock (insecure) / with a cross (denied); stick icon beside it = fallback |
| Gyro flat | phone tilting up arrow |
| Calibrate | crosshair in a phone outline; spirit-level animation for 0.6 s on calibrate |
| First-run hint | animated overlay: left thumb on a stick with up=gas, down=brake, left/right=steer arrows; right thumb swiping up on the rider with stand and sit icons. Shown until the first stick input and the first swipe; `localStorage ride.hintSeen` |
| Crash causes | slid out (skid marks), tipped (bike on its side), thrown (rider off the bars), over the edge (cliff) replace the text-only messages |
| Surfaces | dirt, gravel, slate rock, mud, off-trail icons beside the surface label (retrofit: the HUD shows these categories as text only today) |
| Stick | ring halves fill gold (gas) and terracotta (brake) |

## 5. Tests (headless, Vitest)

New `tests/ride/balance.test.ts` (helpers: `placeBike`, a speed-hold throttle, a balancing rider steer = clamp(2.5 * (lean + 0.3 * leanRate) + path term)):
1. Slow tip is catchable: dirt s = 20, 3 m/s seated, lean 0.12 rad. No steer -> crashed/'tipped' within 4 s. Balancing rider -> still riding at 6 s with |lean| < 0.1 rad.
2. Gas catches a small tip: same start, lean 0.06 rad, no steer, full throttle -> riding at 4 s (tunable-dependent; if it fails, tune before weakening the test).
3. Foot down: seated, 0.8 m/s, lean 0.3 rad, no input -> |lean| < 0.05 rad at 1 s, riding. Standing requested at 0.8 m/s -> same (auto-sit).
4. Standing at 7-10 m/s is most forgiving: for v in {3, 5, 8, 10, 13, 16} x {sit, stand}, dirt s = 20, impulse leanRate += 0.8 rad/s at 0.5 s and vl += 0.6 m/s; score = peak |lean - leanReq| over 3 s (crash = Infinity). Assert: the two lowest scores are stand@8 and stand@10; stand@8 < sit@8; stand@3 > sit@3 (cost of standing slow).
5. Full trail: autopilot standing at 9 m/s has lower peak slip than seated at 9 m/s.

New `tests/ride/wobble.test.ts`:
6. Skid grows into a wobble: gravel s = 130, 16 m/s, vl = 1.2 m/s injected, "fighting" rider (autopilot steer gain x3, throttle 1) -> max wobble > 0.5 and status not riding within 6 s, cause 'wobble' or 'edge'.
7. Below the threshold no wobble: same at 11 m/s -> wobble stays 0.
8. Calm rides it out: same as 6 but steer 0, throttle 0 after the seed -> wobble < 0.05 within 3 s and cause never 'wobble'.

Existing `tests/ride/bikeSim.test.ts`:
- `drive()` helper and `autopilot()` gain the balance term above and a `stand` option (autopilot signature `autopilot(b, cruise = 9, stand = false)`).
- Determinism, steady pace, mud slide, dirt vs mud, cliff fall, gravel vs dirt: assertions unchanged.
- "finishes at 5, 9, 12": unchanged assertions, add a standing 9 m/s run.
- "16+ does not survive": unchanged, plus assert `cause` is set.

New `tests/ride/input.test.ts` (pure `src/ride/input.ts`): stick dead zones (5 px steer -> 0; 10 px up -> throttle 0; 64 px up -> 1), expo, release -> zeros; swipe classifier (36 px up in 200 ms -> stand; 30 px -> none; 40 px up with 40 px sideways -> none; 500 ms -> none; start left of split -> stick). New `tests/ride/gyro.test.ts` (`tiltSteer`): portrait/landscape 90/270 right tilt of 25 deg -> +1; 2 deg -> 0; both axes negated after calibration -> same steer; flat phone -> invalid.

## 6. Tasks in build order

Ledger per task before dispatch (Rule 3). "Sonnet" = the build session seat. Gates in each done_when are run by the Sonnet seat, never by a premium seat.

**T1 Balance core (roll, stance, dab, tip-over).** Files: `src/ride/bikeSim.ts`, `src/ride/tuning.ts`, `src/ride/autopilot.ts`, `tests/ride/balance.test.ts`, `tests/ride/bikeSim.test.ts`. Tests first (1-5), then sim. done_when: `pnpm vitest run tests/ride` passes; `pnpm typecheck` passes. Risk: high (feel). Engine: Sonnet.

**T2 Wobble.** Files: `src/ride/bikeSim.ts`, `src/ride/tuning.ts`, `tests/ride/wobble.test.ts`. done_when: `pnpm vitest run tests/ride` passes (tests 6-8 plus all of T1). Risk: high. Engine: Sonnet.

**T3 Measure and tune.** Run the autopilot and the test-4 grid, write the table (peak slip, peak |lean|, max wobble, result) per speed {3,5,8,10,12,14,16,18} x stance into `docs/sessions/2026-12-01.md` (or the day's file), with conditions. Tune only `tuning.ts`. done_when: table present; `pnpm vitest run tests/ride` passes. Risk: medium. Engine: Sonnet.

**T4 Pure input mapping.** Sonnet writes `tests/ride/input.test.ts` from section 5; the junior writes `src/ride/input.ts` (`stickToInput(dx, dy, reach)`, `classifySwipe(start, now, splitX)`, constants from section 1). done_when: `pnpm vitest run tests/ride/input.test.ts` passes and `pnpm lint` is clean. Risk: low. Engine: hunter (one file, test given; not hunter-pro). Fallback Haiku.

**T5 Controls and layout.** Files: `src/ride/controls.ts` (stick 2D, swipe pointer roles, stance latch, keyboard), `ride.html`, `src/ride/ride.css` (remove GAS/BRAKE, new zones, portrait/landscape splits), `src/ride/main.ts` (rider screen box each frame -> controls). done_when: `pnpm lint && pnpm typecheck && pnpm vitest run tests/ride` pass; `grep -c "r-gas\|r-brake" ride.html src/ride/ride.css src/ride/controls.ts` prints 0 for each. Risk: medium. Engine: Sonnet.

**T6 Icons.** File: `src/ride/icons.ts` (named SVG strings for every row of section 4). Sonnet writes `tests/ride/icons.test.ts` listing the required keys. done_when: `pnpm vitest run tests/ride/icons.test.ts` passes (every key present, starts with `<svg`, has `viewBox`, uses only the palette hexes or `currentColor`). Risk: low. Engine: hunter.

**T7 Visual states.** Files: `src/ride/main.ts` (lean from sim, wobble shake, HUD badge, arc gauge, wobble icon, crash-cause icons, surface icons, first-run hint), `src/ride/bikeView.ts` (stand pose, dab leg, bar oscillation), `ride.html`, `src/ride/ride.css`. done_when: lint, typecheck, `pnpm vitest run tests/ride` pass; Playwright screenshots at 390x844 and 844x390 for: hint, seated, standing, balance warning, wobble, each crash cause (states forced through `window.__ride.bike`) saved to `docs/screens/ride-*.png` and looked at. Risk: medium. Engine: Sonnet.

**T8 Gyro spike.** Files: `src/ride/gyro.ts`, `tests/ride/gyro.test.ts`, `src/ride/controls.ts`, `src/ride/main.ts`, `ride.html`, `src/ride/ride.css`. done_when: `pnpm vitest run tests/ride/gyro.test.ts` passes; on desktop `?gyro=1` shows the enable button and, without a sensor, the `nosignal` icon with stick steering (Playwright screenshot). Risk: medium (device-only behaviour). Engine: Sonnet.

**T9 Gates and budget.** `pnpm lint`, `pnpm typecheck`, `pnpm test`, `pnpm build`; sum of gz JS loaded by `dist/index.html` equals the main baseline (ride code must not leak into it). done_when: all pass, number recorded. Risk: low. Engine: Sonnet (controller command).

**T10 Phone test.** From this worktree: `pnpm build`; `vite preview --host 0.0.0.0 --port 4174` (background); `curl -s -o /dev/null -w "%{http_code}" http://<LAN IP>:4174/ride.html` prints 200; PNG QR with `qrencode -o docs/qr-ride.png "http://<LAN IP>:4174/ride.html"`. Gyro: `cloudflared tunnel --url http://localhost:4174 --http-host-header localhost` (background), curl the printed `https://...trycloudflare.com/ride.html?gyro=1` for 200, second PNG QR. Print both URLs. Delete both PNGs before any commit; stop the tunnel after the owner's test. done_when: both curls 200, both PNGs shown to the owner. Engine: Sonnet.

**T11 Log.** Session file: what was built, measured table, pending list, "not verified on device" list. Engine: Sonnet.

Not verified on device after T10 (say so in the report): the feel numbers (all of 2.4), stick reach and dead zones under a real thumb, swipe threshold in a hand, portrait and landscape reach, gyro axis and sign per orientation, the iOS permission prompt, gyro latency and drift, fps on the owner's iPhone. Playwright swiftshader screenshots are gates, not device checks.

## Owner answers (2026-12-01)
1. Stand: **hold on the rider** (not toggle). Section 1.2 updated; the builder adapts the gesture code and the first-run hint.
2. Slow riding: **realistic, no help** for the first device test; the hidden assist stays a single tunable, default off.
3. Wobble escape: **ease off the gas and hold the bars** (as section 2.2).
4. Gyro HTTPS: **temporary Cloudflare quick tunnel**, stopped right after the owner's test.

## 7. Open questions for the owner (answered above)

1. **Stand: toggle or hold?** (a) swipe up stands, swipe down sits, stays until changed; (b) keep a finger on the rider to stand; (c) auto-stand above 6 m/s, swipe to override. Recommend (a): the right thumb stays free and standing is the normal fast state.
2. **How hard is slow riding?** (a) real "steer into the fall", gas or foot-down below 1.2 m/s seated, no help; (b) as (a) plus a hidden 30% assist that steers into the fall for you; (c) seated never tips, only standing slow tips. Recommend (a) for the first device test, with (b) ready as one tunable if the owner falls too often.
3. **How do you get out of a wobble?** (a) ease off the gas and keep the bars still (calm wins below ~16 m/s); (b) real-world: hold the gas steady, chopping it makes it worse; (c) no escape: a wobble above 16 m/s always ends the run. Recommend (a): it is readable on a phone and keeps "one skid can throw you" true at higher speed.
