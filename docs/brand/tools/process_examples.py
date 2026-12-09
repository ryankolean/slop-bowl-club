"""Turns the generated example art into the small WebPs the examples page uses.

    python3 -I docs/brand/tools/process_examples.py RAW_DIR    # needs numpy, scipy, Pillow

RAW_DIR holds <id>-s<seed>.png and their .metadata.json sidecars from generate_examples.py.
examples-picks.json (optional) names the chosen seed per item; the default is seed 1.
Writes docs/brand/examples/art/:
  <id>.webp          cutout portions, the base in its bowl, the empty bowl and sauce gear
                     (transparent), and the linen tile
  hero-<food>.webp   the portion composited on linen, the card hero (spec: Cards)
  credits.json       model, quantization, steps, size, seed, seconds and full prompt per image
and rewrites the Example art gallery in examples/index.html between its art: markers.
"""

import html
import json
import pathlib
import re
import sys

import numpy as np
from PIL import Image
from scipy import ndimage

HERE = pathlib.Path(__file__).resolve().parent
OUT = HERE.parent / "examples" / "art"
RAW = pathlib.Path(sys.argv[1]).expanduser()
cfg = {i["id"]: i for i in json.loads((HERE / "examples-art.json").read_text())["items"]}
picks_file = HERE / "examples-picks.json"
PICKS = {k: 1 for k in cfg} | (json.loads(picks_file.read_text()) if picks_file.exists() else {})

HEROES = {"chicken": "chicken-thigh", "tofu": "tofu", "broccoli": "broccoli"}


def cutout(img):
    """Removes the flat ground and any painted cast shadow by flood fill from the border.

    The style's fine outline closes every element, so a fill that may only cross ground-colored
    or shadow-colored pixels stops at the outline. Light food inside the outline (rice, tofu
    tops, the bowl glaze) is never reached, which ML segmentation got wrong on this art.
    Only the largest shape is kept: stray crumbs and props the model adds are dropped.
    """
    rgb = np.asarray(img).astype(np.int16)
    border = np.concatenate([rgb[0], rgb[-1], rgb[:, 0], rgb[:, -1]])
    ground = np.median(border, axis=0)
    near_ground = np.abs(rgb - ground).max(axis=2) < 22
    # A painted cast shadow is the ground color scaled down about evenly on every channel;
    # the warm-brown outline is not (its blue channel drops far more than its red).
    ratio = rgb / np.maximum(ground, 1)
    shadow = ((ratio.max(axis=2) - ratio.min(axis=2)) < 0.12) & (ratio.mean(axis=2) > 0.55)
    labels, _ = ndimage.label(near_ground | shadow)
    edge = np.unique(np.concatenate([labels[0], labels[-1], labels[:, 0], labels[:, -1]]))
    fg = ndimage.binary_fill_holes(ndimage.binary_opening(~np.isin(labels, edge[edge > 0]), iterations=2))
    parts, n = ndimage.label(fg)
    if n:
        sizes = ndimage.sum(fg, parts, range(1, n + 1))
        fg = parts == (int(np.argmax(sizes)) + 1)
    alpha = ndimage.gaussian_filter(ndimage.binary_erosion(fg).astype(float), 0.7)
    rgba = img.convert("RGBA")
    rgba.putalpha(Image.fromarray((np.clip(alpha, 0, 1) * 255).astype(np.uint8)))
    return rgba


def round_clip(rgba):
    """Clips a round item (the sauce cup) to its rim circle.

    The painted cast shadow of a glass hugs the rim on the lower right and survives the flood
    fill there. The circle is fitted to the upper-left rim, which light keeps shadow-free.
    """
    a = np.asarray(rgba).copy()
    solid = a[:, :, 3] > 40
    h, w = solid.shape
    pts = [(np.nonzero(row)[0][0], y) for y, row in enumerate(solid) if row.any()]
    pts += [(x, np.nonzero(col)[0][0]) for x, col in enumerate(solid.T) if col.any()]
    p = np.array(pts, float)
    ang = np.degrees(np.arctan2(p[:, 1] - h * .48, p[:, 0] - w * .45))
    p = p[(ang < -60) | (ang > 120)]
    cx, cy, c = np.linalg.lstsq(np.c_[2 * p, np.ones(len(p))], (p ** 2).sum(1), rcond=None)[0]
    r = np.sqrt(c + cx * cx + cy * cy) * 1.009
    yy, xx = np.mgrid[0:h, 0:w]
    a[:, :, 3] = (a[:, :, 3] * np.clip((r - np.hypot(xx - cx, yy - cy)) / (r * .008), 0, 1)).astype(np.uint8)
    return Image.fromarray(a)


def trim(rgba, pad=8):
    rgba = rgba.crop(rgba.getbbox())
    canvas = Image.new("RGBA", (rgba.width + 2 * pad, rgba.height + 2 * pad), (0, 0, 0, 0))
    canvas.paste(rgba, (pad, pad))
    return canvas


def fit(img, side):
    img = img.copy()
    img.thumbnail((side, side), Image.LANCZOS)
    return img


def save(img, name, q=80):
    img.save(OUT / f"{name}.webp", "WEBP", quality=q, method=6)


OUT.mkdir(parents=True, exist_ok=True)
for old in OUT.glob("*.webp"):
    old.unlink()
credits, cut = [], {}
for id_, item in cfg.items():
    seed = PICKS[id_]
    meta = json.loads((RAW / f"{id_}-s{seed}.metadata.json").read_text())
    img = Image.open(RAW / f"{id_}-s{seed}.png").convert("RGB")
    if "crop" in item:  # keeps a clean region when the model adds stray props near an edge
        img = img.crop(tuple(item["crop"]))
    if item["cutout"]:
        cut[id_] = trim(cutout(img))
        if item.get("round"):
            cut[id_] = trim(round_clip(cut[id_]))
        save(fit(cut[id_], 640 if id_ in ("base-rice", "bowl") else 384), id_, 82)
    else:
        if "normalize" in item:  # the spec's color normalization: match the tile's mean to the brand linen
            target = np.array([int(item["normalize"][i:i + 2], 16) for i in (1, 3, 5)], float)
            arr = np.asarray(img).astype(float)
            arr = arr * target / arr.reshape(-1, 3).mean(0)
            arr = target + (arr - target) * item.get("contrast", 1)  # softer weave behind the food
            img = Image.fromarray(np.clip(arr, 0, 255).astype(np.uint8))
        cut[id_] = fit(img, 512)
        save(cut[id_], id_, 78)
    credits.append({
        "id": id_, "file": f"{id_}.webp", "model": meta["model"], "baseModel": meta["base_model"],
        "quantize": meta["quantize"], "steps": meta["steps"], "seed": meta["seed"],
        "width": meta["width"], "height": meta["height"], "seconds": meta["generation_time_seconds"],
        "prompt": meta["prompt"], **{k: item[k] for k in ("crop", "normalize", "contrast") if k in item},
    })

linen = cut["linen"].convert("RGBA").resize((640, 640), Image.LANCZOS)
for food, portion in HEROES.items():
    hero = linen.copy()
    p = fit(cut[portion], int(640 * 0.85))
    hero.alpha_composite(p, ((640 - p.width) // 2, (640 - p.height) // 2))
    save(hero.convert("RGB"), f"hero-{food}", 80)

(OUT / "credits.json").write_text(json.dumps(credits, indent=2) + "\n")


def figure(c):
    test = cfg[c["id"]].get("test")
    return (f'<figure class="art-fig"><div class="art-imgs"><img src="art/{c["file"]}" alt="" loading="lazy"></div>'
            f'<figcaption><b>{html.escape(cfg[c["id"]]["name"])}</b><span>{f"Style test {test} · " if test else ""}'
            f'seed {c["seed"]} · {c["width"]} px · {round(c["seconds"])} s</span>'
            f'<details><summary>Prompt</summary><p>{html.escape(c["prompt"])}</p></details></figcaption></figure>')


heroes = "".join(
    f'<figure class="art-fig"><div class="art-imgs"><img src="art/hero-{f}.webp" alt="" loading="lazy"></div>'
    f'<figcaption><b>{f.capitalize()} card hero</b><span>Composited: {cfg[p]["name"]} on linen, 85%</span></figcaption></figure>'
    for f, p in HEROES.items())
gallery = (
    '<p class="muted">Every image the examples use, as generated (FLUX.1-schnell, 4-bit, 4 steps, guidance 0, run locally) '
    'and processed (border flood-fill cutout, trim, WebP). The prompt is the item\'s FRAMING followed by the fixed STYLE block. '
    'Originals stay outside the repo; <code>tools/examples-art.json</code>, <code>tools/generate_examples.py</code> and '
    '<code>tools/process_examples.py</code> rebuild this set.</p>\n<div class="art-grid">'
    + "".join(figure(c) for c in credits) + heroes + "</div>")
page = HERE.parent / "examples" / "index.html"
doc = re.sub(r"<!--art:gallery-->.*?<!--/art:gallery-->", lambda m: f"<!--art:gallery-->{gallery}<!--/art:gallery-->",
             page.read_text(), flags=re.S)
page.write_text(doc)
print(f"{len(credits)} images and {len(HEROES)} heroes -> {OUT}; gallery updated")
