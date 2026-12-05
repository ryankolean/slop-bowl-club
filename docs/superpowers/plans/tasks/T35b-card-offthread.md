# T35b: share cards without a long main-thread frame

Jira: SUMMIT-542 (its summary says T35a, but the plan already gives that id to SUMMIT-530, so the
plan names this task T35b). Wave 5, lane share, depends on T35 and T36a (PR 91 notes).
Owns: the plan's T35b rows, this plan, new test files; edit scopes in `src/art/export/{raster.ts,
card.ts,svg.ts}` (T35) and `tests/e2e/export/harness.js`, `tests/e2e/export-render.spec.ts` (T35,
T35a).

## Problem

After T36a the card warm-up starts after the `/s/` replay, but drawing the 1080x1920 story card
still costs one 167 to 200 ms frame at about 2.3 s on Pixel 7 (4x CPU), plus a 50 to 67 ms frame
for the square card, while the steam keeps moving. A Chromium trace of that task: one
`drawImage` of the export SVG decodes every bowl photo (about 90 ms) and rasterizes the whole
bowl (about 90 ms) in a single microtask.

## Findings that set the approach

- An OffscreenCanvas worker cannot draw the card's bowl: workers have no SVG rasterizer
  (`createImageBitmap` rejects SVG, and there is no `Image` or `DOMParser`). Moving the bowl into
  a worker would mean a second, hand-written SVG painter whose pixels differ from today's card.
- Splitting the one `drawImage` into strips (clip or source rect) is not pixel-identical in
  Chromium: photos that cross a strip edge are decoded and filtered per strip.
- Drawing the export SVG one layer at a time (surface, bowl, each floor and wedge, sauces, steam:
  each a standalone SVG with only the defs it uses) onto the same canvas is pixel-identical to the
  one-shot draw in Chromium, and each step costs about 20 to 40 ms at 4x CPU instead of 180 ms.

## Approach

`renderBowlSvgLayers` (svg.ts) returns the export SVG split into its paint-order layers, each a
standalone SVG. `drawSvgLayers` (raster.ts) decodes and draws them one per task, yielding between
layers. `renderCard` uses it, then yields again before the text and the encode. `renderBowlSvg`,
`renderCard`'s signature and the card's pixels do not change.

## Steps

- [ ] First commit: the T35b wave, index and Owns rows, and this plan.
- [ ] Red: an export-harness e2e test draws a card's bowl one-shot and in layers and expects equal
      pixels, and a unit test expects `renderBowlSvgLayers` to split the SVG into standalone
      layers (both fail: no such exports).
- [ ] Green: `renderBowlSvgLayers`, `drawSvgLayers`, `renderCard` drawing in steps.
- [ ] Prove the card output unchanged: the story, square and preview cards' bowl regions from
      `renderCard` equal the one-shot draw of `renderBowlSvg` in the same engine.
- [ ] Trace: emulated Pixel 7 (4x CPU) `/s/<code>`, rAF frames and long-animation-frame entries for
      4.5 s after the bowl renders, before and after (method in `docs/launch.md`).
- [ ] Verify: `npm run verify` (initial JS unchanged), `npm run test:e2e`, visual with no baseline
      change.
