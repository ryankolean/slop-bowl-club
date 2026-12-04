# T37: Build-time renders, storage seeding

Jira: SUMMIT-494. Lane: scripts. Depends on T35 (`renderBowlSvg`) and T31 (`PUT /api/admin/img/:key`).

Owns: `scripts/render/*`, `scripts/seed.mjs`, npm script `seed`, new `scripts/postbuild.d/15-og-default.mjs`, plus new tests and dependencies (scripts only).

## Approach

- The art manifest imports photos with Vite `?url`, so plain Node cannot load `src/art/**`. The renders live in `scripts/render/*.mjs`, written as Vite modules, and plain Node scripts load them through `loadRenders()` (`scripts/render/load.mjs`, Vite's `runnerImport`). Vitest imports them directly.
- `@resvg/resvg-js` rasterizes the SVG. It cannot decode WebP, so each placeholder WebP is decoded with `@jsquash/webp` and re-encoded as PNG (a small zlib encoder) before it is inlined as a data URI, the same data-URI path as the browser export.
- Text is SVG `<text>`; line wrapping measures each candidate with resvg's own `getBBox`, so it uses the fonts resvg will draw with.
- JPEG via `@jsquash/jpeg` (mozjpeg) at quality 80, stepping down once per try while over the 200 KB `PREVIEW.maxBytes` cap.
- Seed: after the Worker deploy, wait until `/api/health` reports the local `ART_VERSION`, then `PUT /api/admin/img/<key>` the 12 archetype previews (`DENY_KEYS`) and the 8 fallbacks (`fallbackKey`), with `x-admin-key` from `SBC_ADMIN_KEY`. Retries 5xx and network errors; any other failure fails the deploy job.

## Steps

- [x] Baseline `npm run verify` (green; local timeouts only under machine load, passing alone).
- [x] Failing tests first: `tests/unit/render-og.test.ts` (1200x630 JPEG under 200 KB for every archetype, fallbacks, default PNG, text drawn, PNG encoder), `tests/unit/seed.test.ts` (mocked fetch: keys, header, health wait, retries, failure).
- [x] `scripts/render/{images,wasm,text,raster,card,og,seed,load}.mjs` with `.d.mts` types for the TypeScript tests (and T41).
- [x] `scripts/seed.mjs` and npm script `seed`.
- [x] `scripts/postbuild.d/15-og-default.mjs` writes `dist/og-default.png`.
- [x] Verify: `npm run verify`, `npm run test:e2e`, `npm run build` and a 1200x630 check of `dist/og-default.png`.
