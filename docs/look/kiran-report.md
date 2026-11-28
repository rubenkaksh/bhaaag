# Kiran hero re-model: report (Opus seat, 2026-11-28)

## Result
- `public/models/hero.glb`: 2,098 triangles, 78.9 KB raw, **22.0 KB gzipped** (budget 6,000 / 100 KB). One skinned mesh
  (POSITION, COLOR_0, JOINTS_0, WEIGHTS_0; no normals, no UVs, no textures), 24 joints, 0 animations, one double-sided material.
- Head share of height: 0.218 (chin 1.49 to hair top 1.904; the reference itself measures ~0.21).
- Script check: 0 thigh-weighted vertices beyond HAND_GAP, 52 wrist-weighted (glove) vertices per hand.

## Files changed
- `tools/kiran_hero.py` (new): `blender -b --python tools/kiran_hero.py -- <hero_newari.glb> public/models/hero.glb`.
  Keeps the source armature and bone names (x100 scale kept), re-places the bones for toy proportions, drops the
  finger bones, the source mesh and the bone-end empties, and builds a new faceted mesh from lofts with per-face
  vertex colours.
- `public/models/hero.glb`: regenerated.
- `src/adapters/render/heroModel.ts`: `flatShading: true`; new bone class `C_HAND` (wrist and finger bones -> the
  hand, rigid on the forearm proxy), so the gloves can be skinned to the wrist. The old thigh-hand rule (HAND_GAP)
  is unchanged, so the previous GLB still loads the same way. Header comment updated.
- `public/credits.html`: modifications line now says re-modelled as "Kiran".
- `art/kiran/kiran-preview.png` (art/, not for git): Workbench preview.

## Brief points
1. Proportions: hips 0.82, knees 0.45, shoulder joints at 1.33 and +-0.25 (shoulder guards to +-0.40), fist centre
   ~0.8, boots 0.37 tall, 0.21 wide.
2. Parts: gold-tan shoulder guards with a tan lip (rigid on Chest), stand-up collar with a tan top band and open
   front, belt with a square gold buckle (the strap shows through), tunic split front and back with tan hem and
   front-edge trim and an orange flap on his left, baggy grey trousers into the boot cuffs, cuffed boots with two
   straps, elbow bands, wristbands, fist gloves with a thumb, hair as a shell plus 16 chunky tufts (forelock in front).
3. Face: vertex-colour decals on a flat-fronted head: hexagonal eyes (white, dark iris, highlight), angled brows,
   red tika, curved smile, a small nose wedge, block ears.
4. Finish: flat facets (8-sided lofts), palette sampled from the image.

## Skinning (for the tears the controller will fix)
- Sleeves on UpperArm, forearm and wristband on LowerArm, gloves on Wrist; the elbow band sits at 0.4 of
  shoulder->hand centroid, where the loader puts the elbow. All arm geometry stays close to the arm line.
- Trousers blend LowerLeg->UpperLeg across the knee (0.40-0.54) and UpperLeg->Body at the seat (0.80-0.93).
- Skirt halves blend from Body at the belt to their own thigh at the hem: 0.85 in front, 0.5 at the back.

## Not verified / what still differs
- **The only preview render was of the first pass.** After it I made the hair a shell plus fatter tufts (the first
  pass read as a crown), widened the skirt and narrowed the seat and upper trousers (grey wedges poked through at
  the hips), made the boots bigger, made the eyes rounder, and fixed the face winding (a skirt panel rendered pale
  pink in Workbench). None of this is re-rendered. The three preview copies did not rotate, so side and back
  were never checked either.
- Shoulder guards are smooth domes, not the angular plates in the image; fists are mittens with no knuckles; no
  chest overlap trim or V-neck under-layer; the face is flat decals, so the brows and nose have no relief.
- Not checked in game (no gates run): the C_HAND change, flat shading, the skirt swinging with raised knees, the
  sleeve sliding under the chest-rigid shoulder guard when the arm is raised.

## Unsure
- Legs are shorter than the driver's (hip 0.82 vs HERO_HIP_H 0.965). The pelvis follows the driver's offsets, so
  feet may sink slightly in deep crouches. The arm reach (~0.55 m) is close to the driver's 0.57.
- Credit: no madtrollstudio mesh geometry is left (the rig is the Quaternius armature). I kept the CC BY credit,
  which is the safe choice; the owner decides.
- The TripoSR guide was not used. Proportions come from measuring the reference image.
- Colours were sampled by eye and will look warmer under the sunset light.
