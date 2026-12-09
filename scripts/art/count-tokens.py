"""Counts each art prompt's T5 tokens with the local FLUX.1-schnell tokenizer.

    ~/.local/share/uv/tools/mflux/bin/python -I scripts/art/count-tokens.py [--write] [--json]

Each prompt is the item's framing, a space, then the fixed style block (brand guide, Prompt
template). schnell's T5 encoder reads 256 tokens, the end-of-sequence token included, so a longer
prompt is silently truncated. Default: check that every recorded `t5Tokens` and `words` matches the
live count and that none is over `maxT5Tokens`; exit 1 otherwise. `--write` records the live counts
in prompts.json first. `--json` prints `{id: tokens}` for the dry run.

Needs the `tokenizers` package (mflux's own Python has it) and the q4 weights already in the
Hugging Face cache. It never downloads anything.
"""

import json
import pathlib
import re
import sys

from tokenizers import Tokenizer

PROMPTS = pathlib.Path(__file__).resolve().parent / "prompts.json"
SNAPSHOTS = pathlib.Path.home() / ".cache/huggingface/hub/models--mflux-community--flux-1-schnell-mflux-q4/snapshots"


def t5_tokenizer() -> Tokenizer:
    found = sorted(SNAPSHOTS.glob("*/tokenizer_2/tokenizer.json"))
    if not found:
        sys.exit(f"count-tokens: no T5 tokenizer under {SNAPSHOTS}; is the q4 model cached?")
    return Tokenizer.from_file(str(found[-1]))


def main() -> int:
    write = "--write" in sys.argv
    as_json = "--json" in sys.argv
    cfg = json.loads(PROMPTS.read_text())
    tok = t5_tokenizer()
    limit = cfg["maxT5Tokens"]
    errors = []
    live = {}
    for item in cfg["items"]:
        prompt = f'{item["framing"]} {cfg["style"]}'
        tokens = len(tok.encode(prompt).ids)
        words = len(prompt.split())
        live[item["id"]] = tokens
        if write:
            item["words"] = words
            item["t5Tokens"] = tokens
        elif item.get("t5Tokens") != tokens or item.get("words") != words:
            errors.append(f'{item["id"]}: recorded {item.get("t5Tokens")} tokens / {item.get("words")} words, live {tokens} / {words}')
        if tokens > limit:
            errors.append(f'{item["id"]}: {tokens} T5 tokens, over {limit}')
    if write:
        # Short number lists on one line, as prettier writes them, so --write leaves no format diff.
        text = re.sub(r"\[\s+([\d,\s]+?)\s+\]", lambda m: "[" + ", ".join(n.strip() for n in m.group(1).split(",")) + "]", json.dumps(cfg, indent=2))
        PROMPTS.write_text(text + "\n")
    if as_json:
        print(json.dumps(live))
    for e in errors:
        print(f"count-tokens: {e}", file=sys.stderr)
    if not as_json:
        counts = live.values()
        print(f"count-tokens: {len(live)} prompts, T5 tokens {min(counts)} to {max(counts)} (limit {limit}), {len(errors)} errors")
    return 1 if errors else 0


if __name__ == "__main__":
    sys.exit(main())
