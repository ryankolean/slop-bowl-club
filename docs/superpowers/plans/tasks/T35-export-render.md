# T35 Export render: task plan

Jira: SUMMIT-492. Spec: Sharing > Export render, Image cards. Contract: C6 (`renderBowlSvg`, `renderCard`, layer ids).

**Goal:** one export mechanism that turns a bowl into pixels: a pure SVG string of the bowl's end state (Node and browser), a hidden DOM copy of it that the master replay can seek (T45), and image cards rasterized from it (T36).

**Owns:** `src/art/export/*`; edit scope `src/art/{layers.tsx,sauce.tsx}` (pure helpers moved to new `src/art/geometry.ts`, re-exported, no output change).

## Files

- `src/art/geometry.ts`: wedge, floor, pile, piece and sauce geometry, moved out of the JSX files unchanged.
- `src/art/export/svg.ts`: `renderBowlSvg`, `bowlImageSrcs`. Pure, no DOM, no React.
- `src/art/export/images.ts`: `inlineImages(srcs)` fetches each asset once (HTTP cache) and keeps data URIs in memory.
- `src/art/export/dom.ts`: `mountExportBowl(svg)`: the hidden, `aria-hidden` export copy for video seeking.
- `src/art/export/raster.ts`: `drawSvg` (Blob URL, `Image.decode()`, `drawImage`) and `canvasBlob`.
- `src/art/export/card.ts`: `renderCard(kind, bowl, derived)`: story 1080x1920 PNG, square 1080x1080 PNG, preview 1200x630 JPEG.

## Steps

- [x] Move the pure helpers to `geometry.ts`; T24's bowl, placement, motion and art tests pass unedited.
- [x] Failing test `tests/unit/export-svg.test.ts` (Node environment): layer order and ids, `data-item` and `data-portion`, data-URI mode leaves no external `href`, a missing image throws, output is deterministic, empty bowl.
- [x] Implement `svg.ts` until green.
- [x] Failing test `tests/unit/export-dom.test.tsx`: the live Bowl after `finishAll()` and the export copy agree layer by layer (piles, shadows, pieces, sauce strokes), with an atlas kit mocked in so pieces are covered; the master replay runs on the copy.
- [x] Implement `dom.ts` until green.
- [x] Failing e2e `tests/e2e/export-render.spec.ts` (own Vite dev server, harness page): story, square and preview Blobs have the right type and size; story renders in 2 s or less; data-URI photos paint while plain `href` photos do not; the export copy's replay end state equals its static state; the live w18 bowl and its export copy have the same geometry.
- [x] Implement `images.ts`, `raster.ts`, `card.ts` until green.
- [x] `npm run verify`, `npm run test:e2e`, `/code-review`.
