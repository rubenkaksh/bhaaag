# T511 after-review 2 (after FIX items 1-5)

Date: 2026-12-02. Seat: Opus, split seat. Read only: docs/sessions/2026-12-02.md ("T511 fix" and
"## T511 fix evidence"), docs/reviews/T511-diff.patch, docs/reviews/T511-gates.txt,
docs/screens/after-T511-fix/ (contract/, flyover/). I ran no gates and used no git. One offline
pixel script ran over the existing PNGs to measure luminance and build comparison sheets (scratchpad only).

## Verdict: ACCEPT-WITH-CAVEATS for a single phone test

Nothing blocks the phone test. One small code fix (C1 below) should land before merge. It can go
in the same pass as any phone feedback and does not need another review round.

## Contract 3.2

| # | Check | Status | Evidence |
|---|---|---|---|
| 1 | U4 haze attribution on the MAP view | OPEN, settle on the phone | MAP does not open headlessly (same as T515r). |
| 2a-c | seam.test colours, per tier | PASS | `NEAR_BASE_TINT` comes from tools/near_base.py. Skirt top row = tint, bottom row = lerp to FOG_HAZE at 0.6. |
| 3 | Coverage, misses = 0 | PASS | 3 tiers x 4 camera heights (16, 46, 60, 136 = MAP min and max) x 300 rays, from 0.1 to 30 deg below the horizon: 0 misses. |
| 4 | Seam ΔE76 ≤ 6 at x = 25/50/75 % | PASS except one window, accepted | Every 390x844 window passes (max 3.11; the first attempt reached 20.16). 844x390 passes at x = 50 % and 75 % (max 5.91). See "Accepted" for x = 25 %. |
| 4 | Luminance ≤ 0.85 | PASS (I measured it) | Max luminance in the windows is 0.073-0.187 across every tier and both orientations. The 0.187 is foreground content that T517 did not change. At x = 50 % the band mean is 0.049-0.059, against 0.047-0.072 in after-T517, so the band is no longer darker than the scene (first attempt: 0.021-0.031). |
| 5 | S3-lane shot | DEFERRED | Marked "not capturable before T514". Accepted. |
| 6 | Phone test | OPEN | That is this test. |

## Section 5 risks

- **JS budget:** PASS. Initial chunk is 253,809 B gz, +322 B against the +400 B card limit and the 260,000 B cap. backdrop.ts stays lazy.
- **Draw calls:** improved. The ring and skirt are now one mesh (`backdrop_ground`), so Medium goes from 45 to 44 calls and Low gains 1 call of headroom (it was at 52 of 55). budget.test expects layers + 2.
- **Camera:** unchanged. **AABBs:** unchanged. **Low tier stays stock:** yes, `MeshBasicMaterial` with vertex colours and `fog: false`.
- **Colour language (risk 8):** the river is still `MeshLambertMaterial #7fa3a8` with a 0.25 FOG_HAZE emissive and `fog: true`. This is unverified on MAP and goes into the phone checklist.
- **Haze placement:** fixed. The peak now sits at `skirtTopOffset(tier)`, which shares one source (`NEAR_CARD_HEIGHT`, `NEAR_CARD_EYE_ROW`) with the backdrop spec. `setSkyTier` repositions it.

## Like-for-like pairs (after-T517 | after-T511 | after-T511-fix)

- **Portrait:** the first attempt showed a near-black band with a bright curved line. The fix shows a warm brown gradient that matches the haze above and the ground below.
- **Landscape:** same improvement.
- **Two things only the eye can judge:**
  1. A faint lighter arc is still visible where the haze peak meets the skirt top. It is much softer than before, but you can see it at 2x.
  2. The band carries no texture: it is a flat gradient where after-T517 showed the card's photo ground.
- Both are judgement calls for the owner on the phone, not contract failures.

## Gaps: what blocks and what settles on the phone

**Blocks the phone test:** none.

**Fix before merge (Sonnet, one line, no new review):**
- **C1. The ring is visible from below.**
  - The ground material is `DoubleSide`.
  - When the camera is above `ringY` but within `RING_MIN_CLEARANCE`, `onBeforeRender` flattens the wall to `sy = 0.001`.
  - Nothing handles the camera dropping below `ringY` (for example a chase or fall below the lowest terrain). The disc would then cover the sky overhead.
  - Fix: zero the scale (or set `ground.visible = false`) when `camera.position.y < g.ringY`, and add one unit test for it.

**Settle on the phone (owner, one session):**
1. **Hold MAP.** Ground and river cover the view with no void and no pale peach strip. The river reads blue-grey, not gold. This closes check 1 and risk 8.
2. **Watch the flyover toward the sun, then the first zip.** The sun disc sits above the haze and is not cut by the skirt. No before frame exists, so the owner's eye is the check.
3. **Portrait and landscape at the start view.** The seam band reads as distant ground. Two things to look for: the faint arc, and the band reading as a flat smear.
4. **Note the tier the governor picks.** That records which tier the verdict covers.

**Accepted, not blocking:**
- **844x390, x = 25 % fails on ΔE:** Low 9.90, High 13.02.
  - The window crosses foreground trees.
  - The before values at the same position were 14.90 and 13.11, so T511 does not cause this and slightly improves Low.
  - Move this window off foliage in the contract (for example to x = 30 % or a sky-anchored row) rather than chase it.
- **S3-lane:** deferred to T514.

## Not verified

On device. The MAP view, the sun-disc flyover frame and the river colour are all unverified: they were not captured headlessly.
