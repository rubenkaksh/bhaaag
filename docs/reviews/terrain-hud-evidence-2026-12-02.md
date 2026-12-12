# Terrain, HUD and look: evidence for Opus review (2026-12-02)

Evidence only. No design, no edits. Every fact is tagged file:line (paths relative to workspaces/bhagdori). Byte sizes from `rtk ls` (K = KiB as printed). Mission read: PRODUCT.md (Purpose: light on the phone, stock materials, strict colour language gold/cream/terracotta, one-hit death).

## A. TERRAIN, BACKDROP, SKY, TEXTURES, TIERS

### A1. Ground (hillside) mesh
- Builder: `buildGroundMesh()` src/adapters/render/decor/groundMesh.ts:107-160. Takes no tier argument, so the grid is the same on every tier (groundMesh.ts:107).
- X axis: `axis(-TERRAIN_HALF_X, TERRAIN_HALF_X, 3, -42, 42, 1.12, [-HILL_HALF_X, HILL_HALF_X, 0, ...breaks])` groundMesh.ts:108-113. Z axis: `axis(zMin, TERRAIN_Z_MAX, 3, -156, 46, 1.12, [40, terrainValleyZ(), -104, 26, ...])` groundMesh.ts:115. The `axis()` body (groundMesh.ts:38) was NOT read, so the actual vertex count is unknown.
- Long levels only: extra 12 m strip down to the valley, groundMesh.ts:116-121.
- Heights: `terrainY(x, z)` groundMesh.ts:133. Vertex UVs `x/7, z/7` groundMesh.ts:136. Vertex colours via `groundColor` groundMesh.ts:137.
- Normals: `computeVertexNormals()` groundMesh.ts:155 (smooth, not flat).
- Material: `new MeshLambertMaterial({ vertexColors: true })` groundMesh.ts:156. No flatShading here (flatShading is set on house/decor meshes, see A6).
- Tier maps: `tierMaps = { low: { map: 'terrace' }, rich: { map: 'terrace_hi', normal: 'terrace_hi' } }` groundMesh.ts:159. Comment says Low 128 px, Medium/High 256 px, normal on High (groundMesh.ts:158). Pixel sizes not verified.
- Chase endless ground (other mode): `MeshLambertMaterial({ vertexColors: true })` src/adapters/render/chase/endlessGround.ts:101.

### A2. Height field (terrain.ts)
- `GRADE = tan(20 deg)` src/adapters/render/terrain.ts:7. `GROUND_Y0 = -8` terrain.ts:8. `HILL_HALF_X = 34` terrain.ts:9. `TERRAIN_HALF_X = 320` terrain.ts:12. `TERRAIN_Z_MAX = 200` terrain.ts:13. `TERRAIN_Z_MIN = -360` terrain.ts:14. `VALLEY_Z = -150` terrain.ts:16. `VALLEY_DROP = 5` terrain.ts:17. `FAR_RISE_Z = -260` terrain.ts:18.
- Flank rise and far wall: `RISE_MAX = 18` terrain.ts:125, `CAP = 24` terrain.ts:127, `TAP = 14` terrain.ts:128, `TERRACE_H = 3.5` terrain.ts:129, `SINK = 28` (far rim) terrain.ts:130.
- `planeY(z) = GRADE*z + GROUND_Y0` terrain.ts:111-113 (exact collider plane). `terrainY(x,z)` terrain.ts:146-189. Exact plane inside |x| <= HILL_HALF_X (terrain.ts:145).
- Callers of terrainY/planeY: decor/placeDecor.ts:89, 811, 830, 859, 886, 916, 985; blob.ts:14; gully.ts:132-138.

### A3. Backdrop (painted plate and ridge cards)
- Layers and radii: header comment backdrop.ts:5-10 (plate R 900 m, near and far cards). Type `BackdropSpec` backdrop.ts:31-46. `BackdropTier` backdrop.ts:29.
- Layer specs: plate `height: (tile(PLATE_R, PLATE_REPEAT) / PLATE_ASPECT) * PLATE_SQUASH * FAR_PEAK_SCALE` backdrop.ts:87, `fogTint: 0` backdrop.ts:92. Far card height `*0.8` backdrop.ts:98, `fogTint: 0.3` backdrop.ts:103. Near card height `*0.8` backdrop.ts:109, `fogTint: 0.12` backdrop.ts:114.
- Lift: `PLATE_LIFT = -0.17` backdrop.ts:72. Portrait extra height backdrop.ts:73.
- Geometry: `new CylinderGeometry(spec.radius, spec.radius, spec.height, 48, 1, true)` backdrop.ts:138 (open-ended cylinder).
- Material: `MeshBasicMaterial({ ... color '#ffffff', fog: false })` backdrop.ts:149-152. Fog tint lerps the colour towards fog colour when fogTint > 0 (backdrop.ts:173-176).
- Placement: each frame `mesh.matrixWorld.makeTranslation(camera.position.x, camera.position.y + dy, camera.position.z)` backdrop.ts:166. The cylinder is centred on the CAMERA (x, z) and its base is set by eye-row offset `dy` (backdrop.ts:162-163), not by terrain height. No ground ring or skirt is built in backdrop.ts (none found by grep).

### A4. Sky, horizon haze, cloud sea
- Sky colour ramp starts at `HAZE = '#eaa978'` skyView.ts:27; stop `[0, new Color(HAZE)]` skyView.ts:53. Sky dome material `MeshBasicMaterial({ vertexColors: true, side: BackSide, fog: false })` skyView.ts:95.
- Horizon haze: open cylinder r 240, height 42, 2 height segments, bottom row at y -21 (skyView.ts:287-301), mesh `position.y = 9` skyView.ts:319 (named 'horizonHaze').
- Cloud sea (other mode, Cloud Village): `PlaneGeometry(PLANE_SIZE, PLANE_SIZE)` cloudSea.ts:49, `MeshBasicMaterial` cloudSea.ts:50. Puff count per tier 60 / 110 / 160 cloudSea.ts:42.
- FOG_HAZE constant graphicsTier.ts:212 (`'#eaa978'`, same as HAZE; comment says it must equal skyView.HAZE, graphicsTier.ts:210).

### A5. Scene fog and tiers
- Scene fog set: `scene.fog = new Fog(cfg.fog.color, cfg.fog.near, cfg.fog.far)` src/adapters/render/scene.ts:123. Live update scene.ts:245-248.
- Tier resolution (default): `defaultTierFor(h)` graphicsTier.ts:39-42: cores <= 4 -> low; memory <= 4 GB -> low; else medium. Hints: graphicsTier.ts:46-56 (hardwareConcurrency, deviceMemory, coarse pointer). The comment at graphicsTier.ts:34-36 says UA sniffing is not used.
- Saved choice overrides default: graphicsTier.ts:96 (`parseTier(store.getItem(GRAPHICS_TIER_KEY))`), key 'zt.graphicsTier' graphicsTier.ts:9.
- Coarse pointer check: scene.ts:46-47; `const coarse = coarsePointer()` scene.ts:119.
- Frame-time governor (auto tier only): scene.ts:470-486; `govActive = (isTierAuto() || (coarse && cfg.tier === 'medium')) && cfg.tier !== 'low'` scene.ts:472.
- Tier labels: `TIER_INFO` graphicsTier.ts:14-18 (Medium desc "Phone default").

Per-tier render config (`renderConfigFor`, graphicsTier.ts:223-277):
- Low: no shadows (shadow: null), no bloom, ACES exposure 1.1 (graphicsTier.ts:238-244); fog FOG_HAZE near 80, far 650 (graphicsTier.ts:243); normalMaps off (graphicsTier.ts:226); atmosphere off (graphicsTier.ts:227); forestDensity 0.2 (graphicsTier.ts:228).
- Medium: ACES exposure 1.2 (graphicsTier.ts:267); fog near 75, far 620 (graphicsTier.ts:270); shadow map 1024 (graphicsTier.ts:254); shadow halfExtent 24 on coarse / 30 fine (graphicsTier.ts:256); shadow radius 3 (graphicsTier.ts:261); atmosphere on only when fine pointer (graphicsTier.ts:227); forestDensity 0.7 (graphicsTier.ts:228); no bloom (graphicsTier.ts:273).
- High: shadow map 2048; halfExtent 40 coarse / 48 fine; radius 2 (graphicsTier.ts:254-261); normalMaps on (graphicsTier.ts:226); bloom and 4 MSAA samples only on fine pointer (graphicsTier.ts:273-274).
- Pixel ratio caps: `PIXEL_RATIO_CAP[tier][coarse ? 0 : 1]` graphicsTier.ts:180 (values not read), applied graphicsTier.ts:224.

Conflict to note (not resolved): docs/graphics-spec.md:47 says Low fog is 60-320 m and :48 says Medium fog is 38-260 m. Code says Low 80-650 (graphicsTier.ts:243) and Medium 75-620 (graphicsTier.ts:270).

### A6. House and decor materials
- Level solids: `mergedMesh(...)` levelView.ts:93-113, `MeshLambertMaterial({ flatShading: true, normalMap: tileNormal(...) })` levelView.ts:107-111. Roof material levelView.ts:187-191, flatShading true, roof_tile normal map levelView.ts:191.
- Decor kit materials flatShading true kit.ts:566, 571, 578. Hero flatShading true heroModel.ts:351. Gully flatShading true gully.ts:166-169. Strategy view flatShading true strategyView.ts:49.
- House base y: placeDecor.ts:811 and 830 use `base = terrainY(cx, cz)`. Ground choice `groundY = scenery ? terrainY : flat ? () => flat : (_x, z) => planeY(z)` placeDecor.ts:985. No foundation or skirt mesh found by grep in placeDecor.ts. The graphics-spec forbids tall foundation walls (docs/graphics-spec.md:6).

### A7. Textures (public/assets/textures, byte sizes from `rtk ls`)
Files and sizes: backdrop/ (subfolder, sizes NOT listed), brick_a.jpg 18.6K, brick_a_n.jpg 12.6K, facade.jpg 13.2K, facade_n.jpg 12.8K, roof_clay.jpg 14.3K, roof_clay_128.jpg 969B, roof_home.jpg 5.2K, roof_home_n.jpg 5.3K, roof_tile.jpg 9.2K, roof_tile_n.jpg 6.9K, stone_warm.jpg 18.5K, stone_warm_n.jpg 13.3K, straw.jpg 4.1K, straw_n.jpg 4.4K, terrace.jpg 3.4K, terrace_hi.jpg 18.1K, terrace_hi_n.jpg 10.9K, terracotta_a.jpg 10.8K, terracotta_a_n.jpg 7.3K, tin.jpg 2.6K, tin_n.jpg 2.8K, wall_brick.jpg 16.0K, wall_brick_n.jpg 13.8K, wall_plaster.jpg 4.1K, wall_plaster_n.jpg 2.2K.
Model: public/models/hero.glb 77.1K.

Manifest and caps: TIER_BUDGET_KB low 150, medium 300, high 600 (textureManifest.ts:16). Entries: textureManifest.ts:22-56. `brick_a*` has `tiers: []` (textureManifest.ts:33-34). Tier lists:
- ALL (low, medium, high): wall_brick(+_n), wall_plaster(+_n), roof_tile(+_n), stone_warm(+_n), terracotta_a(+_n) (textureManifest.ts:23-32); roof_clay_128 low only (textureManifest.ts:39); terrace low only (textureManifest.ts:45).
- RICH (medium, high): tin, straw, roof_home, roof_clay, facade, terrace_hi (textureManifest.ts:35-38, 40, 46).
- HIGH only: roof_home_n, facade_n, tin_n, straw_n, terrace_hi_n (textureManifest.ts:41-44, 47).
- Painted backdrop webp: low plate+near (textureManifest.ts:49-50), medium plate+far+near (51-53), high plate+far+near (54-56). Sizes not listed.
Rough sums of the listed K values, approximate only, backdrop webp excluded: Low about 107K; Medium adds about 60K (tin, straw, roof_home, roof_clay, facade, terrace_hi, and the medium webp are excluded from the sum); High adds about 35K of normal maps. Exact check is the textureBudget test (textureManifest.ts:6-7), not run here.

### A8. Other facts
- Phone-specific: coarse pointer disables atmosphere (graphicsTier.ts:227), bloom and MSAA (graphicsTier.ts:273-274), shrinks shadow frustum (graphicsTier.ts:256).
- Safari general note (not verified in repo): Safari does not expose navigator.deviceMemory, so memoryGb would be 0 and the memory rule would not fire (graphicsTier.ts:41 skips when 0). Cores on iPhone 13 class devices are above 4, so default = Medium (graphicsTier.ts:40-42).

## B. HUD

Source: src/adapters/ui/hud.ts (constructor 69-161, element build), src/adapters/ui/hud.css, src/adapters/ui/touch.css, src/adapters/ui/chaseHud.css (6.1K, not read in detail).

Palette tokens (touch.css:9-14): `--pad clamp(10px,2.8vh,28px)`, `--panel rgba(28,20,16,0.74)`, `--ink #fff6e4`, `--gold #ffc83a`, `--ring rgba(255,246,228,0.85)`, `--font 'Avenir Next','Segoe UI',Roboto,system-ui,sans-serif`. hud.css:4-8 root vars `--hud-top`, `--hud-side`, `--controls-h`, `--lens-shift`. Hard-coded colours also used: `#2a1a0e` outline (hud.ts:82, 139), `#c4472a` toast border (hud.css:355), `#fff6e4` reason text (hud.css:252).

| Element (id) | Build | Icon? | CSS (file:line) |
|---|---|---|---|
| Objective pill `#hud-objective` "Reach the Target" | hud.ts:80-82: gold diamond SVG (fill #ffc83a, stroke #2a1a0e) + span | Yes (diamond) | hud.css:25-45; bg `linear-gradient(90deg, var(--panel) 0 70%, transparent)` :35; font-size clamp(13px,2.3vh,25px) :33; span gold :44 |
| Timer `#hud-timer` | hud.ts:88-91: stopwatch SVG stroke currentColor + span | Yes | hud.css:46-66; bg var(--panel) :60; font clamp(18px,3.3vh,36px) :59; min-width 5.6em :57 |
| HOP chip `#hud-hop` "HOP n/N" | hud.ts:83-84, setHop hud.ts:171-176 | No (text only) | hud.css:70-80; bg panel :77; gold text :78; radius 0.4em :76 |
| Altitude strip `#hud-alt` (the "progress bar") | hud.ts:85-87, setAltitude hud.ts:179-184 | No | hud.css:83-113; track 6px, radius 3px, rgba(30,18,14,0.55) :89-91; fill rgba(255,200,58,0.35) :101; dot 12px gold, 2px #2a1a0e border :107-112 |
| Pause `#hud-pause` | hud.ts:92-99: two-bar SVG | Yes | hud.css:115-140; size clamp(44px,6vh,64px) :122-123; radius 18% :126; bg panel :127; active gold 35% :139 |
| HINT `#hud-hintbtn` | hud.ts:100-109: bulb SVG + "HINT" | Yes + text | hud.css:141-168; radius 18px :151; bg panel :152; font 700 clamp(11px,1.7vh,15px) :157; on = gold 45% :167 |
| MAP `#hud-mapbtn` | hud.ts:110-136: map SVG + "MAP", hold to zoom | Yes + text | hud.css:169-201; radius 18px :180; bg panel :181; font :186; dim :198 |
| Hint text `#hud-hint` default "Aim at a glowing anchor and hook" | hud.ts:142-143 | No | hud.css:202-216; radius 14px :209; bg panel :210; font clamp(13px,1.9vh,20px) :207 |
| Reticle `#hud-reticle` | hud.ts:144; setReticle hud.ts:220-225 | No | hud.css:217-245; neutral rgba(255,246,228,0.75) :226; lock gold #ffc83a :238 with glow :239 |
| Aim reason `#hud-reason` | hud.ts:145, setAimReason hud.ts:228-233 | No | hud.css:246-259; colour #fff6e4 :252; font 700 14px/1.2 :251 |
| Waypoint `#hud-waypoint` (stem, arrow, diamond, label) | hud.ts:137-141 | Yes (diamond, arrow SVG stroke #ffc83a) | hud.css:260-343; label bg panel :307; gold text :309; 1px gold border :310; font clamp(13px,2.5vh,24px) :308 |
| Toast `#hud-toast` | hud.ts:146, toast hud.ts:274-281 | No | hud.css:344-360; bg panel :354; 2px #c4472a border :355; radius 10px :353; font 700 20px :351 |
| Win panel `#hud-win` | hud.ts:147-158: h1 "You made it!", "PLAY AGAIN" button | No icon | hud.css:361+; bg rgba(28,20,16,0.6) :370; button bg gold :390; font 700 18px :387 |
| Action button `#btn-jump` (JUMP / HOOK / BRAKE / CLIMB) | hud.ts:159; setActionLabel hud.ts:295-303; setActionDim hud.ts:306-310 | Yes: ic-jump, ic-hook, ic-brake, ic-climb (per data-mode) | touch.css:121-166: circle radius 50% :125; border 2px var(--ring) :124; bg rgba(28,20,16,0.55) :133; pressed gold 35% :166; dim class :162; label .lbl :142 |
| Joystick `#stick-base`, `#stick-knob` | touch.css:62-112 | Chevron SVGs on base (touch.css:91-112) | base border 2px var(--ring) :74; bg rgba(28,20,16,0.28) :75; knob rgba(255,246,228,0.75) :80; touch zones transparent :37-54 |
| Distance chip | NOT FOUND in hud.ts or hud.css | n/a | n/a |

Icon sprite: src/adapters/ui/lobbyIcons.ts. Symbol ids: classic (:21), chase (:26), level (:67), auto (:68), portrait (:72), landscape (:76), move (:81), jump (:85), hook (:86), brake (:90), climb (:94), menu (:95). `icon()` helper :107-110; tier icon 1-3 bars :112-113. Tests: tests/ui/lobbyIcons.test.ts (per codegraph).

Text-only (no icon) HUD elements: HOP chip, altitude strip (no label), hint text, aim reason, toast, win panel and PLAY AGAIN button, reticle (shape only).

Chase HUD: src/adapters/ui/chaseHud.ts:14 (class ChaseHud), chaseHud.css 6.1K. Not read in detail (see OPEN QUESTIONS).

## C. LOOK RULES AND OPEN QUEUE CARDS

Constraints:
- Stock materials only: docs/graphics-spec.md:25 ("Low-poly stock materials"); :36 ("stock" = three built-in classes incl. MeshPhysicalMaterial, built-in maps; excludes ShaderMaterial, RawShaderMaterial, onBeforeCompile; physical and env map Medium/High only; GTAO only High with a fine pointer).
- Low stays stock with no post; Medium/High add shadows and three built-in passes: docs/graphics-spec.md:34-36; tier table :45-48; shadows only on lit opaque meshes, decor_ground receives but does not cast, sky, mountains and backdropRoot skipped: :52.
- Project CLAUDE.md "Locked decisions" Renderer line (stock only, post and shadows Medium/High only; amended 2026-11-28).
- lean-scope: docs/lean-scope.md:17 (textures per tier 150/300/600 KB; no hand-written shaders; no GLB); :23 (Medium/High clutter and atmosphere).
- Terrain shape: docs/graphics-spec.md:6 (no tall foundation walls, no 12 m terrace drops; neighbouring houses, lanes and stairs are the ground).
- Initial chunk: PRODUCT.md Amendment 2026-11-30 caps initial chunk at 260,000 B gz (frozen). The older 215 KB figure in docs/lean-scope.md:46 is superseded.
- Texture caps: textureManifest.ts:16 (150 / 300 / 600 KB).
- Camera: no camera-angle change without asking (project CLAUDE.md, Camera and dragon).

Queue cards, /Users/rubenk/projects/sandbox/config/queue/bhagdori.yaml:
- T466 (APPROVED, line 665): Newari buildings, houses, temples and temple drops, plus graphics pass toward the owner's two reference images (art/plates-2026-12-01/ref-loading.webp, ref-lobby.webp); needs an Opus design doc at docs/design/newari-buildings-and-look.md; 260,000 B cap.
- T510 (APPROVED, line 676): Blender lobby diorama experiment (Opus-high owns); rooftop terrace plates 1672x941 and 576x1024; Flux icon spike; tier caps.
- T511 (DRAFT, line 690): white gap between the skybox and the world; close with a river or ground ring; cause to go in docs/sessions/2026-12-02.md.
- T512 (DRAFT, line 700): better grass and ground texture, regenerate via tools/cartoonify.py per tier, no visible tiling repeat.
- T513 (DRAFT, line 710): smooth the green and yellow colour seam between hills and skybox; blend through haze; list pixel samples.
- T514 (DRAFT, line 720): terrain faceted and blocky on phone, smooth on desktop (iPhone Safari, portrait); check segment count, flatShading, normals, texture size and tier chosen on phone.
- T515 (DRAFT, line 730): hero walks on air and houses float above ground on iPhone; determine (a) mesh vs height mismatch, (b) AABB vs mesh, (c) terrain missing on Low/Medium; headless log to docs/sessions/2026-12-02.md.

## D. OWNER REFERENCE IMAGES (names and sizes only)

docs/reference/ (listed by rtk ls and rtk find):
- dragon-front-face.jpg 231.8K
- himalaya-valley-photo.jpg 1.1M
- pilot-before-flat-roof.png 128.1K
- pilot-block-textured.png 380.5K
- sloped-roof-run-2026-11-08.mov 15.3M
- target-lane-roof.png 2.3M
- target-village-backdrop.png 2.6M
- ui-reference.webp 353.1K
- dragon-face/ (frame-0.png, frame-1.png; masters/: cloud-puff-a..e.png, cloud-seg-a.png, cloud-seg-b.png, head-a.png, head-b.png)

art/plates-2026-12-01/ (git-ignored per T466/T510 text):
- ref-loading.webp 353.1K
- ref-lobby.webp 360.5K
- load_a.png 1.0M, load_b.png 1.1M, load_c5.png 813.1K, load_clean.png 2.4M, load_port.png 757.8K
- loadp_a.png 998.8K, loadp_b.png 1005.9K, loadp_c5.png 782.1K
- lobby_a.png 926.5K, lobby_b.png 915.9K, lobby_c5.png 825.2K, lobby_clean.png 2.1M, lobby_port.png 648.7K, lobbyp_a.png 880.0K, lobbyp_b.png 900.5K
- log.txt 18.4K, manifest.txt 700B, clean.py 365B, run.sh 1.4K, run_b.sh 1.4K, run_c.sh 1.4K
- chain.done, chain_b.done, chain_c.done (0B each)

## OPEN QUESTIONS FOR OPUS:
1. Vertex count per tier for the ground mesh: the `axis()` body (src/adapters/render/decor/groundMesh.ts:38) was not read, so the real segment count is unknown. buildGroundMesh takes no tier argument (groundMesh.ts:107), so it may be identical on phone and desktop. Confirm before deciding T514.
2. Cause of the white band (T511) and the green/yellow seam (T513): not determined. Candidates in the evidence: the backdrop cylinder is centred on the camera with an eye-row offset (backdrop.ts:162-166), the ground has no skirt or ring to the backdrop base, and the plate fog tint is 0 (backdrop.ts:92). Not checked numerically.
3. Phone terrain faceting (T514): the terrain material and mesh do not change by tier except the terrace texture (groundMesh.ts:156-159). Whether tier, texture filtering or the 12 m strip is the cause is not determined.
4. House base vs terrain (T515): placeDecor.ts:811/830 use terrainY for the base, but the level solids' bottom AABB values were not compared numerically. No foundation mesh was found.
5. Fog numbers conflict: docs/graphics-spec.md:47-48 (Low 60-320 m, Medium 38-260 m) vs graphicsTier.ts:243 and :270 (Low 80-650, Medium 75-620). Which is current is not determined.
6. Not read: chaseHud.ts and chaseHud.css in detail; index.html icons for the action button (hud.ts:298 says they live in index.html); PIXEL_RATIO_CAP values (graphicsTier.ts:180); backdrop webp sizes (public/assets/textures/backdrop/, not listed); lobby assets under public/assets/lobby.
