# Ride prototype: evidence for the plan seat (2026-12-01)

Collected by the Sonnet controller. Everything the plan seat needs; read the listed source files for detail.

## Scope (owner decisions, binding)
- Prototype branch `claude/peaceful-ptolemy-sf4lrb`, separate page `/ride.html`. Not a third mode: ADR 0016 (two modes, Classic and Dragon Chase) stands. No Classic, Dragon Chase, lobby or `tuning.json` changes.
- Dirt bike, Nepal hill trail at golden hour, 900 m trail with dirt, gravel, rock and mud zones; a bank on the left, a cliff drop on the right.
- Surface-driven grip; easiest at a steady pace of 6-12 m/s.
- Mission: read `PRODUCT.md` (repo root) and `CLAUDE.md`; check the plan against Product Purpose and Non-goals.

## Reference clips (owner-supplied, frames tiled at 1 fps)
- `ref-helmetcam-sheet.jpg`: real helmet cam, KTM 890 Adventure, rocky slatey loose hill climb, 2nd gear, dash shows 9-15. Two wheel ruts with grass between. Nothing drifts big: constant small yaw corrections, bars twitching, the rear wandering and coming back.
- `ref-game-sheet.jpg`: stylised low-poly dirt-bike game, high third-person chase cam. Bike leans into turns, rear kicks out a little with a dust plume, tyre tracks in sand, a water-crossing splash, open terrain with rocks, NPC riders and animals.

## Owner request now (verbatim, 2026-12-01)
> current one is just too sloppy in that i dont need gas or brake but left stick for it and on the right something to saddle to move faster and balance or perhaps swipe up and down on the rider itself for that right can be left empty now
> on realistic note also we need to get that feel so when i ride when im slow i lose balance but i can keep myself from falling - much easier is to go a bit faster while saddling as well - then going faster than certain level is just unpredictable we may slid and still keep going but one small skid and we could wobble and fall off the cliff.
> i want gyro for turn as well on one spike

Clarified with the owner: "saddling" = **standing on the pegs**, done **with swipe gestures on the rider** (swipe up to stand, down to sit, as read by the controller; confirm or refine).

Controller's reading of the request (the plan seat may challenge it):
1. Controls: drop the GAS and BRAKE buttons. The left floating stick does everything: horizontal = steer (or lean), vertical = throttle (up) and brake (down). Right side of the screen: no buttons; swipe up/down on the rider to stand on the pegs / sit. Right side otherwise empty.
2. Balance model (new): a balance state the rider can lose and recover.
   - Slow: the bike tips; the player can catch it (steer into the fall / stick input) and keep from falling.
   - A bit faster while standing: much easier, the stable band.
   - Above some speed: unpredictable; slides you can ride out, but one small skid can start a wobble (tank-slapper) that throws you off the cliff.
3. Gyro: one spike variant steers by tilting the phone.

## What exists (read these)
- `src/ride/bikeSim.ts`: pure 60 Hz sim. State: x, z, yaw, vf, vl, bars, s, d, surface, slip, slipHold, time, status (riding/crashed/fell/finished). Yaw from bars x authority (falls with speed) plus a low-speed sine wobble; yaw rotates velocity into lateral slip vl; tyre grip pulls vl back at a per-surface stiffness, capped by surface grip x (1 - 0.45 x throttle) x stability(v). Crash: slip > 6.5 m/s held 0.45 s. Fell: |d| > 6.5 m. No balance or lean state in the sim: lean is visual only (main.ts).
- `src/ride/tuning.ts`, `src/ride/trail.ts` (GRIP, SURFACE_DRAG, TYRE_RELAX, SURFACE_KICK, SURFACE_BUMP, zones, trail geometry, cross slope 0.05 toward the cliff).
- `src/ride/controls.ts`: keyboard (WASD/arrows, Space brake, R restart) plus touch: left-half floating stick (horizontal only, reach 70 px), GAS and BRAKE hold buttons on the right. Pointer Events.
- `src/ride/main.ts` (render loop, chase cam that lags heading, HUD with speed bar and grip/slip bar, dust, tyre marks), `ride.html` (layout and CSS for stick, GAS, BRAKE), `bikeView.ts` (procedural bike and rider mesh, lean pivot, crouch param), `effects.ts`, `worldView.ts`, `autopilot.ts` (steady-pace follower used by tests and `?auto=1`), `tests/ride/bikeSim.test.ts`.
- Query params: `?s=<m>` start mid-trail, `?auto=1` autopilot.

## Today's tuning pass (uncommitted, `slip-tuning.diff`)
- Added per-surface tyre stiffness (TYRE_RELAX: dirt 9, gravel 3.6, rock 6, mud 2.6, grass 3) and deterministic sideways kicks on loose ground (SURFACE_KICK), scaled up outside the 6-12 band. GRIP unchanged.
- Measured (headless autopilot, peak slip m/s): at 9 m/s dirt 0.32, rock 0.46, mud 0.45, gravel 0.71; at 12 gravel 1.16; 14 finishes; 16+ falls off the cliff on gravel. Before: under 0.13 everywhere (no visible slide).
- Finding: a 0.4 s full-lock flick toward the cliff at 12 m/s on the bend near s=160-200 falls even with dirt grip. Cause is the bend near the drop plus a weak autopilot recovery, not surface grip.
- Gates: lint, typecheck, build green; all ride tests pass; `tests/core/stuckHang.test.ts` timed out once in the full parallel run and passes alone (unrelated flake).
- NOT verified on device. The owner has the LAN preview QR but has not reported back yet.

## Constraints and known facts for the plan
- Done = phone-visible: 390x844 and 844x390. Playwright swiftshader is a gate, not a device test.
- Phone test path: `pnpm build`, `vite preview --host 0.0.0.0 --port 4174`, curl 200, PNG QR via qrencode, delete the PNG before committing.
- **Gyro on iOS Safari needs a secure context (HTTPS)** and `DeviceOrientationEvent.requestPermission()` from a user gesture. The LAN `http://` preview will not deliver orientation events on iPhone. Options include gh-pages (HTTPS, manual push by owner decision), a self-signed cert on vite preview (needs a dependency such as @vitejs/plugin-basic-ssl: ask before adding), or a tunnel. The plan must pick one and say so.
- Ask before adding dependencies. Stock three.js only, no custom shaders. Prototype tunables live in `src/ride/tuning.ts`, not `tuning.json`.
- Visual rule: every state the UI shows (stand/sit, balance warning, wobble, gyro on/off, calibrate) gets its own icon or visual, not text only. A first-run hint shows the gestures (GIF/visual).
- Routing for the build after the plan: Sonnet plans tasks and builds; juniors (hunter/cursor) only for tick-box single-file tasks with a command-verifiable done_when; Haiku explores.
