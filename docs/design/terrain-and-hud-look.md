# Terrain, backdrop seam and HUD look (design, 2026-12-02)

Premium design seat (Opus). Input: `docs/reviews/terrain-hud-evidence-2026-12-02.md` plus one Haiku read-only follow-up (2026-12-02, answers quoted here as "H:" with file:line). References viewed: `art/plates-2026-12-01/ref-lobby.webp`, `ref-loading.webp` (same image as `docs/reference/ui-reference.webp`), `docs/reference/himalaya-valley-photo.jpg`, `target-village-backdrop.png`. Cards read: T466, T510, T511-T515.

Mission check: nothing here works against PRODUCT.md. Every change is stock three.js materials and maps, adds 0 B to the initial JS chunk except the HUD icons (cap below), keeps the Low tier stock with no post, keeps the camera and every gameplay AABB, and keeps the colour language (gold = interactive, cream = safe, terracotta = danger). One risk to watch: High-tier texture bytes (section B2).

Level under test: the Classic default is **Nagarkot Home** (`DEFAULT_LEVEL = 'nagarkot-home'`, src/app/modes/levels.ts:24), a generated graph level whose ground uses the **field branch** of `terrainY` (H: placeDecor.ts:985, levelView.ts:265, homeAssets.ts:55). "Reach the Target" is static HUD text (hud.ts:82), not a level.

---

## A. Root causes, ranked by evidence

### A0. The short answer

Two causes explain four of the five symptoms. Tier selection explains none of them.

1. **One ground mesh for every tier, sampling a terraced field it cannot resolve, with no knowledge of house footprints, and nothing beyond its edge.** It explains the faceting (S1), the floating houses and the walk on air (S5), and the geometric half of the pale gap (S2).
2. **Haze is applied three different ways at the same seam.** The terrain gets linear scene fog, the near ridge card gets a hand-set tint of 0.12, and the horizon haze is additive. This explains the white half of the gap (S2) and the green/yellow bands (S3).
3. The mirrored backdrop (S4) is a separate one-line cause.

`buildGroundMesh()` takes no tier argument (groundMesh.ts:107) and runs whenever scenery is on (H: placeDecor.ts:1003). Phone and desktop get the same 75 x 107 = **8,025 vertices** (H, hand-computed). The phone looks worse because of what the coarse-pointer branch turns off (A1 H2), not because it gets a different mesh.

### A1. S1: faceted, stepped terrain on the phone

| Rank | Hypothesis | Evidence | Verdict |
|---|---|---|---|
| H1 | Geometric terraces are undersampled. `terrace()` quantises height into **3.5 m bands**, each with a smoothstep riser over the middle 60% (terrain.ts:139-143, active only in the field branch within ~120 m of the road, :166). Where the hill is steep, a riser is a few metres wide, and the grid samples it at **3 m** inside the fine band (x within ±42 m, z from -156 to 46 m) and at **3.4 to 32 m** outside it (growth factor 1.12; spacing reaches 9.3 m near x = 100 m and 32 m at the edge, H). A riser gets 0 to 2 vertices, so it renders as a polygon step. | groundMesh.ts:38-64, 108-115; terrain.ts:125-143 | **Primary cause.** Same mesh on every tier. |
| H2 | The phone exposes it more. The coarse pointer turns off atmosphere (graphicsTier.ts:227), bloom and MSAA (:273-274) and shrinks the shadow frustum to 24 m (:256). Portrait framing shows more of the mid hillside (x from 42 to 120 m, 4-13 m spacing). The frame-time governor can drop Medium to Low on a coarse pointer (scene.ts:472), and Low has no normal map. | graphicsTier.ts:227-274, scene.ts:470-486 | Likely amplifier. Not verified (see F1). |
| H3 | A pixel-ratio cap of 1.25 on a 3x screen (Medium, coarse; H: graphicsTier.ts:181-185) magnifies polygon edges. | PIXEL_RATIO_CAP | Minor. It sharpens jaggies but does not make facets. |
| Rejected | A Low-only or Medium-only mesh, or flatShading on the ground. | groundMesh.ts:155-156 use smooth normals and Lambert with no flatShading | Ruled out. |

### A2. S2: pale or white gap band between the hills and the skybox

| Rank | Hypothesis | Evidence |
|---|---|---|
| H1 | **The additive horizon haze saturates to white.** It is an open cylinder (r 240 m, world y 9 m), colour `#ffb070`, peak alpha 0.35 (scaled up to 1.0x toward the sun), `AdditiveBlending` (H: skyView.ts:291-321). It is drawn over terrain beyond 240 m that is already fogged toward `#eaa978`, and over the peach dome. Adding it gives about (255, 231, 159), a pale cream band at the hill tops, brightest toward the sun. | skyView.ts:291-321, graphicsTier.ts:212 |
| H2 | **The dome shows through below the horizon.** Below the horizon the dome is a flat `#e6a77a` (H: skyView.ts:49, 62), with no clear colour and no `scene.background` behind it (H: scene.ts:114). From the Classic start the terrain descends at 20° (`GRADE`, terrain.ts:7). Example: camera at y ≈ 16 m with the downhill terrain end 400 m away at y ≈ -139 m puts that end about **21° below** the horizon. The near ridge card's bottom edge sits only **15° below** (123 m under the camera at r 450 m; H: backdrop.ts:163). The field branch's far-rim sink also drops the rim about 10 m below the road (terrain.ts:136). Between those two angles nothing is drawn, so the pale dome shows. No ground ring exists (backdrop.ts). | backdrop.ts:162-166, terrain.ts:7, 136 |
| H3 | Transparent bottom rows in `near_*.webp`. | Not verified (F3). The ring in B4 closes this case too. |

H1 and H2 together give a pale band whose brightness follows the sun. Both are fixed in card T511 (section D).

### A3. S3: distinct green and yellow bands at the seam

H1, primary: **haze runs backwards at the seam.** On Medium (fog near 75 m, far 620 m) terrain at 300-400 m is 41-60% fogged toward `#eaa978`. On top of that, `groundColor` lerps it toward `FAR_HAZE #7f8a5e` and lays `FALLOW #c4a45a` on every odd 3.5 m band at 0.65-0.95 strength (H: groundMesh.ts:18-25, 71-104). The result is yellow-olive. Directly behind it, the painted near card (r 450 m) has `fogTint 0.12` (backdrop.ts:114), so it reads as saturated green. The nearer ground looks hazier than the farther ridge, which shows as a hard hue step.

H2: the additive orange haze from A2 H1 pushes the terrain band further toward yellow.

### A4. S4: backdrop looks mirrored left/right

Certain. The far and near cards use `MirroredRepeatWrapping` with `repeat.x = 4` (H: backdrop.ts:142-148). Each ridge therefore appears 4 times around the 360° cylinder, every other copy flipped, so there is a mirror axis every 90° of yaw. In landscape the horizontal field of view usually holds one axis. The plate uses plain `RepeatWrapping` with 2 copies 180° apart: never both on screen, and not mirrored.

### A5. S5: houses float, hero walks on air (Classic start, iPhone)

| Rank | Hypothesis | Evidence |
|---|---|---|
| H1 | **The rendered ground does not conform to gameplay footprints.** The collider base comes from the generator (`world.solids` min.y). Walls are drawn down to `terrainY` at a probe point just outside each face (`visLow`, H: placeDecor.ts:408-415). The visible ground is a linear interpolation of the terraced field at 3-32 m spacing. Under a footprint that surface can sit up to one band (3.5 m) above or below both. The grid has no break lines at footprint edges, and nothing hides the remaining gap: there is no foundation (H: levelView.ts:93-117 draws AABBs as given; nothing found in placeDecor). | groundMesh.ts:107-160, levelView.ts:276-295 |
| H2 | Ground-level lane solids are drawn without matching ground, or not drawn. Body and parapet solids are skipped for graph levels (H: levelView.ts:281-286), so the hero stands on an AABB top above a lower mesh. | Partly verified. Card T515 logs it. |
| Rejected | Terrain missing on Low or Medium. | No tier gate on the ground build (placeDecor.ts:1003). |

Note: the "350 m" and "333 m" in T515 are almost certainly the waypoint distance label. The HUD altitude is a unitless strip (H: hud.ts:179-184, progress.ts:19-25), and the level has no 300 m offset (H: gen.ts:40, GROUND_Y0 = -8 m).

### A6. Fog: spec versus code (ruling)

`docs/graphics-spec.md:47-48` says Low fog runs 60-320 m and Medium 38-260 m. The code says Low 80-650 m and Medium/High 75-620 m (graphicsTier.ts:243, 270).

**The code wins.**

- The spec rows date from 2026-11-09 and 2026-11-10, and the spec itself says at :58 that ADR 0009 supersedes that table. Its pixel-ratio column is stale too.
- The painted backdrop (cards at 450, 700 and 900 m) needs fog far > 450 m. With far at 260 m, all terrain beyond 260 m would turn flat `#eaa978`, which is the pale-band symptom itself.

Fog values stay as coded. Card T511 rewrites spec rows 47-49 to match and adds a line pointing here. This design does **not** retune fog. The seam is bridged with geometry and colour instead (B4), so the backdrop the owner likes keeps its current tints (plate 0, far 0.3, near 0.12).

---

## B. Terrain look

### B1. Heightfield and terraces

- **Terraces leave the geometry; the hill stays.** Set terrace amplitude in `terrainY` to 0 on every tier. Keep the smooth field rise (18 m × (1 − e^(−d/55 m)), capped at 24 m) and the plane grade. Terrain is decor only (the core world is AABBs), so gameplay does not change.
- **Terraces come back as light, not polygons.** Add a second UV channel `uv1 = (0, y / 2.0 m)`, which runs with height, so it follows the contours exactly. Feed a 1-D stripe texture into `lightMap` on the existing `MeshLambertMaterial`:
  - Each 2.0 m height band has a tread at +0.18, a lip highlight at +0.32 (top 8% of the band) and a riser shadow at +0.02 (next 12%).
  - `lightMapIntensity` is 1.0.
  - The texture is 4 x 64 px grayscale, under 1 KB, and goes to **all tiers**, Low included. It is a stock built-in map.
  - On flat pads `v` is constant, so there are no streaks.
- **Pads stamp the footprints into the field (single source of truth).** Add `setTerrainPads(pads)` in terrain.ts, called once per level build from `world.solids`. Every caller then sees the same ground: the ground mesh, trees, walls (`visLow`), blob shadows and the gully.
  - House body footprint: pad y = body min.y − 0.03 m. The rectangle grows by 1.0 m on each side.
  - Ground-level walk solid (top within 4 m of the natural `terrainY`): pad y = solid top − 0.02 m.
  - Blend back to the natural field over 6 m with a smoothstep. Where pads overlap, use the higher pad.
  - Gameplay AABBs do not change. Only the visual ground moves to them.
- **Grid.** `axis()` gets the pad rectangle edges as `mustHave` breaks, so vertices sit exactly on footprint edges. Spacing per tier (`groundDetail`, passed in like the existing `tierMaps`):
  - Low: fine band 3 m, growth 1.10, maximum spacing 16 m, budget **12,000 vertices or fewer**.
  - Medium/High: fine band 2 m, widened to the bounding box of the field's road corridor plus 40 m; growth 1.08; maximum spacing 12 m; budget **40,000 vertices or fewer** (iPhone 13 handles about 80k triangles of ground easily).
  - Smooth normals stay. Facets disappear because the surface is now smooth, not because the grid is denser.

### B2. Ground material and texture recipe

The material stays `MeshLambertMaterial({ vertexColors: true })` on every tier. Vertex colours carry the hue; the texture carries only detail. That stops the green-times-coloured-texture mud.

| Tier | `map` (planar UV x/9 m, z/9 m, rotated 23° so it never lines up with the road or grid) | `normalMap` | `lightMap` (uv1, terraces) | Bytes (new / replaced) |
|---|---|---|---|---|
| Low | `ground_detail_128.jpg`, 128 px, 4 KB or less | none | stripe 4x64 | about +1.5 KB net (replaces terrace.jpg 3.4 KB) |
| Medium | `ground_detail_256.jpg`, 256 px, 18 KB or less | none | stripe | about +1 KB net (replaces terrace_hi.jpg 18.1 KB) |
| High | `ground_detail_512.jpg`, 512 px, 55 KB or less | `ground_detail_n_256.jpg`, 12 KB or less | stripe | about +38 KB net (replaces terrace_hi + terrace_hi_n, 29 KB) |

- **Detail map:** tileable, near-neutral warm grey-green with a mean of about `#d8d4c4` and luminance variance within ±12%. Grass tufts and clods at 2-4 px, no directional stripes. Make it with `tools/cartoonify.py` per tier from a crop of the terraced fields in `himalaya-valley-photo.jpg`: desaturate 80%, then offset half a tile and feather-blend the seam for tileability. The vertex `patch` hash already breaks the repeat at a larger scale.
- **High budget risk:** if the `textureBudget` test fails on High, ship the 256 px detail map on High as well. Do not drop anything else.
- **Palette retune** in `groundColor` (groundMesh.ts:18-25), golden hour:
  - EARTH `#7d9a45`, TERRACE_LIP `#a7924f`, FALLOW `#b8a25a` at **0.35 or less**, on odd bands only, now keyed to the 2.0 m band to match the stripe.
  - **Remove the FAR_HAZE lerp.** Fog does distance.
  - FOREST_LOW, FOREST_MID and CONIFER stay.

### B3. Horizon haze and seam blend

- Change the horizon haze from `AdditiveBlending` to **`NormalBlending`**, colour `FOG_HAZE #eaa978`, peak alpha 0.28.
- **Centre it on the camera** in x and z, the same way as backdrop.ts:166, at r 440 m, just inside the near card at 450 m. Put its peak row at the near card's bottom edge height (camera y − 123 m on the default spec), fading to 0 at +3° above and −2° below.
- It now lays a warm veil over the ring-to-card seam instead of a white additive stripe. The ridge silhouette stays crisp.

### B4. Gap: a ground ring, a river, and the dome below the horizon

This is the T511 decision. **The ring closes the gap. The river is the owner's decoration on top of it, not the fix**, because a river cannot cover 360°.

1. **Dome below the horizon** (one line): set `BELOW_HORIZON` (skyView.ts:49) to `NEAR_BASE_TINT`, the near card's bottom-row average colour mixed 0.12 toward `#eaa978`. Any leftover leak then reads as distant valley, not a pale band.
   - `NEAR_BASE` is measured once per tier from `near_<tier>.webp` by a tools script and written as hex into textureManifest.ts. Low uses `near_low`.
2. **Ground ring:** a flat camera-centred disc, `RingGeometry(0, 460 m, 64, 4)`, world y = lowest ground-mesh vertex − 4 m, so the terrain hides it wherever terrain exists.
   - `MeshBasicMaterial({ vertexColors: true, fog: false })` on every tier.
   - Vertex colours bake a gradient by radius: at 250 m, the valley colour `#5f7a43` fogged with the code ramp, `mix(c, #eaa978, (r − 75)/(620 − 75))`; at 460 m, exactly `NEAR_BASE_TINT`.
   - Wherever the terrain ends, the next thing below the horizon is a gradient that starts near the fogged terrain colour and lands on the card's own colour.
3. **River:** one world-fixed ribbon, 30 m wide, along x from −600 to 600 m at z = terrain zMin − 40 m (just past the downhill terrain end), y = ring y + 0.2 m.
   - Material: `MeshLambertMaterial`, colour `#7fa3a8`, emissive `#eaa978` at 0.25 (sky glint).
   - It is visible in the MAP view, and from play it explains the drop as a valley.
   - No texture (0 KB). Medium/High may later swap in `MeshPhysicalMaterial` with RoomEnvironment; that is not in this plan.

### B5. House foundation skirt

- A plinth under every house body: a box from base y down to base y − 2.0 m, inset 0.04 m from the body footprint.
- Material: `stone_warm` map, already loaded on all tiers (0 KB), tinted `#b9a389`. Built in the kit next to the body, merged into the existing house geometry.
- With pads (B1) the ground meets the base. The plinth only shows where the 6 m blend falls away downhill, at most **0.9 m visible**, which keeps docs/graphics-spec.md:6 (no tall foundation walls).
- Lanes get no skirt. The pad brings the ground to the lane top.

### B6. Trees

- Foliage switches to **smooth shading** (`flatShading: false`). Each crown is 3 merged icospheres (detail 1).
- Two-tone vertex colour: sunlit top `#7da244`, shaded underside `#3d5a2c`.
- Trunks, placement, `forestDensity` (0.2 / 0.7 / High) and instancing stay as they are.
- This matches the rounded, lush clumps in both reference images, removes the last faceted silhouettes, and costs 0 KB. Far hillside forest stays as vertex-colour bands.

### B7. Backdrop mirror

- Far and near cards switch to `RepeatWrapping`, `repeat.x = 3`, with different `offset.x` per layer (far 0.0, near 0.37) so copies never line up.
- The card images are regenerated as horizontally tileable (offset half the width, then feather-blend the seam over 6% of the width) at the same pixel sizes. Bytes within ±10% of today's, so all three tiers stay under cap (current backdrop totals: Low 44,348 B, Medium 137,550 B, High 352,408 B).
- The plate stays as is.

---

## C. HUD look

Direction: **lacquered dark wood with brass trim and a golden-hour glow**, the material of the carved Newari window frames in both references. The layout already matches `ref-loading.webp`; only the material is wrong. CSS and inline SVG only, no raster images, no webfont.

### C1. Palette tokens (replace touch.css:9-14; hard-coded hexes in hud.ts and hud.css move onto tokens)

| Token | Value | Use |
|---|---|---|
| `--hud-wood-0` | `#24160d` | panel base, bottom |
| `--hud-wood-1` | `#3e2615` | panel base, top (vertical gradient wood-1 → wood-0, opacity 0.86) |
| `--hud-bronze` | `#8a5a1c` | trim on **non-interactive** panels (timer, objective, HOP, toast) |
| `--hud-brass-hi` | `#ffd77a` | top highlight of interactive rings |
| `--gold` | `#ffc83a` (kept) | **interactive only**: control rings, locked reticle, waypoint, active states |
| `--ink` | `#fff6e4` (kept) | text, icons at rest |
| `--hud-cream` | `#f3e6c8` | safe or success states |
| `--hud-terracotta` | `#c4472a` | danger: death toast, invalid aim |
| `--hud-shadow` | `rgba(20,10,4,0.55)` | 0 2px 0 text shadow, 0 3px 8px panel shadow |
| `--hud-glow` | `rgba(255,176,112,0.35)` | inner glow on the top edge of every panel (golden-hour light) |

Gold stays reserved for things you can press or aim at (Product Principle 3). Info panels get bronze trim, not gold.

### C2. Panels

- One shared class `.hud-slab`: wood gradient, a 1.5 px inner border in `--hud-bronze`, a 1 px dark outline `#1a0f08`, a top inner highlight `inset 0 1px 0 var(--hud-glow)`, and drop shadow `0 3px 8px var(--hud-shadow)`.
- Corners are **chamfered** with `clip-path` (6 px cut, the stepped Newari frame motif) instead of round radii.
- The timer keeps the reference's slanted ends: clip-path parallelogram, 10° skew.
- **No `backdrop-filter` on any tier.** On iOS Safari it forces a per-frame read-back over the WebGL canvas.

### C3. Type

- `--font-hud: 'Avenir Next Condensed','Avenir Next','Arial Narrow',system-ui,sans-serif`. iOS ships Avenir Next Condensed, so it costs 0 bytes.
- Weight 800 for labels, 700 for body. The timer uses `font-variant-numeric: tabular-nums`, so the digits do not jitter, with letter-spacing 0.02em.
- Every HUD text gets `text-shadow: 0 2px 0 var(--hud-shadow)` for legibility over the sky.
- Sizes stay on the current `clamp()` scales.

### C4. Controls

- **Action button** (`#btn-jump`, contextual JUMP, HOOK, BRAKE or CLIMB):
  - 80 px circle (`clamp(64px, 10vh, 92px)`, at least the 44 px touch target).
  - 3 px brass ring: a conic gradient `--hud-brass-hi` → `--gold` → `--hud-bronze` → `--hud-brass-hi`.
  - Dark glass centre: radial `#3e2615` at 0.9 → `#24160d` at 0.75.
  - A 40 px white silhouette icon per mode, **no text label** (the reference shows icons only; the label moves to `aria-label`).
  - Pressed: scale 0.94 and the centre fills gold at 35%. Dimmed: icon opacity 0.4 and the ring turns bronze.
- **Joystick:**
  - Base: a 2 px bronze outer ring, plus an inner dashed ring of 8 short brass ticks (the lotus-petal rhythm), plus the 4 chevrons kept in `--ink` at 0.8. Fill `rgba(36,22,13,0.35)`.
  - Knob: a brass disc with a radial highlight from `--hud-brass-hi` to `--hud-bronze` and a 1 px dark outline.
  - The base only appears at touch-down (floating stick, unchanged).
- **Pause, HINT, MAP:** 48 px chamfered slabs with a 30 px icon. HINT and MAP drop their text labels for icons with an on/off state (C5).
- **Reticle:** the shape changes per state (C5), not only the colour.

### C5. Every state gets its own icon (added to `lobbyIcons.ts`; 24-px-grid stroke icons, `currentColor`)

| Element | States, one icon each |
|---|---|
| Objective pill | target (gold diamond, kept) |
| Timer | stopwatch (kept); new best: stopwatch with a star, cream |
| HOP chip | `hop`: two anchor posts joined by an arc, then "n/N" |
| Altitude strip | top end `goal` (pagoda finial); bottom end `start` (doorway); marker `hero` (head dot, gold) |
| Action button | `jump` (runner), `hook` (hook and rope), `brake` (gripping hand on rope), `climb` (hand over ledge); dimmed = same icon at 40% |
| Pause | `pause` (two bars, kept); paused: `play` |
| HINT | `hint-on` (lit lamp, a diyo-style oil lamp with flame) and `hint-off` (unlit lamp) |
| MAP | `map` (folded map); while held: `map-zoom` (map with magnifier) |
| Hint text (lead icon per hint kind) | `aim` (reticle), `hook`, `brake`, `drop` (swipe-down arrow), `jump` (runner) |
| Aim reason | one icon per reason code that `setAimReason` emits: `too-far` (ruler with arrow), `blocked` (eye with a slash), `too-steep` (angle), `no-anchor` (empty diamond). The builder enumerates the real codes and adds any missing one. |
| Reticle | `aim-idle` (open circle, ink 0.75), `aim-lock` (diamond in circle, gold glow), `aim-invalid` (circle with a slash, terracotta) |
| Toast | `ok` (cream check in a diamond), `warn` (terracotta triangle), `death` (cracked roof tile, terracotta), `best` (trophy, gold) |
| Win panel | header `win` (flag on a pagoda finial); PLAY AGAIN gets `restart` (circular arrow) |
| Waypoint | diamond plus arrow (kept), distance label in a bronze slab |

The HUD has no data views; loading, empty and error states live in the lobby and leaderboard, outside this plan.

### C6. Edge layout (all values inside `env(safe-area-inset-*)`)

- **Portrait 390x844:**
  - Top row, 12 px down: objective at top-left, timer centred, pause at top-right.
  - Second row, left: HOP chip under the objective.
  - Altitude strip: vertical, right edge, from 22% to 62% of the height.
  - Joystick: bottom-left zone, centre at (22% of the width, 17% above the bottom).
  - Action button: bottom-right, centre at (80%, 15%).
  - HINT and MAP: stacked above the action button, 12 px gap.
- **Landscape 844x390:** same corners. The altitude strip moves to the left edge, between the objective and the joystick. Controls size by `vh` clamps (already in place).
- Hint text: centred at 30% from the bottom, never overlapping the action button.

### C7. Cost per tier

The HUD is the same on all tiers.

- Textures: 0 KB.
- GPU: only `transform` and `opacity` animate; gradients and shadows are static layers.
- **JS growth: at most +1,500 B gz in the initial chunk** for the new icon paths. If that breaks the 260,000 B cap, the icon map moves to a lazy chunk with the HUD's non-critical states (toast, win), and the action, reticle and timer icons stay eager.
- CSS: at most +3 KB gz (emitted as CSS, outside the JS-chunk measure).

---

## D. Build plan (8 cards)

Order: T515 → T514 → T516. T511 → T517. T512 after T514. T518 → T519. T511 and T518 can start in parallel with T515.

Every card ends with: pnpm lint, typecheck, test and build pass; initial chunk (sum of the gzip sizes of every JS file index.html loads) **≤ 260,000 B**; `textureBudget` test green; "not verified on device" until the owner checks.

| # | Id | Maps to | Engine | Scope | done_when (files, command, expected) |
|---|---|---|---|---|---|
| 1 | **T515** (keep, narrowed to diagnosis) | T515 diagnosis part | **Haiku** | Headless run of nagarkot-home at 390x844 on Low, Medium and High. At the two owner spots (hero on the long roof; hero on the grass lane), log hero y, `terrainY`, the interpolated ground-mesh y and the AABB top. Record which solid kinds exist (body, lane, stair) and whether lane solids are drawn. Also run desktop Chrome emulating iPhone (390x844, DPR 3, touch) at the Classic start on Medium and on High, side by side with the owner's shot. | `docs/sessions/2026-12-02.md` has a table with 2 spots x 3 tiers x 4 heights in metres, plus 2 PNGs in `docs/screens/2026-12-02-emul-*.png`. Command: the existing headless harness (Playwright) script named in the log. Expected: mesh y differs from AABB top by more than 0.3 m at at least one spot (confirms A5 H1); if not, stop and report. |
| 2 | **T514** (keep id, rewritten; supersedes its "check by tier" scope) | T514 + T515 fix | **Sonnet** | B1: terrace amplitude 0, terrain pads API, pad breaks in `axis()`, per-tier `groundDetail` grid, `uv1` height channel. | Files: src/adapters/render/terrain.ts, decor/groundMesh.ts, decor/placeDecor.ts, levelView.ts. New test tests/render/terrainPads.test.ts: for every house body in nagarkot-home, the ground-mesh y at each footprint corner is within 0.05 m of the base; for every walk pad, within 0.05 m of the top; vertex count ≤ 12,000 on Low and ≤ 40,000 on Medium/High. `pnpm test` passes. The T515 log is re-run: every value is 0.3 m or less. |
| 3 | **T516** (new) | T515 fix (foundation) | **junior: cursor** (tick-box: one coherent change, verifiable by test) | B5 plinth under every house body. | Files: src/adapters/render/decor/kit.ts (or the house builder it names). Test: tests/render/plinth.test.ts asserts every house body has a plinth with depth 2.0 m, inset 0.04 m and the stone_warm material. `pnpm test` passes. Texture bytes unchanged. |
| 4 | **T511** (keep, widened; **absorbs T513**) | T511 + T513 | **Sonnet** | B3 haze (normal blending, camera-centred, r 440 m); B4 dome below the horizon = `NEAR_BASE_TINT`, ground ring, river ribbon; `NEAR_BASE` measuring script; graphics-spec.md rows 47-49 updated to the code fog plus a pointer here. | Files: src/adapters/render/skyView.ts, backdrop.ts (ring), textureManifest.ts (NEAR_BASE per tier), tools/near_base.py, docs/graphics-spec.md. Test: tests/render/seam.test.ts asserts the haze material is NormalBlending, the ring's outer vertex colour equals `NEAR_BASE_TINT` for each tier, and the dome's below-horizon colour equals it too. Screenshots at the Classic start, 390x844 and 844x390, Low and High, before and after. Pixel samples taken in a vertical line across the seam (10 samples, 4 px apart), listed in `docs/sessions/2026-12-02.md`: no adjacent ΔE above 6, and no sample above sRGB luminance 0.85. |
| 5 | **T517** (new) | T511 note (mirror) | **junior: cursor** | B7: tileable card images and RepeatWrapping x3 with per-layer offsets. | Files: tools/tile_cards.py (new), public/assets/textures/backdrop/far_*.webp and near_*.webp regenerated, backdrop.ts:142-148. Test: tests/render/backdrop.test.ts asserts no layer uses MirroredRepeatWrapping. A seam check in the script: mean ΔE between the first and last 2 px columns is 3 or less. Byte sizes within ±10% of today's. |
| 6 | **T512** (keep, re-scoped) | T512 | **Sonnet** | B2 detail maps per tier, stripe lightMap, palette retune and FAR_HAZE removal; B6 smooth trees. | Files: tools/cartoonify.py run (args recorded in the session file), public/assets/textures/ground_detail_*.jpg, ground_terrace_stripe.png, textureManifest.ts (drops terrace*), decor/groundMesh.ts, decor/kit.ts (tree foliage). `textureBudget` test green on all 3 tiers. One side-by-side PNG (before and after, Low and High, 390x844) next to the himalaya photo crop for owner sign-off. |
| 7 | **T518** (new) | none (owner HUD complaint) | **Sonnet** | C1-C4, C6: tokens, `.hud-slab`, chamfers, type, action button, joystick, edge layout. | Files: src/adapters/ui/touch.css, hud.css, hud.ts (move hard-coded hexes onto tokens). Test: tests/ui/hudTokens.test.ts asserts no hex literal remains in hud.ts and the action button has an `aria-label` per mode. Screenshots at 390x844 and 844x390 next to `ref-loading.webp` in one PNG. |
| 8 | **T519** (new) | none | **junior: cursor** (then Haiku as fixer) | C5: every listed state icon added to lobbyIcons.ts and wired in hud.ts. | Files: src/adapters/ui/lobbyIcons.ts, hud.ts. Test: tests/ui/lobbyIcons.test.ts extended so every state id in the C5 table resolves to a symbol, and `setAimReason` codes map to icons one-to-one (count reported). Initial chunk growth ≤ 1,500 B gz, measured before and after. |

Cards not in this plan:

- **T513:** closed as merged into T511. Same files, same seam, and it already depended on T511.
- **T466:** unaffected (buildings, temple drops and lighting). Its graphics pass must cite this doc for ground, haze and HUD and must not redo them.
- **T510:** unaffected (lobby plates).

No card needs Opus. The design decisions are made here.

---

## E. Phone test (owner, iPhone, after each of T514, T511 and T518 lands)

1. Sonnet runs `vite preview --host 0.0.0.0 --port 4174` from the worktree that holds the change, checks that `curl` on the LAN URL returns 200, writes a PNG QR with `qrencode -o qr.png <url>` and prints the URL. The PNG is deleted before committing.
2. Owner opens the URL in Safari, portrait, and starts Classic → Nagarkot Home. **In Settings, read which tier is active** and note it (Auto may have dropped to Low).
3. At the start camera, without moving:
   - (a) the hillside reads smooth, with terraces as soft stripes and no polygon steps;
   - (b) no pale or white band between the hills and the painted ridge, including when turning toward the sun;
   - (c) no green next to a yellow band at the seam;
   - (d) turn a full 360°: no mirrored copy of a ridge.
4. Walk to the two T515 spots: the feet touch the visible ground or roof; every house stands on ground or on a stone plinth of no more than about knee height.
5. Press and hold MAP: the river and ground ring show, with no void past the terrain.
6. HUD: every control shows an icon (no word-only buttons); the action icon changes between jump, hook, brake and climb; gold appears only on things you can press or aim at.
7. Repeat steps 3-6 in landscape. Then Settings → High and repeat 3-4. Then Settings → Low and repeat 3-4.
8. The owner replies per item, OK or not. Headless and emulated runs are gates only.

---

## F. What I could not determine, and the cheap measurement for each

| # | Unknown | Cheapest measurement |
|---|---|---|
| F1 | **Why desktop looks smooth with the same mesh**: portrait framing plus the coarse-pointer branch (A1 H2), or something specific to Safari on the device | **The one that matters most:** desktop Chrome device emulation (iPhone, 390x844, DPR 3, touch on, so the coarse pointer is active) on the same build and tier, at the Classic start. If the facets appear there, the design above is sufficient. If not, read the tier on the phone (E step 2) before building T514. This is part of card T515. |
| F2 | Which tier the iPhone actually ran (Medium by default, or Low after the governor) | Owner reads Settings after 30 s of play (E step 2). |
| F3 | Whether the bottom rows of `near_*.webp` are transparent | One command: `python3 -I -c` with PIL, printing the mean alpha of the bottom 5% rows of each near card. The ring and dome change cover it either way. |
| F4 | The three.js revision: `Texture.channel` (uv1 for lightMap) exists from r151; older builds read `uv2` | Read the `three` version in package.json. The T514 builder sets `uv1` or `uv2` to match. |
| F5 | Whether lane solids are drawn for graph levels (A5 H2) | Card T515 log, solid-kinds column. |
| F6 | The real `setAimReason` codes | T519 enumerates them (count N) before adding icons. |
