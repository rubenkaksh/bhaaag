# Before-review: terrain, seam and HUD build (2026-12-02)

Premium review seat (Opus, high). Read-only; no gates, no git, no source edits. Inputs: `docs/design/terrain-and-hud-look.md` (the design, "D:" below), `docs/reviews/terrain-hud-evidence-2026-12-02.md`, `docs/sessions/2026-12-02.md` (T515 diagnosis), the 6 baseline shots, the 2 emulation shots, the owner's 3 iPhone shots, `public/assets/textures/backdrop/near_medium.webp`, `src/content/house/houseSpec.ts:102`, `package.json:8`, `docs/sessions/2026-12-01.md:7,23`.

Mission check: the plan serves the Product Purpose (a readable golden-hour Newari hillside, light on the phone). It changes no gameplay AABB, keeps stock materials and the colour language. **One hard constraint makes it fragile: the initial chunk has only about 2.2 KB of headroom** (257,771 B gz measured 2026-12-01 against the 260,000 B cap). D budgets 1,500 B for icons alone. See section 5.

---

## 1. Verdict on the root cause

**The design's root cause stands for S4 (mirror) and S5 (float / walk on air). It stands only in part for S1 (facets) and S2 (pale band). One rule in the S5 fix is wrong and must change before T514 starts.**

### 1.1 What the new evidence changes

1. **D's pad height for house bodies is wrong. It would dig a 2 m pit around every house.** D B1 says "house body footprint: pad y = body min.y − 0.03 m". Bodies start `HK.bodyBelow = 2.0` m **under** the local ground (`houseSpec.ts:102`, `houseKit.ts:64`, `graph/place.ts:513`). In nagarkot-home some ground-contact solids reach 9 to 12 m below their top (probe rows 6, 16, 32: min −28.77 m against top −19.87 m). Also, the solid data carries no kind (session file :15), so "is this a body?" cannot be read from min/max. **Ruling:** the pad target is the ground the player can see and stand on, not a solid's min. T514 replaces the rule with the outcome tests in contract 3.3 (walk tops matched, wall bottoms covered, no pits, slope cap). Pads key on (a) a walk-surface top within 4 m of the natural `terrainY`, then (b) a house's emitted `groundY` (that is, body min.y + 2.0), never on min.y. The `style` array from the level draft (STYLE_BODY and the others) may be used if it is present for graph levels. Otherwise the rule uses geometry.
2. **S5 has a bigger cause than terraces.** The probe shows flat 8 m footprints on a 20° grade. On its own, the grade puts about 2.9 m of ground height under each footprint: the worst probe values are 2.07 to 2.77 m, with tops both floating and buried. The terrace undersampling adds up to 1.8 m (49 of 126 solids differ by more than 0.3 m from `terrainY`). Pads fix both. Removing the terraces alone fixes neither the floating nor the walking on air. So D's B1 pads are the real fix and the terrace removal is secondary. Root cause stands; its ranking changes.
3. **S1: the owner's "faceted" shot is the MAP view, not the play camera.** In 674529ec the MAP button is lit gold (it is pressed) and the camera is roughly 100 m up. In the other two shots MAP is dark. The emulated run showed no stepped terrain because it was taken at the start camera. It is therefore **not** proven that the phone renders differently from desktop. Most of the visible faceting in that shot, and in every baseline landscape shot, is **flat-shaded tree crowns** (`flatShading: true`, kit.ts). The rest is long straight terrace polygons on the coarse outer grid. D's A1 H2 ("the coarse pointer amplifies it") is unproven and now unlikely to matter. Its B1 smoothing plus B6 smooth trees together still cover what the owner saw.
4. **The owner's phone was on Medium or High, not Low.** All three owner shots show the GLB hero "Kiran". On Low the hero is the primitive mannequin (baseline `390x844-low.png`). The GLB hero loads only on Medium/High. That answers D's F2 for the moment of the shots. A later drop by the governor is still possible.
5. **The near card bottom fades to transparent (D's F3, settled by inspection).** About the bottom 12-15% of `near_medium.webp` is an alpha fade. Two consequences follow:
   - D's `NEAR_BASE` ("bottom-row average colour") would sample transparent pixels. It must sample the lowest rows with alpha ≥ 0.98.
   - The fade shows the far card through the near card's base. In all shots this makes a "reflection" band under the forest ridge, which is part of what reads as a "mirrored valley" in the owner's 9c0ad5b3 and in the baseline Low shot.
6. **D's ground ring cannot reach the near card's bottom sightline.** On D's own numbers (camera y ≈ 16 m, ring y ≈ −143 m, outer radius 460 m), the ring's edge sits about 19° below the horizon. The card's bottom edge sits about 15° below. Between those two angles the ring draws nothing, and only the dome tint hides the gap. **Ruling:** T511 adds a camera-centred **skirt** cylinder:
   - radius 449 m, `MeshBasicMaterial`, `fog: false`, colour `NEAR_BASE_TINT`;
   - it runs from the near card's lowest opaque row down to the ring's y, so the fade blends into the skirt and not into the far card;
   - the ring's outer radius becomes 449 m to meet it.
   This costs a few hundred bytes and closes the gap by geometry rather than by a colour coincidence.
7. **S2 attribution is split.** The pale band in the MAP shot has a straight top edge, flat colour and faint trees showing through it. That fits the additive haze cylinder (r 240 m, centred on the world, not on the camera) seen from above (D A2 H1). In play shots the pale patch is fogged terrain on the left (`390x844-low.png`, owner 9c0ad5b3). D's B3 fixes the first. It does not fix the second, and D deliberately does not retune fog. Contract 3.2 handles this with an attribution step.

### 1.2 What the evidence does NOT yet prove, and the cheapest measurement for each

| # | Unproven | Cheapest measurement | Owner of it |
|---|---|---|---|
| U1 | That the faceting shows on the phone at the play camera at all (as opposed to only in MAP view and on the trees) | Emulated iPhone (390x844, DPR 3, touch) and desktop shots, same build, Medium, **MAP held 2 s** at t ≈ 12 s (spot S1, section 4). Facets in both: not phone-specific, D stands. | T515r (Haiku) |
| U2 | The pad rule is safe on long footprints. A footprint whose natural ground spans more than 3 m would make the 6 m blend into a cliff. | Probe table: every solid's footprint size, `style` if present, min/max, and `terrainY` at its 4 corners (span = max − min). Report how many spans exceed 3 m. If any do, T514 uses a stepped retaining edge (stone, contract 3.4) on that side instead of a grass blend. | T515r |
| U3 | Heights at the two owner spots (not measured) | Not needed for the fix: the all-solids pad test in 3.3 covers them. They are needed for like-for-like shots only. Haiku picks the candidate spots from the solids (S2 = the longest roof deck with terrain more than 4 m below its downhill edge; S3 = a lane walk solid between two bodies whose end overhangs a drop of more than 3 m). T514 adds `&spawn=x,y,z` under the existing `debug` flag if no such hook exists (≤ 120 B gz). | T515r, T514 |
| U4 | Which pale band is haze and which is fog | T511 commits the haze change (B3) **alone first**. Re-shoot S1 MAP and S0-SUN. A band that is gone was haze. One that remains is fog on far terrain, and T511 step 2 applies. | T511 |
| U5 | Whether the terrain and sky modules are in the initial chunk (this decides whether T511/T514 bytes count against the 2.2 KB) | One build: grep the JS that `dist/index.html` loads for the literals `horizonHaze` and `zt.graphicsTier`. Report which chunk holds each. | T515r |
| U6 | Exact rows of the near card fade | `python3 -I` with PIL: mean alpha per row of each `near_*.webp`. Report the first row from the bottom with alpha ≥ 0.98. | T515r |
| U7 | Whether lane solids are drawn on graph levels (D A5 H2) | Same probe as U2: count solids by `style` and by whether `levelView` emits a mesh for them. | T515r |
| U8 | Whether the governor drops an iPhone from Medium to Low after a denser ground | The debug overlay shows `tris`. Owner reads Settings → tier after 60 s of play, once, after T514 (D section E step 2). | owner, after T514 |

---

## 2. Build order

**Final order: T515r → T517 → T511 → T514 → T516 (+B6 trees) → T512 → T518 → T519.** T518 and T519 may run in parallel on their own branch from the start: they touch no terrain file.

Changes to your proposed order (T514, T516, T511, T517, T512, T518, T519):

| Change | Reason |
|---|---|
| **T515r added first** (Haiku, no src edits) | It captures the before-pack (section 4) and settles U1, U2, U5, U6 and U7. U2 and U5 change how T514 and T511 are built. About 30 minutes of Haiku. |
| **T517 moved ahead of T514 and T511** | T511 bakes `NEAR_BASE` from `near_*.webp`, and T517 regenerates those files. T511 first would bake stale hexes. Both edit backdrop.ts:142-176. T517 is also the cheapest visible win (the mirror shows in every shot). |
| **T511 moved ahead of T514** | The white gap is the owner's most visible complaint. Its inputs do not depend on T514: the ring's y is computed at runtime from the ground mesh's bounding box. T512 later re-runs T511's seam samples as a regression check. |
| **B6 (smooth trees) moved from T512 into T516** | Flat-shaded crowns are the most visible faceting in owner shot 674529ec and in every landscape baseline. They live in decor/kit.ts, the same file as the plinth. The work is tick-box, costs 0 KB and suits cursor. |
| **T516 made conditional** (the plinth part) | Once pads match the ground, the plinth may be invisible everywhere. Skip rule in contract 3.4. |
| T512 stays after T514 and T516 | It needs T514's `uv1` channel and the 2.0 m band key. |

Engines as in D, except: T515r = Haiku; T516 = cursor (trees + plinth); T511 now also builds the skirt (Sonnet).

---

## 3. Acceptance contracts

Rules for every card:
- **Pass** = every check passes. **Fail** = any check fails, and the card goes back to its builder with the failing check id.
- The phone check (owner, iPhone 13, portrait and landscape) is the judge. Headless and emulated shots are gates. Every report says "not verified on device" until the owner replies.
- Every card also: lint, typecheck, test and build pass; `textureBudget` is green; the initial chunk (sum of the gzip sizes of every JS file `index.html` loads) is reported before and after, stays within the card's JS budget (section 5) and stays ≤ 260,000 B.
- Shot names follow section 4. A numeric check names the file or command that prints the number.

### 3.0 T515r (rest of the diagnosis; Haiku; no src edits, temporary probe files deleted)
1. The before-pack of section 4 exists: every file is present, count reported = expected count.
2. U2 table in `docs/sessions/2026-12-02.md`: N solids listed, spans greater than 3 m counted.
3. U5: chunk membership of `horizonHaze` and `zt.graphicsTier` stated.
4. U6: fade start row per near card.
5. U1: S1-MAP emulated and desktop shots side by side, with a one-line verdict "facets in both / phone only / neither".
Pass = 5/5. If any is "partly", write "partly" and name what is missing.

### 3.1 T517 (backdrop mirror)
1. `tests/render/backdrop.test.ts`: number of layers using `MirroredRepeatWrapping` = **0**.
2. `tools/tile_cards.py` prints, for each of the 5 regenerated files, the mean ΔE between the first and last 2 px columns: every value **≤ 3**.
3. Bytes per file within **±10%** of today's (far_medium 40.9K, far_high 95.8K, near_low 22.8K, near_medium 50.5K, near_high 121.7K). Fade start row per near card unchanged (±1 row, from U6).
4. `T517-{before,after}-S0-yaw{0,90,180,270}-medium-844x390.png`: no ridge silhouette appears flipped beside itself in any frame (reviewer judges the 4 pairs).
5. Phone: the owner turns 360° at the start; no mirrored ridge.

### 3.2 T511 (haze, dome, ring, skirt, river)
Built in two commits: (a) B3 haze only, then (b) the rest.
1. U4 attribution: `T511a-after-S1-map-medium-390x844.png` against the before shot. The session file records which pale band left with the haze change. **Step 2 (conditional):** if a pale terrain band remains in S1, the fog near/far in MAP view are offset by the MAP camera's height above the play camera while MAP is held. Play fog stays unchanged. No camera change.
2. `tests/render/seam.test.ts`:
   - the haze uses `NormalBlending` and follows the camera in x, y and z;
   - the dome below the horizon, the ring's outer vertex colour and the skirt colour each equal `NEAR_BASE_TINT`, for each tier;
   - `NEAR_BASE` is sampled from rows with alpha ≥ 0.98 (the script prints the row index and the alpha).
3. Coverage test, in Node, from the start camera and the MAP camera: 360 azimuths × elevations −1° to −30° in 1° steps. Every ray hits the terrain, ring, skirt or an opaque card row. **Misses = 0** (count reported).
4. Seam samples: 10 samples 4 px apart on vertical lines at x = 25%, 50% and 75%. Taken in `S0-yaw0` and `S0-SUN`, at 390x844 and 844x390, on Low and High. **No adjacent ΔE above 6, and no sample above luminance 0.85** below the snow line. The table goes in the session file.
5. `T511-after-S3-lane-medium-390x844.png`: a 20x20 px patch just past the lane end is within ΔE 10 of the terrain or `NEAR_BASE_TINT`. Not dark blue-grey, not pale.
6. Phone: turn toward the sun at the start. No pale or white band, and no green next to a yellow band. Hold MAP: the river and the ground show, with no void.

### 3.3 T514 (pads, terrace geometry removed, grid)
1. `tests/render/terrainPads.test.ts` over **every** solid of nagarkot-home (N reported). Violations = **0** for each rule:
   - (a) every walk top within 4 m of the natural `terrainY`: the mesh under its whole footprint is within **0.05 m** of the top;
   - (b) every drawn house wall: its bottom is ≤ the ground ≤ its bottom + 0.9 m;
   - (c) no pad lies more than **1.0 m** below the natural `terrainY` at the footprint centre (no pits);
   - (d) every blend slope is ≤ **35°**, and no visible drop is more than 4 m (`docs/graphics-spec.md:6`).
2. AABB identity: a SHA-256 of `world.solids`, `ramps`, `anchors` and `ladders` for nagarkot-home and every visible Classic level is **identical** before and after.
3. Vertex budget: Low ≤ **12,000**, Medium ≤ **20,000** (lowered from D's 40,000: Medium is the phone default and the governor's trigger), High ≤ **40,000**. The debug `tris` count at `S0-yaw0-medium` is ≤ baseline **162,586 + 25,000**.
4. `terrainY` has terrace amplitude 0 (unit test). `T514-after-S1-map-medium-390x844.png`: no straight stepped polygon bands on the hillside.
5. `T514-after-S2-roof` and `-S3-lane`, Medium, 390x844: the hero's feet are on visible ground or roof; no sky or backdrop pixels between the lane edge and the ground.
6. Phone: at both owner spots the feet touch the ground and no house floats. The owner reads the tier after 60 s (U8).

### 3.4 T516 (trees smooth; plinth conditional)
1. Trees: foliage `flatShading` is false; each crown is 3 merged icospheres at detail 1, two-tone vertex colour. Triangles per tree ≤ **1.5×** today's, and `tris` at `S0-yaw0-medium` is reported.
2. Plinth skip rule: if T514's rule (b) result shows every wall bottom within 0.05 m of the ground on all 4 sides, the plinth is **not built** and the session file says so. Otherwise: every body has a plinth 2.0 m deep, inset 0.04 m, using `stone_warm` (test), with the maximum visible height ≤ **0.9 m** (number reported).
3. If U2 found spans greater than 3 m: on those sides the plinth becomes a stone retaining edge to the natural ground, and rule (d) is re-run.
4. `T516-{before,after}-S2-roof-medium-390x844.png` and `-844x390-high`: crowns read rounded, with no faceted silhouettes.
5. Texture bytes +0. Phone: the trees read soft, not faceted.

### 3.5 T512 (ground texture, palette, terraces as light)
1. Bytes per tier, before and after, against the caps 150 / 300 / 600 KB; `textureBudget` green. If High fails, the 256 px detail map ships on High (D B2).
2. The lightMap is set up for r187 (`package.json:8`): a `uv1` attribute exists and `lightMap.channel === 1` (test).
3. Mean luminance of a fixed lower-hillside crop in `S0-yaw0` is within **±10%** of the before shot, on Low and High (no wash-out).
4. `FAR_HAZE` is gone. T511 check 4 re-run: still passes.
5. `T512-after-S1-map-{low,high}-390x844.png`: no visible tiling period, and terraces read as soft stripes. One side-by-side PNG with the Himalaya photo crop for the owner.
6. Phone: the grass reads as painterly fields, not mud or stripes.

### 3.6 T518 (HUD material)
1. `tests/ui/hudTokens.test.ts`: no hex literal in hud.ts; `aria-label` set for each of the 4 action modes.
2. `backdrop-filter` count in HUD CSS = **0**.
3. Gold only on interactive elements: the reviewer lists every selector that uses `--gold` (list in the session file); objective, timer, HOP and toast use bronze.
4. Playwright bounding boxes at 390x844 and 844x390: HUD box overlaps = **0**; everything inside the safe area; every touch target **≥ 44 px**.
5. One PNG: `T518-after-S0-yaw0-medium-{390x844,844x390}` next to `ref-loading.webp`.
6. CSS ≤ +3 KB gz. Phone: the HUD reads as dark wood and brass, the same family as the lobby.

### 3.7 T519 (state icons)
1. `setAimReason` codes enumerated, N reported; icon map 1:1 (count = N).
2. Every C5 state id resolves to a symbol (count = table count, reported).
3. Icon sheet PNG: every icon at 24 px and 40 px on the wood slab.
4. Word-only controls = **0** (HINT and MAP use icons plus `aria-label`).
5. Eager JS ≤ **+500 B gz**. Icons for toast, win and aim reasons sit in a lazy chunk.
6. Phone: the action icon changes between jump, hook, brake and climb; gold appears only on pressable things.

---

## 4. Screenshot plan

Harness: the T515 Playwright script, named in the session file. URL `?mode=classic&level=nagarkot-home&gfx=<tier>&debug`, PLAY, wait 9 s for the flyover, no input unless the spot says so. Two device classes: **emul** = Chromium iPhone emulation (390x844 or 844x390, DPR 3, touch, coarse pointer); **desk** = the T515 SwiftShader baseline setup (only for U1). Before and after use the **same script, flags and build mode**; the after-review rejects pairs that differ.

Spots:
- **S0-yaw0**: start camera.
- **S0-yaw{90,180,270}**: horizontal look-drag of W/4, W/2 and 3W/4 px at a fixed speed.
- **S0-SUN**: the yaw at which the sun disc is centred. Record the drag in px once in T515r and reuse it.
- **S1-map**: MAP held for 2 s.
- **S2-roof** and **S3-lane**: via `&spawn=` from U3. Before T514 lands, use the T515r coordinates with the nearest existing spawn method, or mark "not capturable before".

Folder: `docs/screens/review-2026-12-02/`. Name: `<card>-<before|after>-<spot>-<tier>-<WxH>.png`.

| Card | Spots | Tiers | Sizes |
|---|---|---|---|
| T515r (before-pack for all) | S0-yaw0, S0-SUN, S1-map, S2-roof, S3-lane | low, medium, high | 390x844, 844x390 |
| T517 | S0-yaw0/90/180/270 | medium | 844x390; plus S0-yaw0 on low and high at 390x844 |
| T511 | S0-yaw0, S0-SUN, S1-map, S3-lane | low, high (+ medium for S1) | 390x844, 844x390 |
| T514 | S1-map, S2-roof, S3-lane | medium (+ high at 844x390) | 390x844 |
| T516 | S2-roof, S0-yaw0 | medium, high | 390x844, 844x390 |
| T512 | S0-yaw0, S1-map | low, high | 390x844 |
| T518, T519 | S0-yaw0, S1-map, pause open | medium | 390x844, 844x390 |

Each card's "before" is the previous card's "after" (re-shot on the new base, not copied from T515r). The debug overlay's `tris` and `fps` lines are copied into the session file for every Medium shot.

---

## 5. Risks to watch in the diffs

1. **Initial chunk: about 2,229 B of headroom.** Per-card JS budget (gz, eager): T517 50, T511 400, T514 600 (spawn hook included), T516 150, T512 200, T518 300, T519 500, total 2,200. A card over its budget lazy-loads its addition, for example into the scenery chunk if U5 shows that terrain is lazy. It does not borrow from a later card. A diff that imports a three.js class not already in the bundle (`RingGeometry`, `CylinderGeometry` for the skirt) needs its byte count checked.
2. **Texture caps:** 150 / 300 / 600 KB. High is the tightest (backdrop alone is 352,408 B). T517 ±10%; T512 at most +38 KB net on High.
3. **Camera:** any change to the camera position, field of view, `lookAt`, follow offset or MAP camera constants is a reject (owner rule, 2026-11-11). The MAP fog offset (3.2 step 2) changes fog, not the camera.
4. **AABBs:** no file under `src/core`, `src/content` or the level JSON may change in T514, T516 or T512, except a read-only export of `groundY` or `style` to the renderer. Contract 3.3 check 2 is the hash test.
5. **Low tier stays stock:** no normal map, no `MeshPhysicalMaterial`, no post, no shadows on Low. The lightMap and the `MeshBasicMaterial` ring and skirt are stock built-ins, so they are allowed. Watch for a tier gate accidentally dropped in `groundDetail` or `tierMaps`.
6. **Frame time:** denser ground plus smooth trees raise the triangle count. The governor can drop an Auto-Medium phone to Low, which makes everything look worse. Medium stays at 20,000 vertices or fewer (3.3 check 3).
7. **lightMap wash-out:** in r187 the lightMap adds light. An overbright stripe re-creates the pale band. 3.5 check 3 guards it.
8. **Colour language:** the river glint must not read gold. The HUD gold stays on interactive elements only. The terracotta lane borders are existing and untouched.
9. **Pad pits:** any pad keyed on a solid's `min.y` is a reject (section 1.1 item 1).

---

## 6. Brief for the after-review (copy verbatim)

> You are the after-review seat (Opus, high, split seat) for Bhaaag card `<ID>`, worktree `<path>`. Mission pointer: read `PRODUCT.md` first; stop and say so if the diff works against its purpose or Non-goals. CAPS: 40 own tool calls, 6 delegates, 25 turns, hand off at 120k context. NO gate runs, NO git (read-only included), NO source edits. Tool rule: CodeGraph before grep/Read; Bash via rtk proxies; one simple command per call.
>
> INPUT, all as files (Haiku or Sonnet collected them; you do not run anything): the card diff as `docs/reviews/<ID>-diff.patch`; the gate output (lint, typecheck, test, build) as `docs/reviews/<ID>-gates.txt`; the initial-chunk figure before and after; the `textureBudget` output; the before and after PNGs named in `docs/reviews/before-review-2026-12-02.md` section 4 for this card; the session-file table for this card.
>
> JUDGE against `docs/reviews/before-review-2026-12-02.md`:
> 1. Section 3, this card's contract: mark each check PASS, FAIL or NOT EVIDENCED, citing the file and the number. NOT EVIDENCED counts as FAIL.
> 2. Section 5, risks 1-9: scan the diff for each and name the file:line of any hit. The per-card JS budget and the 260,000 B cap are hard limits.
> 3. Compare each before/after pair like for like. Reject a pair whose spot, tier, size, flags or harness differ.
> 4. Write the verdict to `docs/reviews/<ID>-after-review.md`: MERGE, FIX (a numbered list, each item naming the failing check) or REJECT (with the reason). Add "not verified on device" unless the owner's phone reply is in the session file.
>
> Report back only: the file path, the verdict, and the top 3 findings.
