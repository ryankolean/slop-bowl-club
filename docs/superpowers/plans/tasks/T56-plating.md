# T56: bowl plating on spots, set-down entrances and the sauce wave

Jira: [SUMMIT-549](https://ryan-kolean.atlassian.net/browse/SUMMIT-549). Label: `contract-change` (C6 placement, C7 `EntranceCtx`). Wave 7.

Goal: the bowl consumes the T55 kits under the brand guide's plating model (section 7) and motion (section 6). Split in two stacked PRs so each stays reviewable:

- **T56a** (branch `t56-plating`): spec amendments, C6 spots, plating, per-form set-down entrances, reflow, portion change, limit flash, cross-highlight, export and video drawing, manifest bridge removed.
- **T56b** (branch `t56b-sauce`, on top of T56a): the painted squeeze-bottle wave (sauce 2 thinner and offset), mask-stroke reveal with the bottle tip, goo on the dollop only.

## Decisions

- Geometry: the guide's 200-unit bowl maps onto the C6 viewBox by `UNIT = rim / 98` (the demo's bowl image spans 196 of 200 units; ours spans the 940-unit rim). Spot angle `theta` follows C6 (0 at 12 o'clock, clockwise): the first spot is at 30 degrees ("60 degrees above three o'clock"), then `360 / n` apart. Each portion turns by `theta` to follow the rim.
- Seed `seedFrom(itemId, String(spotIndex))` picks only a rotation jitter (plus or minus 6 degrees) and a scale jitter (plus or minus 4%).
- A topping layer is `spot` (translate, reflow moves it) > `lift` (the shared soft shadow filter, in bowl space so light stays upper left) > `portion` (the entrance animates it, unrotated, so "lowered from above" means screen up) > `pose` (rotate and Portion scale; reflow and the portion change tween it) > fallback circle, image, outline. A placeholder hero is clipped round.
- A base kit's `base` image fills the rim box (it is the base in its bowl); two bases are masked to halves with a soft 4-unit seam. A placeholder base keeps the hero clipped to the floor.
- Layer ids (`floor-<n>`, `wedge-<n>`, `sauce-<n>`) and the `onWedge` prop keep their names: they are internal test and motion ids, and renaming them touches about 80 lines of tests for no behavior.
- The guide's "shadow tightens as it lands" needs an animated filter, which the motion rules forbid (transform and opacity only): the shadow rides with the portion instead.

## Steps

- [x] Plan row (index and Wave 7) in the first commit.
- [x] Spec amendments per guide section 7, Departures (both tables).
- [x] C6, test first: `spotLayout`, `placePortion` (`pileScale` keeps its name); remove `wedgeLayout`, `placePieces`, `pieceCount`, `PIECE_BASE`, `LegacyPlating` and the bridge. C7 `EntranceCtx.spot`.
- [x] Plating in `layers.tsx`, `Bowl.tsx`, `Hero.tsx`, `BowlThumb.tsx`; export `svg.ts`; video `draw.ts` (shadow and mask).
- [x] Entrances per form, reflow on spots, portion tween, limit wobble and flash.
- [ ] Unit, e2e and visual tests; baselines regenerated in CI and explained.
- [x] T56b: sauce wave, reveal, bottle tip, goo on dollop only.
