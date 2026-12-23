"""Paints sample art from the brand guide's prompt template with FLUX.1-schnell (mflux, local).

    python3 -I docs/brand/tools/generate_examples.py OUT_DIR [ID ...]

For trying the template on a new model or style block. It does not feed the examples page: that shows
finished kits (process_examples.py), and the site's own art comes from scripts/art.
Reads examples-art.json next to this file. Each prompt is the item's framing followed by the
fixed style block (brand-guidelines.md, Prompt template). Writes OUT_DIR/raw/<id>-s<seed>.png with
mflux's metadata sidecar, and skips files that already exist, so an interrupted run resumes: use a
new OUT_DIR for a new style block, or the old pictures stay. Originals stay outside the repo.
"""

import json
import pathlib
import shutil
import subprocess
import sys
import time

HERE = pathlib.Path(__file__).resolve().parent
cfg = json.loads((HERE / "examples-art.json").read_text())
out = pathlib.Path(sys.argv[1]).expanduser() / "raw"
out.mkdir(parents=True, exist_ok=True)
only = set(sys.argv[2:])
mflux = shutil.which("mflux-generate") or str(pathlib.Path.home() / ".local/bin/mflux-generate")

for item in cfg["items"]:
    if only and item["id"] not in only:
        continue
    prompt = f'{item["framing"]} {cfg["style"]}'
    for seed in item.get("seeds", cfg["seeds"]):
        dest = out / f'{item["id"]}-s{seed}.png'
        if dest.exists():
            continue
        t0 = time.time()
        subprocess.run(
            [mflux, "--model", cfg["model"], "--base-model", cfg["baseModel"], "--steps", str(cfg["steps"]),
             "--seed", str(seed), "--width", str(item["size"]), "--height", str(item["size"]),
             "--metadata", "--prompt", prompt, "--output", str(dest)],
            check=True,
        )
        print(f'{dest.name} {time.time() - t0:.0f}s words={len(prompt.split())}', flush=True)
