# T511 after-review (haze, dome, ring, skirt, river), 2026-12-02

Seat: Opus, high, split seat. Read-only: no gates, no git, no source edits. Inputs: `docs/reviews/T511-diff.patch` (T511 hunks only; the T517 hunks in backdrop.ts are not judged here), `docs/reviews/T511-gates.txt`, `docs/sessions/2026-12-02.md` (`## T511 build`, lines 268-289), the shots in `docs/screens/{baseline-2026-12-02,after-T517,T511-step1-haze,after-T511}/`, the owner's phone shots 9c0ad5b3 and e6a15fca. The pixel numbers marked "reviewer" below come from the reviewer's own script, which read the PNGs. It is not a gate.

**Verdict: FIX.** The architecture is right: camera-centred ring and skirt, dome tinted below the horizon, haze centred on the camera, all stock `MeshBasicMaterial`, no camera change, no AABB change, +204 B eager. The white gap and the mirrored valley are gone at the start camera. But the seam is now a **flat dark olive band with a pale streak through its middle**, and 4 of the 6 contract checks have no evidence. The check-4 numbers the builder did not take fail when the reviewer samples them.

**Not verified on device.** There is no owner phone reply in the session file. The phone test is pending list item 7 (`docs/sessions/2026-12-02.md:265`).

Mission check: the diff serves the Product Purpose (a readable golden-hour hillside, light on the phone). It touches no Non-goal: stock materials, no custom shader, no gameplay change.

---

## 1. Contract 3.2

| # | Check | Result | Evidence |
|---|---|---|---|
| common | lint, typecheck, test, build | PASS | `T511-gates.txt:3,6,20,34`: exit 0 four times. `:13`: 1106 passed, 1 skipped |
| common | textureBudget green; initial chunk | PASS | session `:273`: 253,487 -> 253,691 B (+204 ≤ 400; ≤ 260,000). The figure is in the session file only, not in gates.txt. Texture bytes +0 |
| 1 | U4 attribution: `T511a-after-S1-map-medium-390x844.png`, and the session file says which pale band left with the haze | **FAIL (not evidenced)** | No after MAP shot. The session file (`:289`) says "not reached by the harness", but T515r did capture MAP with this harness (`baseline-2026-12-02/map-emul-medium.png`, `map-desktop-*.png`). No attribution is written, and the step-2 decision (MAP fog offset) was never made |
| 2a | Haze uses `NormalBlending` and follows the camera in x, y, z | PASS | `tests/render/seam.test.ts` "horizon haze (T511 step 1)": three camera positions, constant offset |
| 2b | Dome below the horizon, ring outer vertex and skirt equal `NEAR_BASE_TINT` on every tier | PASS | `seam.test.ts` "seam colours", 3 tiers, plus the `setSkyTier` repaint test |
| 2c | `NEAR_BASE` sampled from rows with alpha ≥ 0.98 | PASS (weak) | `textureManifest.ts` rows 220/344/764 match the independent last-opaque-row values from `tile_cards.py --check` (session `:210-214`). The near_base.py printout (row + alpha) is not in the session file |
| 3 | Coverage: start camera and MAP camera, 360 az × −1° to −30°, misses = 0 | **FAIL (partly)** | `seam.test.ts` "gap coverage" covers 6 cases (3 tiers × camera y 16 and 60), with 400 rays from the horizon down to the card's bottom edge (about −15°) only. Not covered: the MAP camera height, elevations −15° to −30°, and the terrain. Azimuth invariance is fine because the geometry is camera-centred |
| 4 | Seam samples at x = 25/50/75%, S0-yaw0 + S0-SUN, both sizes, Low + High: adjacent ΔE ≤ 6, luminance ≤ 0.85 | **FAIL** | The builder took only x = 50% on 390x844 **Medium** (not a contract tier), S0-yaw0 only. His "before" column is the pre-T517 baseline, not T517's after (section 3). Reviewer, same 10 × 4 px windows (portrait y 392-428, landscape y 104-140), on the after-T511 shots: **ΔL alone** (a lower bound on ΔE) is above 6 at x = 25% and 75% in all six shots: portrait 7.8-13.7 at the card-to-skirt join, landscape 8.8-14.6 (x = 25% in landscape crosses foreground trees, 25.4-42.4, same as T517). x = 50% portrait is 5.5-5.6. Luminance ≤ 0.85 passes everywhere (max 0.123) |
| 5 | `T511-after-S3-lane-medium-390x844.png` | **FAIL (not evidenced)** | Not shot and not marked "not capturable before T514" (allowed by review section 4) |
| 6 | Phone | **FAIL (not evidenced)** | On device: not verified |

Result: 3 of 6 numbered checks plus the common checks pass, so the contract fails (rule: any failing check fails the card).

## 2. Section 5 risks

1. **JS budget:** no hit. +204 B eager (session `:273`) against T511's 400 B. The ring, skirt and river live in backdrop.ts, which is lazy-loaded (session `:191`). `MeshLambertMaterial` is a new import there, also lazy. `CylinderGeometry` was already imported.
2. **Texture caps:** no hit. +0 bytes; textureBudget green.
3. **Camera:** no hit. scene.ts only passes the tier to the sky (`scene.ts:124`, `:419`). No fov, lookAt, offset or MAP constant changes.
4. **AABBs:** no hit. Nothing under `src/core`, `src/content` or the level JSON changed.
5. **Low stays stock:** no hit. Ring and skirt use `MeshBasicMaterial` (backdrop.ts:294, :305). The river uses `MeshLambertMaterial` (backdrop.ts:333), which is stock. No shadows (`userData.cast = false`, no `castShadow`), no post.
6. **Frame time: hit (watch).** +3 draws on every tier (`GROUND_DRAWS`, backdrop.ts:134) and +1,122 tris (Medium overlay 162,586 -> 163,708: ring 1,024 + skirt 96 + river 2). Low 844x390 now reads **52 calls against the Low cap of 55** (`docs/graphics-spec.md:62`), which leaves 3 for T514/T516. Tris were already over the spec caps before T511 (Low 104,854 vs 60k; High 187,346 vs 170k), so that overage is not T511's, but T511 adds to it.
7. **lightMap wash-out:** not applicable.
8. **Colour language:** no gold hit. The river glint is `HAZE` `#eaa978` (skyView.ts:30), which is peach, not gold. **New pale-band risk:** the river keeps the default `fog: true` while the ring has `fog: false`. A river more than 620 m away (Medium fog far) renders as pure `#eaa978`, a pale peach strip lying on a dark ring. That is exactly what the MAP view would show. The river appears in no shot (session `:289`).
9. **Pad pits:** not applicable.

Also seen in the code (not risks 1-9):
- **The haze peak is in the wrong place** (skyView.ts:305, `HAZE_PEAK_Y = -123`, hard-coded). The skirt top (the real seam, `skirtTopOffset`) is at about −103.7 m on every tier. The peak sits about 19 m lower, at the card's fully transparent bottom edge. The veil therefore misses the seam and draws a lighter horizontal streak across the middle of the dark band, visible in every after shot.
- `RING_FOG` (backdrop.ts:206) copies the graphicsTier fog values (graphicsTier.ts:243, :270) and will drift if fog is retuned. It should read them from `renderConfigFor`.
- `refreshGround` refreshes every 90 calls (3 meshes, so every 30 frames). After a level switch, the ring can stay at the old level's height for up to 0.5 s. Going from a high level to nagarkot-home, a dark disc could then cover the lower hillside for that time. Refreshing when `terrainZMin()` changes avoids it.
- The test edits do not weaken anything. budget.test keeps exact equality (2+3). sky.test tightens max alpha from 0.35 to 0.28, and the move from additive to normal blending is what the contract asks for. The backdrop.test card filter is needed. Its `length > 0` could become `=== BACKDROP_LAYERS[tier].length`.
- graphics-spec fog rows: this is a doc alignment to the existing code values. Fog itself is unchanged.
- The chase collapse (skirt and river scale to 0 when the camera is less than 30 m above the ring) is sound by logic. The ring is front-face only, so it vanishes from below, and the dome below the horizon stays dark, so no white gap comes back. Accepted as logic-only.

## 3. Pairs (like for like)

| Pair | Verdict | Why |
|---|---|---|
| `baseline-2026-12-02/*` vs `after-T511/*` | **REJECTED as T511 evidence** | The base differs: eff4d2c without T517 against T517 + T511. Review section 4 says a card's before is the previous card's after. The builder's pixel-table "before" column is this baseline (reviewer resample at x = 195: `#18140d #292013 #3c2f1d #745534 …`, identical to the baseline and not to after-T517). Part of the 21.8 -> 5.5 drop is T517's mirror fix |
| `after-T517/*` vs `after-T511/*` (6 shots) | Accepted, S0-yaw0 only | Same URL flags, 9 s flyover, overlay pos 0, −2, 0, same harness family (baseline-shots.mjs, session `:194`). The T511 section does not name its harness: assumed the same |
| `T511-step1-haze/*` vs `after-T511/*` | Accepted, isolates step 2 | Same conditions; calls 42 -> 45 |
| S0-SUN, S1-map, S3-lane | Missing | S0-SUN cannot be reached by dragging: the player cannot turn the camera yaw (session `:236`) |

What the shots show against the owner's phone shots:
- **Mirrored valley** (9c0ad5b3: the forest ridge reflected under itself): gone at the start camera in after-T517 and after-T511 (T517's work).
- **White/pale gap** (e6a15fca: the pale, blue-grey strip below the ridge between the houses; baseline 844x390-high y ≈ 105-130): **gone** in after-T511. Step 1 alone did not remove it: in T511-step1-haze the far card still shows through the fade.
- **Green next to a yellow seam:** gone. **It is replaced by a uniform dark olive band**, about 5% of the screen height in portrait (luminance 0.02-0.05, L* about 13-22), with a lighter streak through its middle from the misplaced haze peak. Seen at 3× zoom, it reads as a dark lake or a void, not as a valley shadow. It is darker than both the ridge above it and the sunlit terrain in front of it. That is the reverse of aerial perspective under the warm fog `#eaa978` at golden hour. It is less jarring than the white gap, but the owner will likely report it as "a dark band". **Too heavy:** the builder's caveat is confirmed.

## 4. FIX list

1. **Checks 4 and 6 (look). Sonnet.** Keep `NEAR_BASE_TINT` only where the skirt meets the card. Give the skirt vertex colours: top row = `NEAR_BASE_TINT`, then a blend over the skirt height to a hazed valley colour, `lerp(NEAR_BASE_TINT, FOG_HAZE, f)` with f at about the fog fraction of terrain at 449 m (about 0.6; tune against the shots). The ring's outer vertex colour becomes the skirt's bottom colour. Merge ring and skirt into one geometry (the flat disc ignores the y scale), which saves 1 draw on every tier and helps risk 6. Move the haze peak to `skirtTopOffset(tier)` (derived, not −123) so the veil covers the join instead of drawing a streak. Stock `MeshBasicMaterial` only. **Contract 3.2 check 2b is amended by this review:** the skirt's top-row colour equals `NEAR_BASE_TINT`, and the ring's outer vertex colour equals the skirt's bottom-row colour, on every tier (test). Same pass: read `RING_FOG` from graphicsTier, refresh the ground state on a `terrainZMin()` change, and make backdrop.test check the exact card count.
2. **Check 3. Sonnet** (in the same pass as item 1). Extend the coverage test to the MAP camera height (read the existing MAP constant, change nothing) and elevations down to −30°. Report N rays and misses.
3. **Check 1 + risk 8. Haiku.** Capture S1-map, Medium, 390x844, with the T515r MAP method that produced `baseline-2026-12-02/map-emul-medium.png`. Capture it on the step-1-only state and on the after state, and write in the session file which pale band left with the haze. Say whether the river shows as a pale peach strip. If a pale terrain band or a pale river remains, hand back to Sonnet: step 2 (MAP-only fog offset, no camera change), and/or `fog: false` on the river with a pre-fogged colour.
4. **Check 4 evidence. Haiku**, after item 1. Contract samples: x = 25/50/75%, 390x844 and 844x390, Low and High. The before is `after-T517/*`, not the baseline. The table goes in the session file with full ΔE76 (not ΔL). S0-SUN replacement (the start yaw cannot be dragged, session `:236`): one frame from the flyover with the sun disc in view, its time recorded, same frame before and after. Name files per review section 4.
5. **Check 5. Haiku.** Mark S3-lane "not capturable before T514" in the session file. The check moves to T514's after-review.
6. **Check 6. Owner**, through the controller. A single phone test of T517 + T511 (pending item 7). The phone text is amended: "watch the flyover and the first zip toward the sun", because the start yaw cannot be turned.

Re-review: only items 1-4 need a new look (the shots, the session table and the seam.test diff). Risks 1-5 stay cleared unless item 1 adds an eager import (it should not: backdrop.ts is lazy).
