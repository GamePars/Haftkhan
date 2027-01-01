#!/usr/bin/env python3
"""Haft Khan brand pipeline — derives every launcher / splash / in-game brand asset from ONE source image.

    python3 scripts/build_logo.py [--source game/assets/icon-only.png] [--repo-root .]
                                  [--tagline "رستم و رخش در راه مازندران"] [--sheet /tmp/ui-shots/logo-legibility.png]

SOURCE (interim): game/assets/icon-only.png (1024²) — the gold eight-point star on a lapis disc, teal inner star,
ivory core and four small corner stars. The owner's reference logo REPLACES it: pass the new file with --source
(1024×1024 or larger, square, transparent or solid corners); every output below is regenerated from it.

Concept kept at every size; details optimised per size:
  * appicon-{1024,512,192,96,48}.png  medallion (disc with transparent corners) for the in-game surfaces (boot
                                      splash, home lockup, end-of-game screen); Vite inlines them into the single file
  * adaptive-foreground.png             108 dp canvas (432 px @ xxxhdpi) with the mark inside the 66 % safe zone
  * ic_launcher_foreground.png         the same adaptive foreground per density (mdpi … xxxhdpi, 108 dp canvases)
  * ic_launcher / ic_launcher_round    legacy launcher icons per density (full-bleed lapis square / circle)
  * ic_launcher_background.xml         adaptive background colour (lapis) — the disc and the background merge
  * drawable*/splash.png                native launch splash (portrait + landscape, per density): the same radial
                                      night gradient as the web splash, mark + «هفت‌خان» (Lalezar, gold) + tagline
  * logo-lockup.png                     mark + «هفت‌خان» (+ optional tagline) on a transparent field
  * legibility sheet                    the mark at 24 / 36 / 48 / 72 px on lapis and ivory, enlarged ×4 for review

Small sizes drop the detached corner stars (they become mud below ~96 px): the gold pixels are split into connected
components and only the central star is kept — works for any source that shares the "small stars around a big
star" idea. Fonts: the bundled OFL subsets are converted from woff2 to TTF with fontTools (requires brotli).
"""
from __future__ import annotations

import argparse
import io
import math
import os
import sys
from collections import deque

from PIL import Image, ImageDraw, ImageFilter, ImageFont

LAPIS_TOP, LAPIS_MID, LAPLS_BOT = (43, 66, 138), (26, 42, 102), (11, 15, 38)   # #1b2a66 · #131a3a · #0b0f26 (matches style.css)
ADAPTIVE_BG = "#1B2A66"
GOLD = (232, 184, 74)
IVORY = (255, 248, 231)
DENSITIES = {"ldpi": 0.75, "mdpi": 1, "hdpi": 1.5, "xhdpi": 2, "xxhdpi": 3, "xxxhdpi": 4}
SPLASH_PORT = (320, 480)   # mdpi reference, scaled per density
SPLASH_LAND = (480, 320)


# ----------------------------------------------------------------------------- helpers
def load_source(path: str) -> Image.Image:
    im = Image.open(path).convert("RGBA")
    if im.width != im.height:
        raise SystemExit("source must be square")
    return im


def is_gold(px) -> bool:
    r, g, b, a = px
    return a > 120 and r > 170 and g > 120 and b < 150 and r - b > 60


def is_mark(px) -> bool:
    """gold, teal or ivory — anything that is not the lapis disc."""
    r, g, b, a = px
    if a < 120: return False
    return is_gold(px) or (g - r > 60 and b - r > 40) or (r > 225 and g > 225 and b > 190)


def is_lapis(px) -> bool:
    r, g, b, a = px
    return a > 200 and b > r + 40 and b > g + 20


def simplify_small(im: Image.Image, star_ratio: float = 0.84) -> Image.Image:
    """Small-size variant: the central star (largest connected gold piece) is lifted off the source and
    recomposed on a freshly painted lapis disc whose two colours are sampled from the source itself. The
    detached corner stars are dropped by construction — no halos, no gradient mismatch."""
    w, h = im.size
    px = im.load()
    seen = [[False] * w for _ in range(h)]
    comps = []
    for y in range(h):
        for x in range(w):
            if seen[y][x] or not is_gold(px[x, y]):
                continue
            q = deque([(x, y)]); seen[y][x] = True; pts = []
            while q:
                cx, cy = q.popleft(); pts.append((cx, cy))
                for nx, ny in ((cx + 1, cy), (cx - 1, cy), (cx, cy + 1), (cx, cy - 1)):
                    if 0 <= nx < w and 0 <= ny < h and not seen[ny][nx] and is_gold(px[nx, ny]):
                        seen[ny][nx] = True; q.append((nx, ny))
            comps.append(pts)
    comps.sort(key=len, reverse=True)
    main = comps[0]
    xs = [p[0] for p in main]; ys = [p[1] for p in main]
    x0, x1, y0, y1 = min(xs), max(xs), min(ys), max(ys)
    side = max(x1 - x0, y1 - y0) + 8
    cx, cy = (x0 + x1) / 2, (y0 + y1) / 2
    box = (int(cx - side / 2), int(cy - side / 2), int(cx + side / 2), int(cy + side / 2))
    star = im.crop(box)
    # alpha: mark pixels opaque, lapis transparent, edges softened
    # alpha = the ONE connected mark component that contains the main star (corner stars are separate components)
    sp = star.load(); sw, sh = star.size
    labels = [[0] * sw for _ in range(sh)]; cents = {}; lid = 0
    for y in range(sh):
        for x in range(sw):
            if labels[y][x] or not is_mark(sp[x, y]):
                continue
            lid += 1; q = deque([(x, y)]); labels[y][x] = lid; pts = [(x, y)]
            while q:
                cx, cy = q.popleft()
                for nx in range(cx - 1, cx + 2):
                    for ny in range(cy - 1, cy + 2):
                        if 0 <= nx < sw and 0 <= ny < sh and not labels[ny][nx] and is_mark(sp[nx, ny]):
                            labels[ny][nx] = lid; q.append((nx, ny)); pts.append((nx, ny))
            cents[lid] = (sum(p[0] for p in pts) / len(pts), sum(p[1] for p in pts) / len(pts))
    # keep everything whose centre lies near the star's centre (gold star, its dark-outlined teal star, the ivory core);
    # the detached corner stars sit far from the centre and are dropped
    ccx, ccy = sw / 2, sh / 2
    keep = {k for k, (x, y) in cents.items() if math.hypot(x - ccx, y - ccy) < 0.3 * sw}
    alpha = Image.new("L", star.size, 0); ap = alpha.load()
    for y in range(sh):
        for x in range(sw):
            ap[x, y] = 255 if labels[y][x] in keep else 0
    alpha = alpha.filter(ImageFilter.GaussianBlur(0.7))
    star.putalpha(alpha)
    # disc colours sampled from the source: near the centre-top and near the rim (lapis pixels only)
    def median_at(r0, r1):
        vals = []
        for ang in range(0, 360, 6):
            for rr in range(int(r0 * w), int(r1 * w), 3):
                x = int(w / 2 + math.cos(math.radians(ang)) * rr); y = int(h / 2 + math.sin(math.radians(ang)) * rr)
                if 0 <= x < w and 0 <= y < h and is_lapis(px[x, y]) and not is_mark(px[x, y]):
                    vals.append(px[x, y][:3])
        vals.sort(key=lambda c: sum(c))
        return vals[len(vals) // 2] if vals else LAPIS_TOP
    core, rim = median_at(0.22, 0.30), median_at(0.44, 0.49)
    disc = radial_bg((w * 4, h * 4), center=(0.5, 0.4), inner=core, mid=core, outer=rim).convert("RGBA")
    mask = Image.new("L", disc.size, 0)
    ImageDraw.Draw(mask).ellipse((0, 0, disc.size[0] - 1, disc.size[1] - 1), fill=255)
    disc.putalpha(mask)
    # the radial gradient is elliptical on a square canvas; re-map so the rim colour sits exactly at the disc edge
    target = int(w * 4 * star_ratio)
    star = star.resize((target, target), Image.LANCZOS)
    disc.alpha_composite(star, ((disc.size[0] - target) // 2, (disc.size[1] - target) // 2))
    return disc.resize((w, h), Image.LANCZOS)


def disc(im: Image.Image, size: int) -> Image.Image:
    """The source as a round medallion of `size` px (transparent corners), supersampled for a clean edge."""
    big = im.resize((size * 4, size * 4), Image.LANCZOS)
    mask = Image.new("L", big.size, 0)
    ImageDraw.Draw(mask).ellipse((0, 0, big.size[0] - 1, big.size[1] - 1), fill=255)
    big.putalpha(mask)
    return big.resize((size, size), Image.LANCZOS)


def full_bleed(im: Image.Image, size: int, round_: bool = False) -> Image.Image:
    """Legacy launcher icon: lapis fills the corners (launchers mask it), the mark scaled to fill the canvas."""
    bg = Image.new("RGBA", (size * 4, size * 4), LAPIS_TOP)
    mark = im.resize((size * 4, size * 4), Image.LANCZOS)
    bg.alpha_composite(mark)
    if round_:
        mask = Image.new("L", bg.size, 0)
        ImageDraw.Draw(mask).ellipse((0, 0, bg.size[0] - 1, bg.size[1] - 1), fill=255)
        bg.putalpha(mask)
    return bg.resize((size, size), Image.LANCZOS)


def adaptive_foreground(im: Image.Image, canvas: int) -> Image.Image:
    """108 dp canvas; the mark stays inside the 66 % safe zone (the outer third may be clipped by launchers)."""
    out = Image.new("RGBA", (canvas, canvas), (0, 0, 0, 0))
    mark = disc(im, int(canvas * 0.66))
    out.alpha_composite(mark, ((canvas - mark.size[0]) // 2, (canvas - mark.size[1]) // 2))
    return out


def radial_bg(size, center=(0.5, 0.32), inner=LAPIS_TOP, mid=LAPIS_MID, outer=LAPLS_BOT) -> Image.Image:
    """The web splash's radial night gradient (style.css .ui.splash), painted as a bitmap."""
    w, h = size
    small = Image.new("RGB", (max(2, w // 8), max(2, h // 8)))
    px = small.load()
    sw, sh = small.size
    cx, cy = center[0] * sw, center[1] * sh
    rad = math.hypot(max(cx, sw - cx), max(cy, sh - cy)) * 0.9
    for y in range(sh):
        for x in range(sw):
            t = min(1.0, math.hypot(x + .5 - cx, y + .5 - cy) / rad)
            a, b, k = (mid, outer, (t - .52) / .48) if t > .52 else (inner, mid, t / .52)
            if inner == mid:
                a, b, k = (inner, outer, t)
            k = max(0.0, min(1.0, k))
            px[x, y] = tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3))
    return small.resize((w, h), Image.BICUBIC)


def font_from_woff2(repo_root: str, name: str, size: int) -> ImageFont.FreeTypeFont:
    """Convert a bundled OFL subset to TTF (cached in /tmp) and load it for Pillow (needs Raqm for the shaping)."""
    src = os.path.join(repo_root, "game/src/assets/fonts", name + ".woff2")
    cache = os.path.join("/tmp", "hk-brand-" + name + ".ttf")
    if not os.path.exists(cache) or os.path.getmtime(cache) < os.path.getmtime(src):
        from fontTools.ttLib import TTFont  # noqa: WPS433 (optional dependency, documented in the header)
        f = TTFont(src); f.flavor = None; f.save(cache)
    return ImageFont.truetype(cache, size)


def gold_text(text: str, font: ImageFont.FreeTypeFont, gold_top=(255, 241, 194), gold_mid=GOLD, gold_bot=(169, 120, 26)) -> Image.Image:
    """Text with the gold gradient of .gold-text (light → gold → deep gold) and a soft drop shadow."""
    pad = font.size // 3
    bbox = font.getbbox(text)
    w, h = bbox[2] - bbox[0] + pad * 2, bbox[3] - bbox[1] + pad * 2
    mask = Image.new("L", (w, h), 0)
    ImageDraw.Draw(mask).text((pad - bbox[0], pad - bbox[1]), text, font=font, fill=255)
    grad = Image.new("RGBA", (1, h))
    gp = grad.load()
    for y in range(h):
        t = y / max(1, h - 1)
        a, b, k = (gold_top, gold_mid, t / .55) if t < .55 else (gold_mid, gold_bot, (t - .55) / .45)
        gp[0, y] = tuple(int(a[i] + (b[i] - a[i]) * k) for i in range(3)) + (255,)
    layer = grad.resize((w, h)).copy(); layer.putalpha(mask)
    out = Image.new("RGBA", (w + pad, h + pad), (0, 0, 0, 0))
    shadow = Image.new("RGBA", (w, h), (0, 0, 0, 0)); shadow.putalpha(mask.point(lambda v: int(v * .45)))
    out.alpha_composite(shadow.filter(ImageFilter.GaussianBlur(pad / 3)), (pad // 3, pad // 2 + pad // 3))
    out.alpha_composite(layer, (0, 0))
    return out


def lockup(mark: Image.Image, title: str, font: ImageFont.FreeTypeFont, tagline: str | None, tag_font: ImageFont.FreeTypeFont | None) -> Image.Image:
    t = gold_text(title, font)
    tg = None
    if tagline and tag_font:
        tg = Image.new("RGBA", (1, 1))
        bb = tag_font.getbbox(tagline); tg = Image.new("RGBA", (bb[2] - bb[0] + 20, bb[3] - bb[1] + 20), (0, 0, 0, 0))
        ImageDraw.Draw(tg).text((10 - bb[0], 10 - bb[1]), tagline, font=tag_font, fill=(123, 224, 200, 255))
    w = max(mark.size[0], t.size[0], tg.size[0] if tg else 0) + 40
    h = mark.size[1] + 16 + t.size[1] + (tg.size[1] + 4 if tg else 0) + 40
    out = Image.new("RGBA", (w, h), (0, 0, 0, 0))
    out.alpha_composite(mark, ((w - mark.size[0]) // 2, 20))
    out.alpha_composite(t, ((w - t.size[0]) // 2, 20 + mark.size[1] + 8))
    if tg:
        out.alpha_composite(tg, ((w - tg.size[0]) // 2, 20 + mark.size[1] + 8 + t.size[1]))
    return out


# ----------------------------------------------------------------------------- main
def main() -> None:
    ap = argparse.ArgumentParser(description=__doc__, formatter_class=argparse.RawDescriptionHelpFormatter)
    ap.add_argument("--source", default="game/assets/icon-only.png")
    ap.add_argument("--repo-root", default=".")
    ap.add_argument("--tagline", default="رستم و رخش در راه مازندران")
    ap.add_argument("--sheet", default="/tmp/ui-shots/logo-legibility.png")
    ap.add_argument("--title", default="هفت‌خان")
    a = ap.parse_args()
    root = os.path.abspath(a.repo_root)
    src_path = os.path.join(root, a.source) if not os.path.isabs(a.source) else a.source
    src = load_source(src_path)
    small_src = simplify_small(src.resize((512, 512), Image.LANCZOS))     # no corner stars: used ≤ 96 px
    brand = os.path.join(root, "game/assets/brand"); os.makedirs(brand, exist_ok=True)
    res = os.path.join(root, "game/android/app/src/main/res")
    written = []

    def save(im, path):
        os.makedirs(os.path.dirname(path), exist_ok=True); im.save(path, optimize=True); written.append(os.path.relpath(path, root))

    # --- in-game medallions
    for size in (1024, 512, 192, 96, 48):
        save(disc(small_src if size <= 96 else src, size), os.path.join(brand, f"appicon-{size}.png"))
    # --- adaptive foreground (108 dp canvas, mark in the 66 % safe zone) + per-density mipmaps
    save(adaptive_foreground(src, 432), os.path.join(brand, "adaptive-foreground.png"))
    for name, scale in DENSITIES.items():
        save(adaptive_foreground(src, int(108 * scale)), os.path.join(res, f"mipmap-{name}", "ic_launcher_foreground.png"))
        legacy = int(48 * scale)
        save(full_bleed(small_src, legacy), os.path.join(res, f"mipmap-{name}", "ic_launcher.png"))
        save(full_bleed(small_src, legacy, round_=True), os.path.join(res, f"mipmap-{name}", "ic_launcher_round.png"))
    with open(os.path.join(res, "values", "ic_launcher_background.xml"), "w", encoding="utf-8") as f:
        f.write('<?xml version="1.0" encoding="utf-8"?>\n<resources>\n    <!-- Haft Khan brand: lapis (see scripts/build_logo.py) -->\n'
                f'    <color name="ic_launcher_background">{ADAPTIVE_BG}</color>\n</resources>\n')
    written.append("android/app/src/main/res/values/ic_launcher_background.xml")
    # --- lockup + native splash (same gradient as the web splash)
    lalezar = font_from_woff2(root, "Lalezar", 220)
    markazi = font_from_woff2(root, "Markazi", 72) if a.tagline else None
    lk = lockup(disc(src, 360), a.title, lalezar, a.tagline, markazi)
    save(lk, os.path.join(brand, "logo-lockup.png"))
    base_port = lk.copy()
    for (w, h), folder, out_name in ((SPLASH_PORT, "drawable-port", "splash-portrait.png"), (SPLASH_LAND, "drawable-land", "splash-landscape.png")):
        mdpi_canvas = None
        for name, scale in DENSITIES.items():
            size = (int(w * scale), int(h * scale))
            canvas = radial_bg(size).convert("RGBA")
            target_w = int(min(size[0] * 0.62, size[1] * 0.42))
            piece = base_port.resize((target_w, int(base_port.size[1] * target_w / base_port.size[0])), Image.LANCZOS)
            canvas.alpha_composite(piece, ((size[0] - piece.size[0]) // 2, (size[1] - piece.size[1]) // 2))
            save(canvas, os.path.join(res, f"{folder}-{name}", "splash.png"))
            if name == "mdpi":
                mdpi_canvas = canvas
                save(canvas, os.path.join(brand, out_name))
        if folder == "drawable-port":
            save(mdpi_canvas, os.path.join(res, "drawable", "splash.png"))   # unqualified fallback for the launch theme
    # --- legibility sheet: 24 / 36 / 48 / 72 px on lapis and ivory, enlarged ×4
    sizes = (24, 36, 48, 72)
    cell_w, cell_h = max(sizes) * 4 + 24, max(sizes) * 4 + 24
    sheet = Image.new("RGB", (cell_w * len(sizes) + 40, cell_h * 2 + 60), (40, 40, 40))
    d = ImageDraw.Draw(sheet)
    label_font = ImageFont.load_default()
    for row, (bg, name) in enumerate(((LAPIS_TOP, "lapis"), (IVORY, "ivory"))):
        d.rectangle((0, 30 + row * cell_h, 40 + cell_w * len(sizes), 30 + (row + 1) * cell_h), fill=bg)
        for col, s in enumerate(sizes):
            m = disc(small_src if s <= 96 else src, s)
            x0 = 20 + col * cell_w + (cell_w - s * 4) // 2; y0 = 30 + row * cell_h + (cell_h - s * 4) // 2
            big = m.resize((s * 4, s * 4), Image.NEAREST)
            sheet.paste(big, (x0, y0), big)
            d.text((20 + col * cell_w + 4, 8), f"{s}px", fill=(230, 230, 230), font=label_font)
            d.text((4, 30 + row * cell_h + cell_h // 2), name[:1], fill=(200, 200, 200), font=label_font)
    os.makedirs(os.path.dirname(a.sheet), exist_ok=True); sheet.save(a.sheet)
    print("\n".join(written)); print(f"{len(written)} files written; sheet → {a.sheet}")


if __name__ == "__main__":
    main()
