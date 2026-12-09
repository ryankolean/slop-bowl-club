# T55: painted art pipeline and the C6 kit contract

Jira: [SUMMIT-548](https://ryan-kolean.atlassian.net/browse/SUMMIT-548). Label: `contract-change`. Wave 7.

Goal: turn the overnight FLUX.1-schnell originals into kits under the brand guide's plating model (section 7): one arranged portion cutout per topping, one base-in-bowl image per base, a composited hero for every item. No piles, pieces or atlas.

## Steps

- [x] Plan row (index and Wave 7) in the first commit.
- [x] Contract C6, test first: `tests/contract/art.test.ts` expects `portion` and `base`, the bridged `pile`, a required `generation` record for generated kits, and no `pile`, `pieces` or atlas in the schema. Then `ArtEntry` (`src/contracts/domain.ts`), `src/art/types.ts`, `src/art/kit.schema.json`, `scripts/art/build-manifest.mjs` and `docs/factory/contracts.md`.
- [x] Pipeline in Node, no new dependency: `scripts/art/pipeline/` (PNG via node:zlib, WebP via the installed `@jsquash/webp`). Cutout ported from `docs/brand/tools/process_examples.py` (border flood fill through ground and cast-shadow pixels, opening, hole fill, largest part, soft edge); ground-referenced color normalize; trim; Lanczos resize; heroes and ramekin chips on linen; base hero cropped inside the rim; seamless linen; budget-driven WebP quality.
- [x] `npm run art:lint` (also in `verify`): schema, generation record, prompt match, kind from the catalog, exact file set with `@1x` twins, sizes match the sidecar, budgets, cutout corners clear, heroes opaque.
- [x] Fixture test `tests/unit/art-pipeline.test.ts`: the example WebPs in `docs/brand/examples/art` are set back on a flat ground as originals, run through the pipeline, pass lint, and rerun to identical bytes.
- [x] Proof kits from the approved originals (`~/slop-bowl-art/brand-examples/raw`, staged as `run/<id>/seed-<n>.png`): `linen`, `chicken-thigh`, `rice-jasmine`. All pass `art:lint`; `--rerun` reproduces them byte for byte.
- [x] `npm run verify`, e2e, visual green with no baseline change.

## Running it tomorrow

```bash
npm run art:pipeline -- --run ~/slop-bowl-art/run --picks ~/slop-bowl-art/run/picks.json
npm run art:lint
```

`picks.json` maps id to seed, or to `{ "seed": n, "crop": [l, t, r, b], "round": true, "normalize": "#rrggbb", "contrast": 0.5 }` for the items that need them. From the example set: the linen used `{ "seed": 1, "crop": [320, 0, 1020, 700], "normalize": "#ebe1cd", "contrast": 0.5 }`, the sauce cup `{ "seed": 1, "round": true }`. Linen is built first because portion and ramekin heroes sit on it. Each original needs mflux's `seed-<n>.metadata.json` next to it.

## Hand-off to T56 (bowl plating)

The renderer still draws the old shape through a bridge. T56 must:

1. Delete `LegacyPlating` from `src/art/types.ts` (so `ManifestEntry = ArtEntry & { placeholder }`) and the two bridge lines in `scripts/art/build-manifest.mjs` that copy a kit's `portion` into `pile`; update the matching assertions in `tests/contract/art.test.ts` ("bridged to `pile`", "no pile" on a base).
2. Draw a topping from `art.portion` (fallback `art.hero` for placeholders), one `<image>` per spot: `src/art/geometry.ts` (`pileImage`, `PILE_SHADOW`, `frameId`, `pieceSize`, `pieceTransform`), `src/art/layers.tsx` (`PieceSymbols` and the piece layer), `src/art/export/svg.ts` (`frames`, `atlasDefs`, the atlas preload list), `src/components/Bowl/items.ts` (`frames`), `src/components/Bowl/Bowl.tsx` and `src/components/Hero/Hero.tsx` (`withAtlas`), `src/components/Bowl/useBowlMotion.ts` (`decodeArt` decodes `portion` or `base`), `src/components/Bowl/reflow.ts`, `src/motion/entrances/*` and `src/motion/replay.ts` (piece tweens become one portion set down per form).
3. Draw a base from `art.base`: the base-in-bowl image fills the bowl (it replaces the floor fill, and over the empty bowl photo), clipped to its half with a soft 4 px seam when there are two bases.
4. Replace the C6 placement API (`wedgeLayout`, `placePieces`, `pieceCount`, `PIECE_BASE`, `PiecePlacement`) with spots on a ring: sizes 96, 90, 82, 76, 70, 66 and ring radius 36, 42, 46, 50, 52, 54 on the 200-unit bowl for 1 to 6 toppings, first spot 60 degrees above three o'clock, clockwise; the seed picks only a small rotation and scale jitter; `pileScale` stays as the Portion scale (0.7, 1, 1.15). That is a `contract-change` on C6 placement and on `tests/contract/art.test.ts` "C6 placement".
5. C9 in `docs/factory/contracts.md` still says kit baselines show "hero, pile and pieces rendered alone": make it "hero and portion (or base)".
6. Amend the spec passages the brand guide lists under "Departures from the spec" (Bowl composition, Animation choreography, Ingredient art size budget and asset kit, Goal 11, Goal 15). Not done in T55, which only changed the kit contract.

Until then, in production (`art: "kits"`) the 3 proof kits show as: chicken thigh's portion cutout clipped into its wedge as the pile; jasmine rice's hero (a rice crop) as the floor fill; the painted linen as the table. Fixtures force `art: "placeholder"`, so no baseline moves.
