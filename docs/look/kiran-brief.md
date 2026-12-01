# Kiran hero re-model brief (Opus, high), 2026-11-28

Mission pointer: read `PRODUCT.md` first (Purpose, Non-goals). The GLB hero amendment of 2026-11-28 allows a GLB hero; the GLB level/prop pipeline stays a non-goal.

## Goal
Re-model hero_newari in Blender, by script, so it looks as close as possible to the owner's reference
`art/kiran/kiran.png` ("Kiran"): a chunky, toy-like, low-poly Newari boy in a red tunic. Output replaces
`public/models/hero.glb`, which `src/adapters/render/heroModel.ts` already loads, re-skins onto a 14-joint
proxy and drives from the primitive HeroRig.

## The four shortcomings to fix (owner's order)
1. Proportions: head about 1/5 of the height, oversized fists and boots, broad shoulders, short sturdy legs.
2. Missing parts: shoulder guards (gold-tan, faceted), high stand-up collar, brown belt with a square gold buckle,
   split tunic with tan trim and an orange inner flap, baggy grey trousers to the boot, cuffed brown boots with
   two straps, brown wristbands and fist gloves, spiky dark-brown hair.
3. Face: eyes (dark iris and white), brows, red tika on the forehead, small smile. Vertex colours only (no
   textures): use small separate face polygons or vertex-colour islands.
4. Finish: flat low-poly facets (flat shading, `MeshStandardMaterial({ flatShading: true })` in heroModel.ts is
   allowed) and the palette from the image.

## Inputs
- Source model: `/Users/rubenk/projects/sandbox/workspaces/vidanta3d/assets/models/hero_newari.glb`
  (CC BY 3.0 madtrollstudio; 62 bones; armature scaled x100; T-pose bones over an A-pose mesh; hands skinned to the thighs).
- `tools/strip_hero.py`: how the current `public/models/hero.glb` was made (drops Icosphere, all actions).
- TripoSR meshes of the reference (local, free) in `art/kiran/tripo/` with sheets: a shape guide only (unrigged,
  ~200k tris); use them for silhouette and proportions, or ignore them if they are blobs.
- `src/adapters/render/heroModel.ts`: what the loader expects. Keep the source bone names it looks up
  (body, abdomen, torso, chest, neck, head, upperarm*, lowerarm*, wrist*, upperleg*, lowerleg*, foot*).
  New parts must be skinned to the right source bone (pauldrons to the shoulder/upper arm, belt and tunic to
  body/abdomen, boots to the shins/feet, gloves to the wrist, hair and face to the head).

## Deliverables
- `tools/kiran_hero.py`: Blender script, run as
  `blender -b --python tools/kiran_hero.py -- <source.glb> public/models/hero.glb`.
- A new `public/models/hero.glb`: at most 6,000 triangles, at most 100 KB gz, vertex colours, no animations.
- Any small heroModel.ts change the new mesh needs (flat shading, constants such as HAND_GAP), kept minimal.
- Update `public/credits.html` modifications line.

## Caps (premium seat)
40 own tool calls, 6 delegates, 25 turns, hand off at 120k context. No gate runs (no lint, typecheck, test,
build or screenshots): the controller runs them. One Blender preview render of your own output to check
the shape is allowed. Paid image-to-3D is on hold; do not use it. No camera change. `art/` never goes into git.
No new dependencies. No commits.

## Report back
What you changed, the triangle count and gz size, what still differs from the image, and anything unsure.
