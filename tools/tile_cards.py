"""Make the backdrop ridge cards (far_*.webp, near_*.webp) horizontally tileable (card T517).

Run from the repo root (Pillow and numpy only; venv outside the repo):
  ~/.cache/bhaaag-venv/bin/python -I tools/tile_cards.py            regenerate the 5 cards and print the seam check
  ~/.cache/bhaaag-venv/bin/python -I tools/tile_cards.py --check    only measure the files on disk (exit 1 if any seam > 3)

Method: out(x) = w(x) * I(x) + (1 - w(x)) * I(x + W/2), premultiplied alpha, where w ramps 0 -> 1 over the first and last
FEATHER (6%) of the width. At x = 0 and x = W - 1 the output is I(W/2) and I(W/2 - 1): neighbouring pixels of the original,
so the image wraps with no visible seam. The middle 88% is untouched. The alpha channel is blended the same way; the near
cards' bottom fade rows depend only on y, so they stay as they were (checked: last row with alpha >= 0.98).

Sources are read from git commit eff4d2c (git show, read-only), so a rerun never tiles an already tiled card. Output is re-encoded as
lossy WebP at the quality whose size is closest to the original byte size (target: within +-10%), keeping the ICC profile.
Seam metric: mean CIE76 delta E, over all rows, between the mean of the first 2 pixel columns and the mean of the last 2,
after compositing on mid grey.
"""

import io
import json
import subprocess
import sys
from pathlib import Path

import numpy as np
from PIL import Image

DIR = Path("public/assets/textures/backdrop")
CARDS = ["far_medium", "far_high", "near_low", "near_medium", "near_high"]
FEATHER = 0.06
MAX_DELTA_E = 3.0
SIZE_TOLERANCE = 0.10
OPAQUE = 0.98
REPORT = Path("tools/tile_cards.seams.json")
# Pre-tiling cards come from this fixed commit (the pre-T517 backdrop), not from HEAD, so a rerun on any later commit still tiles the originals.
SOURCE_COMMIT = "eff4d2c"


def head_bytes(name: str) -> bytes:
    return subprocess.run(
        ["git", "show", f"{SOURCE_COMMIT}:{DIR.as_posix()}/{name}.webp"], check=True, capture_output=True
    ).stdout


def to_lab(rgb: np.ndarray) -> np.ndarray:
    c = rgb / 255.0
    lin = np.where(c <= 0.04045, c / 12.92, ((c + 0.055) / 1.055) ** 2.4)
    m = np.array([[0.4124, 0.3576, 0.1805], [0.2126, 0.7152, 0.0722], [0.0193, 0.1192, 0.9505]])
    with np.errstate(all="ignore"):  # Accelerate-backed matmul raises spurious FP flags on macOS
        xyz = lin @ m.T / np.array([0.95047, 1.0, 1.08883])
    f = np.where(xyz > 216 / 24389, np.cbrt(xyz), (24389 / 27 * xyz + 16) / 116)
    return np.stack([116 * f[..., 1] - 16, 500 * (f[..., 0] - f[..., 1]), 200 * (f[..., 1] - f[..., 2])], axis=-1)


def seam_delta_e(rgba: np.ndarray) -> float:
    a = rgba[..., 3:4] / 255.0
    comp = rgba[..., :3] * a + 128.0 * (1 - a)
    left = to_lab(comp[:, :2].mean(axis=1))
    right = to_lab(comp[:, -2:].mean(axis=1))
    return float(np.linalg.norm(left - right, axis=-1).mean())


def fade_row(rgba: np.ndarray) -> int:
    """Last row (from the top) whose mean alpha is >= OPAQUE."""
    alpha = rgba[..., 3].mean(axis=1) / 255.0
    rows = np.nonzero(alpha >= OPAQUE)[0]
    return int(rows[-1]) if len(rows) else -1


def tile(rgba: np.ndarray) -> np.ndarray:
    h, w, _ = rgba.shape
    a = rgba[..., 3:4].astype(np.float64) / 255.0
    pre = np.concatenate([rgba[..., :3].astype(np.float64) * a, a], axis=-1)
    shifted = np.roll(pre, -(w // 2), axis=1)
    n = max(2, round(w * FEATHER))
    ramp = np.ones(w)
    t = (np.arange(n) + 0.0) / (n - 1)
    s = t * t * (3 - 2 * t)
    ramp[:n] = s
    ramp[w - n :] = s[::-1]
    wgt = ramp[None, :, None]
    out = wgt * pre + (1 - wgt) * shifted
    oa = out[..., 3:4]
    rgb = np.where(oa > 1e-6, out[..., :3] / np.maximum(oa, 1e-6), 0.0)
    return np.clip(np.concatenate([rgb, oa * 255.0], axis=-1), 0, 255)


def encode(img: Image.Image, target: int, icc: bytes | None) -> bytes:
    best = None
    lo, hi = 1, 100
    while lo <= hi:
        q = (lo + hi) // 2
        buf = io.BytesIO()
        img.save(buf, "WEBP", quality=q, alpha_quality=100, method=6, icc_profile=icc)
        data = buf.getvalue()
        if best is None or abs(len(data) - target) < abs(len(best) - target):
            best = data
        if len(data) > target:
            hi = q - 1
        else:
            lo = q + 1
    assert best is not None
    return best


def load(path_or_bytes) -> np.ndarray:
    src = io.BytesIO(path_or_bytes) if isinstance(path_or_bytes, bytes) else path_or_bytes
    return np.asarray(Image.open(src).convert("RGBA"), dtype=np.float64)


def main() -> int:
    check_only = "--check" in sys.argv
    report: dict[str, dict] = {}
    failed = False
    for name in CARDS:
        path = DIR / f"{name}.webp"
        orig = head_bytes(name)
        orig_px = load(orig)
        orig_de = seam_delta_e(orig_px)
        orig_fade = fade_row(orig_px)
        if not check_only:
            img = Image.open(io.BytesIO(orig))
            icc = img.info.get("icc_profile")
            tiled = tile(orig_px).round().astype(np.uint8)
            data = encode(Image.fromarray(tiled, "RGBA"), len(orig), icc)
            path.write_bytes(data)
        cur = path.read_bytes()
        px = load(cur)
        de = seam_delta_e(px)
        fade = fade_row(px)
        ratio = len(cur) / len(orig)
        ok = de <= MAX_DELTA_E and abs(ratio - 1) <= SIZE_TOLERANCE and abs(fade - orig_fade) <= 1
        failed |= not ok
        report[name] = {
            "seamDeltaE": round(de, 3),
            "seamDeltaEBefore": round(orig_de, 3),
            "bytes": len(cur),
            "bytesBefore": len(orig),
            "lastOpaqueRow": fade,
            "lastOpaqueRowBefore": orig_fade,
        }
        print(
            f"{name}: seam dE {orig_de:.2f} -> {de:.2f} (max {MAX_DELTA_E}); bytes {len(orig)} -> {len(cur)} "
            f"({(ratio - 1) * 100:+.1f}%); last opaque row {orig_fade} -> {fade}; {'OK' if ok else 'FAIL'}"
        )
    if not check_only:
        REPORT.write_text(json.dumps(report, indent=2) + "\n")
    return 1 if failed else 0


if __name__ == "__main__":
    sys.exit(main())
