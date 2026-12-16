# Grass draw-distance review (Opus, read-only, 2026-12-16)

Idea (from another game's presets: 90/60/40 m): a per-tier grass draw distance.

**Finding:** bhaaag has no grass geometry. "Grass" is vertex colour plus a terrace tile on one merged ground mesh
(`decor/groundMesh.ts:107-161`, one draw call on every tier; `gully.ts` is a terracotta fringe, not grass).
A draw-distance setting cannot save load today. Tufts would be a new cost, a look feature for High/Medium.

**If tufts are wanted:** one stock-material `InstancedMesh` (solid low-poly tufts, no alpha cards), refilled on cell crossing
(about 8 m cells, rate-capped), `.count` set like `setForestDensity`, scale-fade over the last ~20% of R, off the lane,
colliders, gully fringe and walkable patches, not in `userData.cast`. Add `grassReach` to `RenderConfig` (`graphicsTier.ts`).
Not chunked meshes (draw-call caps 55/70/85).

**Proposed distances:** Low 0 m (off), Medium 25 m (or off on coarse pointers), High 40 m. The 90/60/40 m values are too big for
this scene (camera arm 4.5 m, fog from 75-80 m). Estimated 10-30k triangles; measure with `tools/perf.mjs`.

**Risks:** tufts poking into the camera or hiding anchors on slopes; edge of radius visible at the 96 deg wide view; colour clash
with ochre terrace bands; matrix rebuild on fast slides; governor dropping to Low. No camera change needed. Not verified on device.
