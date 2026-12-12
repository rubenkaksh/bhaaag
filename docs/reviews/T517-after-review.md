# After-review: T517 backdrop mirror (2026-12-02)

Seat: Opus, high, split seat. Read-only: no gates, no git, no source edits. Evidence: `docs/reviews/T517-diff.patch`, `docs/reviews/T517-gates.txt`, `docs/sessions/2026-12-02.md` ("T517 build", lines 160-200), `tools/tile_cards.seams.json`, the 6 before PNGs (`docs/screens/baseline-2026-12-02/`) and 6 after PNGs (`docs/screens/after-T517/`), the regenerated webp cards. Haiku collected crops and content-row seam numbers into the scratchpad (`.../scratchpad/t517/summary.md`, not in the repo).

Mission check: the card serves the Product Purpose (a readable hillside backdrop, light on the phone). No gameplay, camera, colour-language or Non-goal conflict.

## Verdict: FIX

Check 4 (yaw frames) and check 5 (phone) have no evidence, so under the contract they count as FAIL. The code change itself is sound and small, and every hard limit holds. No REJECT reason was found.

**Not verified on device.** The session file holds no owner phone reply for T517.

## 1. Contract 3.1

| # | Check | Result | Evidence |
|---|---|---|---|
| 1 | `MirroredRepeatWrapping` layers = 0 | **PASS** | `tests/render/backdrop.test.ts` asserts `[]` mirrored layers and `RepeatWrapping` on every layer for low, medium and high. Red on the old code ("expected [ 'backdrop_far', 'backdrop_near' ] to deeply equal []", session :182), green now: 141 files and 1094 tests passed (`T517-gates.txt`:13-14). The diff removes the import and the `mirrored` field (`backdrop.ts`:19, :143). |
| 2 | Seam mean ΔE ≤ 3, all 5 files | **PASS as written** | `tile_cards.seams.json`: far_medium 2.302, far_high 2.14, near_low 2.147, near_medium 2.087, near_high 1.828. Caveat below (finding 3). |
| 3 | Bytes ±10%; fade row ±1 | **PASS** | +0.3%, −0.6%, −0.7%, −0.6%, −0.4% (json; on-disk sizes agree: 41.0K, 95.3K, 22.7K, 50.2K, 121.2K). Last opaque row 471/737/220/344/764, the same before and after, and the near rows match U6 (220/344/764, session :138-140). |
| 4 | Yaw 0/90/180/270 pairs, medium 844x390: no flipped ridge | **NOT EVIDENCED = FAIL** | No `T517-*-S0-yaw*` files. The builder states it (session :194, :197). The start camera cannot settle this (section 3). |
| 5 | Phone: owner turns 360°, no mirrored ridge | **NOT EVIDENCED = FAIL** | No owner reply. This waits on the owner and is not a builder defect. |

Card-wide rules: lint, typecheck, test and build pass (`T517-gates.txt`). `textureBudget` passed inside `pnpm test` (session :187), but no per-tier KB figures were printed. Net texture bytes per tier: Low −164 B, Medium −162 B, High −1,060 B. Initial chunk: 253,491 → 253,487 B (session :191), so the change is −4 B against T517's 50 B budget, and the total is ≤ 260,000 B.

## 2. Risk scan (section 5)

| Risk | Hit? | Where |
|---|---|---|
| 1 Initial chunk / per-card budget | No | −4 B (session :191). No new three.js class is imported: `MirroredRepeatWrapping` is removed and `RepeatWrapping` was already imported. Side note: T515r measured 6,509 B of headroom, not 2,229 B (session :132). Settle that number before T511 spends from it. |
| 2 Texture caps | No | Every tier shrinks or stays flat (above). |
| 3 Camera | No | The diff touches only the backdrop texture wrap, repeat, offset and card height (`backdrop.ts`:55-58, :109-112, :143). It changes no camera position, FOV, lookAt or follow offset. |
| 4 AABBs | No | Nothing under `src/core`, `src/content` or the level JSON changes. |
| 5 Low stays stock | No | `MeshBasicMaterial` is unchanged. Only the wrap mode differs. |
| 6 Frame time | No | Same geometry: CylinderGeometry with 48 segments, unchanged. |
| 7 lightMap | n/a | |
| 8 Colour language | No | The lossy re-encode keeps the ICC profile. The feather band is slightly darker (content-row luminance ratio 0.93-0.97 against the card body), not gold and not pale. |
| 9 Pad pits | n/a | |

## 3. Before/after pairs and what the images show

All 6 pairs (390x844 and 844x390 × low, medium, high) were accepted as like for like. Both sets use the same harness (`baseline-shots.mjs`, SwiftShader), the same URL and flags (`?mode=classic&level=nagarkot-home&gfx=<tier>&debug`, PLAY, 9 s) and the same pixel sizes. The debug overlay reads the same in both, for example `pos 0.0 -2.0 0.0`, `tris 160770` at 844x390 medium and `tris 97548` at 390x844 low. In the top-left 160x60 px the mean absolute difference is 0.00-1.12. One caveat: the session file records vite preview for the after set but does not record the build mode of the before set.

What I see at the start camera:
- **No ridge silhouette is flipped beside itself, before or after.** That proves nothing, though. The old mirror axis sat dead ahead (repeat 4, offset 0: texture u = 2.0 faces −Z), behind the hero and the start roofs. The builder's own note says the mirror shows when turning. So the yaw frames (check 4) are the only image evidence that can pass this card.
- The near ridge has moved (u offset 0.37) and is visibly **stretched sideways by 4/3** (`CARD_HEIGHT_REPEAT` 4 with repeat 3, `backdrop.ts`:55-58). Trees on the card look smeared wider, most clearly at 390x844 low. The contract did not ask about this; it is a look change for the owner to judge.
- **The "reflection" band under the forest ridge is unchanged in every after shot**, on Low too, where the plate shows through the near card's alpha fade. That band is part of what the owner reads as a "mirrored valley" (before-review 1.1 item 5). T511's skirt fixes it, not T517. Expect the owner to still see some of the "mirror" until T511 lands.
- The pixel changes sit only in the horizon band (band MAD 4.2-7.8). Nothing else in the frame moved.

## 4. Findings beyond the checklist

1. **Seam placement (computed, assuming the start camera faces −Z and a vertical FOV of 60°, `scene.ts:178`).** With repeat 3 the far seams fall at ±60° and 180° from the run direction. At 844x390 (horizontal FOV ≈ 103°) the far feather band (±7.2° around each seam) starts just outside the frame edge. The near seam (offset 0.37) falls **about 15.5° right of centre**, so its feather band covers about 8°-23° right, x ≈ 470-565 px at 844x390. In portrait, if the FOV stays 60°, it covers the right quarter. At the start camera the roofs mostly cover it, and I see no doubling there. This is a trade-off, not a defect: with 3 repeats, any near offset that does not line up with the far seams puts one near seam inside a landscape frame. The yaw frames should be checked for it.
2. **The feather bands ghost.** The wrap previews (`wrap-far_high-after.png`, `wrap-near_medium-after.png`) show a semi-transparent hill flank and a half-faded tree poking above the ridge at the seam. There is no hard edge, but it is visible at 1:1. This is the builder's "double ridge" caveat, confirmed in the card files. Whether it reads in game is for the yaw frames and the phone.
3. **The seam metric is diluted by transparent rows.** The contract metric (mean over all rows) counts every fully transparent sky and fade row as ΔE 0. That is why the original near cards already scored 2.8-2.9 ("passing") while mirrored. On content rows only (mean alpha ≥ 0.5) the after values are: single-column mean 4.3-6.1, p95 9.8-16.0, max 18.7-25.7. Before: mean 7.7-14.0, p95 15.7-28.1. So the seam really did improve (roughly halved), but "≤ 3" overstates how clean it is. For later cards, define seam checks on content rows.
4. **`tools/tile_cards.py` breaks after commit.** `head_bytes()` reads `git show HEAD:` (diff, tile_cards.py `head_bytes`). Once T517 is committed, HEAD holds the tiled cards. A rerun would then tile already tiled output (the edge blend becomes w²·I + (1−w²)·S, plus a second lossy encode), and `--check` would compare each file with itself (ratio 1, same fade row), so it passes vacuously. The docstring claim "a rerun never tiles an already tiled card" holds only before commit.

## 5. FIX list

1. **Check 4 (NOT EVIDENCED).** Capture `T517-{before,after}-S0-yaw{0,90,180,270}-medium-844x390.png` and the contract's `S0-yaw0` low and high at 390x844. Use the same harness, flags and build mode for both. The before shots come from the pre-T517 build (main checkout or the pre-commit stash), not a copy of the baseline. Drag sideways W/4, W/2 and 3W/4 at a fixed speed (section 4). Save to `docs/screens/review-2026-12-02/` and record the drag method and build mode in the session file. The reviewer then judges the 4 pairs, looking also at the near seam (finding 1) and feather ghosting (finding 2). Seat: **Haiku**. If look-drag does not drive the camera headless (T515r saw synthetic pointer input fail, session :53-54), escalate to **Sonnet** to add a debug-only yaw hook, and report its byte cost against the 50 B budget (or lazy-load it).
2. **Checks 2-3 reproducibility (finding 4).** In `tools/tile_cards.py`, read the sources from a pinned pre-T517 commit, not `HEAD`. The session snapshot shows `eff4d2c` as main's tip; the controller confirms the hash. The `--check` size and fade comparisons must use that pinned source, so they stay meaningful after merge. Update the docstring to match. Seat: **cursor** (one file, verify with `--check` exit 0 and unchanged json).
3. **Check 5 (NOT EVIDENCED, owner-owned).** After items 1-2: serve the build with `vite preview --host 0.0.0.0 --port 4174`, check it returns 200, write a PNG QR, and ask the owner to turn 360° at the start on the iPhone, on Medium/High (their phone runs those tiers, before-review 1.1 item 4). Name the 4/3 ridge stretch and the reflection band (T511 scope) up front, so neither is read as a T517 failure. Seat: **Sonnet** (controller) runs the serve; the owner judges.

Re-review needs only the new yaw pairs, the patched `tile_cards.py` diff and the owner's reply. The code change in `backdrop.ts` needs no rework.
