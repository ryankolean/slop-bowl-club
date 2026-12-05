# T35c: layered card pixel test deterministic on WebKit

Jira: SUMMIT-543. Wave 5, lane share, depends on T35b (SUMMIT-542, PR 92).
Owns: the plan's T35c rows, this plan, new test files; edit scopes in `src/art/export/raster.ts`
(T35, T35b), `src/art/export/card.ts` (T35, T35b; added once the cause was found) and
`tests/e2e/export/harness.js`, `tests/e2e/export-render.spec.ts` (T35, T35b).

## Problem

`tests/e2e/export-render.spec.ts` "draws the story card's bowl in layers with the one-shot draw's
exact pixels" failed on CI WebKit (Linux, pinned Playwright image) in PR 93 run 47470071693
attempt 1 with `differing: 2158` on both tries, then passed on a job rerun. It passes on macOS
WebKit and on Chromium. In the failing run the card comparison (`cardBowlVsOneShot`, line 143)
passed and only `layersVsOneShot` (line 144) failed, so the same two drawing paths gave equal
pixels once and unequal pixels moments later in the same page.

## Findings

A scratch diagnostic (PR 94, removed before review) drew the bowl one-shot and in layers 8 to 10
times each in both orders, and each of the 13 layers alone 6 to 10 times, on new canvases:

- Neither path is the culprit on its own: on WebKit both the one-shot and the layered draw
  sometimes differ from earlier draws of the same SVG in the same page (1 to 4465 bytes, at most 1
  or 2 levels in a bowl draw; up to 255 at piece edges when a layer is drawn alone on a clear
  canvas). The variants are discrete and recur (the same counts and boxes come back), and a
  layer's draws switch from one variant to the other partway through a series and stay there.
  CI run 47471566921 (AMD EPYC 7763) showed the first square draw after the story draws differing
  by 457 bytes from every later one. Chromium never varied.
- Not image decode timing: waiting 700 ms before each draw still varied, and `img.decode()` has
  already resolved before every draw.
- Not WebKit's image interpolation quality heuristics: `image-rendering="optimizeQuality"` on
  every `<image>` still varied.
- The destination canvas: with `getContext("2d", { willReadFrequently: true })` (a canvas kept in
  memory, never GPU backed) every draw in every mode was identical, locally and on CI. WebKit backs
  a new canvas with the GPU or not depending on what else is alive, and the two rasterize the same
  SVG slightly differently.

## Approach

`exportCanvas(w, h)` in `raster.ts` creates every export canvas with `willReadFrequently: true`,
and `renderCard` uses it. Chromium already draws these canvases in memory: its story, square and
preview card pixels (and PNG and JPEG bytes) are unchanged, by pixel hash, locally and on CI. The
harness draws its references on export canvases too. Chromium and WebKit comparisons stay exact.

## Steps

- [x] First commit: the T35c wave, index and Owns rows, and this plan.
- [x] Find the nondeterminism (Findings above), on CI WebKit and locally.
- [x] Red: "draws each layer of the story card's bowl to the same pixels every time" fails 3 of 5
      repeats on WebKit with GPU-backable canvases (`willReadFrequently: false`).
- [x] Green: `exportCanvas` in `raster.ts`, used by `renderCard` and the harness. Chromium card
      pixels unchanged.
- [x] Remove the scratch diagnostic.
- [x] Evidence: 30 repeats on CI WebKit (run ids in the PR) and locally; `npm run verify`,
      `npm run test:e2e`, visual green.
