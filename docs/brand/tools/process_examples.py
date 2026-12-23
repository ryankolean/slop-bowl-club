"""Copies the finished art the examples page uses out of the kits the site ships.

    npm run build                                        # writes dist/bowls, the finished bowls
    python3 -I docs/brand/tools/process_examples.py      # standard library only

Nothing is painted, cut out or resized here: the art pipeline (scripts/art) does that, and a kit is
the finished result. Writes docs/brand/examples/art/:
  <id>.webp          a topping's portion, the base's food surface, the empty bowl
  hero-<id>.webp     the card hero
  bowl-<slug>.webp   a whole finished bowl, the picture the site shows for that archetype
  credits.json       where each file came from; for a kit, its model, seed, size and full prompt
removes every other file there, and rewrites the Example art gallery in examples/index.html between
its art: markers. Run it again after a kit, the bowl or the sauce changes.
"""

import html
import json
import pathlib
import re
import shutil
import sys

HERE = pathlib.Path(__file__).resolve().parent
ROOT = HERE.parents[2]
KITS = ROOT / "src" / "art" / "kits"
BOWLS = ROOT / "dist" / "bowls"
OUT = HERE.parent / "examples" / "art"
PAGE = HERE.parent / "examples" / "index.html"

# (kit id, kit file, name on the page)
ART = [
    ("bowl", "hero", "Bowl, empty"),
    ("rice-jasmine", "base", "Jasmine rice, the food surface"),
    ("chicken-thigh", "portion", "Chicken thigh"),
    ("tofu", "portion", "Tofu"),
    ("eggs", "portion", "Eggs"),
    ("salmon", "portion", "Salmon"),
    ("avocado", "portion", "Avocado"),
    ("cabbage-red", "portion", "Red cabbage"),
    ("beans-black", "portion", "Black beans"),
    ("broccoli", "portion", "Broccoli"),
    ("onion-pickled", "portion", "Pickled red onion"),
]
HEROES = [("chicken-thigh", "Chicken thigh"), ("tofu", "Tofu"), ("broccoli", "Broccoli"), ("rice-jasmine", "Jasmine rice")]
FINISHED = [("hot-honey", "Hot honey, finished"), ("peanut-tofu", "Peanut tofu, finished")]

missing = [slug for slug, _ in FINISHED if not (BOWLS / f"{slug}.webp").exists()]
if missing:
    sys.exit(f"no {', '.join(missing)} in dist/bowls: run `npm run build` first")

OUT.mkdir(parents=True, exist_ok=True)
credits = []


def copy(src, name):
    shutil.copyfile(src, OUT / name)
    return {"file": name, "from": str(src.relative_to(ROOT))}


def kit(id_, file, name, label):
    g = json.loads((KITS / id_ / "kit.json").read_text())["generation"]
    credits.append({
        "id": id_, "name": label, **copy(KITS / id_ / f"{file}.webp", name),
        **{k: g[k] for k in ("model", "baseModel", "quantize", "steps", "seed", "width", "height", "date", "prompt")},
    })


for slug, label in FINISHED:
    credits.append({
        "id": slug, "name": label, **copy(BOWLS / f"{slug}.webp", f"bowl-{slug}.webp"),
        "madeBy": "npm run build (scripts/postbuild.d/12-bowl-pictures.mjs), from the kits and the site's own bowl render",
    })
for id_, file, label in ART:
    kit(id_, file, f"{id_}.webp", label)
for id_, label in HEROES:
    kit(id_, "hero", f"hero-{id_}.webp", f"{label}, card hero")

(OUT / "credits.json").write_text(json.dumps(credits, indent=2, ensure_ascii=False) + "\n")
keep = {c["file"] for c in credits} | {"credits.json"}
for old in OUT.iterdir():
    if old.name not in keep:
        old.unlink()


# The page shows the framing half, up to where the style block starts (as catalog.mjs does); some kits
# carry the older style words. credits.json keeps the full text.
STYLE = re.compile(r" (Three-quarter view from slightly above|Classic hand-drawn anime food illustration)")


def figure(c):
    prompt = c.get("prompt")
    meta = f'{c["id"]} · seed {c["seed"]} · {c["width"]} px · {c["date"]}' if prompt else "Rendered by the site's build"
    more = f"<details><summary>Framing</summary><p>{html.escape(STYLE.split(prompt)[0])}</p></details>" if prompt else ""
    return (f'<figure class="art-fig frame-card"><div class="art-imgs"><img src="art/{c["file"]}" alt="" loading="lazy"></div>'
            f'<figcaption><b>{html.escape(c["name"])}</b><span>{meta}</span>{more}</figcaption></figure>')


gallery = (
    '<p class="muted">Every picture the examples use, copied from the art the site ships. The whole bowls come from the '
    'site\'s build; the rest are kit files from <code>src/art/kits/</code>, each with the framing half of its prompt; <a href="art/credits.json">credits.json</a> has the full text. '
    'Copy them again with <code>npm run build</code>, then <code>python3 -I docs/brand/tools/process_examples.py</code>.</p>\n'
    '<div class="art-grid">' + "".join(figure(c) for c in credits) + "</div>")
doc, n = re.subn(r"<!--art:gallery-->.*?<!--/art:gallery-->", lambda m: f"<!--art:gallery-->{gallery}<!--/art:gallery-->",
                 PAGE.read_text(), flags=re.S)
if n != 1:
    sys.exit("examples/index.html has no art:gallery markers")
PAGE.write_text(doc)
print(f"{len(credits)} pictures -> {OUT.relative_to(ROOT)}; gallery updated")
