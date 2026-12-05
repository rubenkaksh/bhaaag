# Graphics requirements: the Chitlang hillside (decided 2026-11-08, grill session)

References: Chitlang village photo (dense houses stacked on a forested slope, pitched red tile roofs, balconies), the first generated in-game mock (prayer flags, water tanks, dense trees, mountains behind). Photo `IMG_1554.HEIC` still to be converted (blocked by macOS permissions on ~/Downloads).

## The level IS a packed village
- The level is a dense village on one continuous hillside. No tall foundation walls and no 12 m terrace drops: neighbouring houses, lanes and stairs are the ground.
- Filler houses are cheap instanced scenery packed on the slope; the route houses sit among them. Lane clear for the rope. Stay inside the 150k triangle / 24 draw-call budget.

## Scale
- Houses: 2-3 storeys (6-9 m), footprints 6-9 m.
- Hillside about 25-30 degrees; rope lines 8-15 degrees; roof-to-roof height difference 2-5 m.
- Hop lengths 5-20 m mostly, a few up to 50 m. Rope `maxLen` stays at 35 m (decision: keep it), so 35-50 m hops are out unless that is revisited.

## Roofs
- Flat roofs with parapet and tank: easy landing.
- Pitched tile roofs: landable but hard to stay on (slip off). Needs a sloped collider = a CORE change (AABB-only today), so it is a separate milestone. Until then pitched roofs are scenery.

## Terrain
- No core change: stepped box pads per house plot, ramps and stairs for lanes, all boxes. A smooth hill mesh is drawn over them for looks. A real heightfield is not planned.

## Progress readability (HUD)
- "Hop n/7" counter, bright marker on the next anchor, thin altitude strip alongside the existing distance and timer.

## Art direction
- Low-poly stock materials. Get the silhouette right first: prayer flags, water tanks, stairs, balconies, dense trees, mountains behind.
- MISSION (now decided, 2026-11-08 grill round 2): realistic lighting and better graphics (soft shadows, sky and haze, richer materials, ambient detail) toward the painterly look of the first mock. Its own milestone after the layout; needs a re-read of the "stock materials, no post-processing" lock before starting.

## Open
- Convert and add `IMG_1554.HEIC` to `docs/reference/`.
- Which generated sprites go in-world.

## Look decisions, round 2 (2026-11-08)
References in docs/reference/: target-lane-roof.png and target-village-backdrop.png (AI video frames: sunlit tile roofs, dense village, huge cliff backdrop), himalaya-valley-photo.jpg (valley village with snow range behind).
- Look: STYLISED but lit like the target (warm directional sun, soft shadows, haze, tone-mapped sunset). Not photoreal.
- Quality tiers: Low = today's lighting, materials and no post (the default on slower phones); geometry-only changes that add no material, light or pass (such as the re-sculpted hero) apply to every tier; Medium/High add shadows, tone mapping and bloom. The player picks in a settings choice before play; baseline High target device is iPhone 13.
- The locks "stock materials only, no custom shaders, no post-processing" are lifted ONLY for the High/Medium tiers and only via three's own built-in passes (no hand-written shaders). Low stays stock. 'Stock materials' means three.js's built-in material classes, MeshPhysicalMaterial included, with their built-in maps (an env map from RoomEnvironment through PMREM). It excludes ShaderMaterial, RawShaderMaterial and onBeforeCompile. Physical materials and the env map are allowed on Medium/High only; GTAO only on High with a fine pointer until an iPhone 13 measure clears it for phones (amended 2026-11-28, owner).
- Camera stays third-person.
- Backdrop: a Himalayan snow range and layered hills at sunset behind the village.
- Models: CC0 free assets first; replacing primitives with real models is considered and implemented AFTER the MVP.
- Rejected for now: first-person camera.

## Implemented tiers (2026-11-08)
Code: `src/adapters/render/graphicsTier.ts` (pure settings + `renderConfigFor`), applied in `createGameScene` (`scene.ts`); choice in the lobby, which is also the pause menu. Saved in localStorage `zt.graphicsTier`; `?gfx=low|medium|high` overrides for testing. Changing it applies live (materials recompile once).

| Tier | Default for | Lighting | Shadows | Post | Pixel ratio cap |
|---|---|---|---|---|---|
| Low | <=4 cores / <=4 GB, or the frame-time governor (avg >22 ms) | stock materials, ACES exposure 1.1, fog 80-650 m (code values, graphicsTier.ts; T511, see docs/design/terrain-and-hud-look.md) | none | none | 2 (1.5 touch) |
| Medium | other devices, including phones (default raised 2026-11-09) | lower warm sun (~19 deg, same azimuth), hemisphere fill, ACES exposure 1.2, sRGB out, haze fog 75-620 m (code values, graphicsTier.ts; T511, see docs/design/terrain-and-hud-look.md) | PCF 1024, radius 3, 26 m half-frustum following the camera focus, texel-snapped | none | 2 (1.5 touch) |
| High | player choice (target: iPhone 13) | as Medium | PCF 2048, radius 2, 34 m half-frustum | UnrealBloomPass 0.22 / 0.35 / threshold 0.85 via EffectComposer (MSAA 4) + OutputPass | 2 (1.5 touch) |

- three 0.187 removed `PCFSoftShadowMap`; `PCFShadowMap` with `shadow.radius` is the soft path.
- Shadow flags go only on lit opaque meshes (not MeshBasic, not transparent); `decor_ground` receives but does not cast. Sky, mountains and `backdropRoot` are skipped. Static draw-call counts are unchanged; the shadow pass adds roughly one draw per caster at runtime.
- `GameScene.backdropRoot` is the empty group for the Himalaya backdrop; `getTier()` gives the tier to build it for.
- ACES makes the sky dome slightly paler than Low; untuned on a real phone.

## Mobile budgets (2026-11-10, ADR 0009)

The tier table above is superseded for budgets by ADR 0009: pixel ratio 1.0 / 1.25 / 1.5 on coarse
pointers (1.5 / 2 / 2 fine), no composer on phones (bloom is High on a fine pointer, loaded lazily),
atmosphere layers and normal maps off on phones, shadow casters opt-in via `userData.cast`, Low hides
small instanced detail, hero packed into six skinned draws, contact blob on every tier. Caps: Low
55 calls / 60k tris, Medium 70 + 14 shadow / 110k, High 85 + 24 shadow / 170k. Check with
`PORT=4181 node tools/perf.mjs <label>` after `pnpm build`.
