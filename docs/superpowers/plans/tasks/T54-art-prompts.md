# T54: painted art prompts and local generation script (SUMMIT-547)

Brand guide section 7 (Plating, Generator setup, Prompt template, Run plan). Out of scope: cutout, compositing, manifest, kit contract (T55), site styling (T53).

- [x] Plan row in the implementation plan (Wave 7), first commit
- [x] `scripts/art/prompts.json`: 82 entries in registry order plus `bowl`, `linen`, `sauce-cup`, `squeeze-bottle`. Each is `{id, kind, size, seeds, framing, example?, words, t5Tokens}`; the prompt is `framing + " " + style`. The 13 items with approved example art reuse the example framing verbatim (`example` names it); the empty bowl keeps its approved seed 2
- [x] `scripts/art/count-tokens.py`: counts with the cached T5 tokenizer (`tokenizer_2`), `--write` records counts, default mode fails on a stale count or anything over 256
- [x] `tests/unit/art-prompts.test.ts`: ids match the registry, style block verbatim, per-kind template and size, no "pieces", "chunks", "scattered" or loose "heap of", examples verbatim, recorded counts within 256 tokens and 150 words, dry run lists 82
- [x] `scripts/art/generate-local.mjs`: dry run, `--only`, `--seed`, resume by skipping existing outputs, partial-file rename, per-image timeout and one retry, lock, STOP file, `caffeinate -i -w`, run log, times, last-run summary, nonzero exit on failure
- [x] 3 real images end to end (portion, ramekin, base), seconds recorded in the PR
- [x] automation-hardening checks scored in the PR body

## Run 1

```bash
node scripts/art/generate-local.mjs --dry-run
node scripts/art/generate-local.mjs
```

Reroll one item on the next seed: `node scripts/art/generate-local.mjs --seed 2 --only steak,s-dill`. Stop between images: `touch ~/slop-bowl-art/run/STOP`.
