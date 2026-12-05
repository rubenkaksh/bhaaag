"""Measure the near ridge card's base colour per tier (card T511, design B4).

Run from the repo root (Pillow and numpy only; venv outside the repo):
  ~/.cache/bhaaag-venv/bin/python -I tools/near_base.py            print the NEAR_BASE rows and the TS block
  ~/.cache/bhaaag-venv/bin/python -I tools/near_base.py --check    compare the block with textureManifest.ts (exit 1 on a mismatch)

NEAR_BASE is the mean colour of the LAST OPAQUE ROW of near_<tier>.webp: the lowest row whose mean alpha is >= 0.98.
The bottom of every near card fades to transparent, so rows below that one are never sampled (before-review 1.1 item 5).
Per pixel the mean is alpha-weighted. The script prints the row index and the row's mean alpha.

NEAR_BASE_TINT is what the card actually draws there: backdrop.ts multiplies the map by lerp(white, fog colour,
fogTint 0.12) (a MeshBasicMaterial colour), so the tint is NEAR_BASE x lerp(1, fog, 0.12) per channel, in linear light
(three's working space), written back as sRGB hex. The sky dome below the horizon, the ground ring's outer edge and the
skirt all use this colour, so each meets the card without a step.
"""

import re
import sys
from pathlib import Path

import numpy as np
from PIL import Image

DIR = Path("public/assets/textures/backdrop")
MANIFEST = Path("src/adapters/render/textureManifest.ts")
TIERS = ["low", "medium", "high"]
OPAQUE = 0.98
FOG_TINT = 0.12  # BACKDROP_SPECS.near.fogTint in backdrop.ts
FOG_HEX = "#eaa978"  # graphicsTier FOG_HAZE, the scene fog colour on every tier


def srgb_to_lin(c: np.ndarray) -> np.ndarray:
    return np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)


def lin_to_srgb(c: np.ndarray) -> np.ndarray:
    c = np.clip(c, 0.0, 1.0)
    return np.where(c <= 0.0031308, c * 12.92, 1.055 * c ** (1 / 2.4) - 0.055)


def hex_to_rgb(h: str) -> np.ndarray:
    return np.array([int(h[i : i + 2], 16) for i in (1, 3, 5)], dtype=float) / 255.0


def to_hex(rgb: np.ndarray) -> str:
    v = np.round(np.clip(rgb, 0, 1) * 255).astype(int)
    return "#%02x%02x%02x" % tuple(v)


def measure(tier: str) -> dict:
    img = np.asarray(Image.open(DIR / f"near_{tier}.webp").convert("RGBA"), dtype=float)
    rows = img.shape[0]
    row_alpha = img[..., 3].mean(axis=1) / 255.0
    opaque = np.nonzero(row_alpha >= OPAQUE)[0]
    row = int(opaque.max())
    px = img[row]
    w = px[:, 3:4] / 255.0
    rgb = (px[:, :3] * w).sum(axis=0) / max(w.sum(), 1e-9) / 255.0
    base = to_hex(rgb)
    tint_lin = srgb_to_lin(rgb) * ((1 - FOG_TINT) + FOG_TINT * srgb_to_lin(hex_to_rgb(FOG_HEX)))
    return {
        "tier": tier,
        "row": row,
        "rows": rows,
        "alpha": float(row_alpha[row]),
        "base": base,
        "tint": to_hex(lin_to_srgb(tint_lin)),
    }


def ts_block(results: list) -> str:
    lines = [
        "export const NEAR_BASE: Record<GraphicsTier, { hex: string; row: number; rows: number }> = {",
    ]
    for r in results:
        lines.append(f"  {r['tier']}: {{ hex: '{r['base']}', row: {r['row']}, rows: {r['rows']} }},")
    lines.append("};")
    lines.append("")
    lines.append("export const NEAR_BASE_TINT: Record<GraphicsTier, string> = {")
    for r in results:
        lines.append(f"  {r['tier']}: '{r['tint']}',")
    lines.append("};")
    return "\n".join(lines)


def main() -> int:
    results = [measure(t) for t in TIERS]
    for r in results:
        print(
            f"near_{r['tier']}: last opaque row {r['row']} of {r['rows']} (row mean alpha {r['alpha']:.4f}); "
            f"base {r['base']}; tint {r['tint']}"
        )
    block = ts_block(results)
    if "--check" in sys.argv:
        text = MANIFEST.read_text()
        ok = block in text
        print("textureManifest.ts block matches" if ok else "textureManifest.ts block DIFFERS from the measurement")
        if not ok:
            print(block)
        return 0 if ok else 1
    print()
    print(block)
    return 0


if __name__ == "__main__":
    sys.exit(main())
