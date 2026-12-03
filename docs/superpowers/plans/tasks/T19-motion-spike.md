# T19: Art and motion spike on emulated phones

Jira: SUMMIT-469. Contracts consumed: [C6](../../../factory/contracts.md#c6-art-manifest-placement-and-export-task-t10-implemented-by-t18-t24-t35-t44a-to-t44d), [C7](../../../factory/contracts.md#c7-motion-task-t10-implemented-by-t25-t19-is-a-throwaway-spike). Branch: `t19-motion-spike`.

Owns: `docs/spikes/motion.md`, `spikes/motion/*` (throwaway, deleted after the findings merge), this plan.

Scope change (owner, 2026-12-03, PR 51): T19 no longer depends on T18. Real art moved to Wave 6, so the spike measures the placeholder art in `src/art/placeholders/` (640x640 WebP, `placeholder: true`). Decode and memory numbers must be re-measured on real kits in T47.

## Shape decisions

- Same pattern as the T20 video spike: `spikes/motion/page.html` (the scene and the measurements) and `spikes/motion/run.mjs` (a tiny static server plus Playwright driving each profile). Nothing in `src/` imports them, and they pass the repo lint as plain `.mjs` and `.html`.
- The scene follows C6: `viewBox="0 0 1000 1000"`, `data-layer` ids (`surface`, `bowl`, `floor-0`, `floor-1`, `wedge-<n>`, `sauce-0`, `sauce-1`, `steam`), wedges between radius 150 and 400, clockwise from 12 o'clock. Worst case: 2 bases, 6 wedges at Extra (10 pieces each, the C6 `pieceCount` max), 2 glossy sauces (3 strokes each).
- Pieces are drawn from one decoded atlas per ingredient. A placeholder photo stands in for the atlas, cut into 4 frames. Two piece encodings are compared for node count: `use` (one `<use>` per piece pointing at a shared `<symbol>` per frame) and `nested` (a `<g>` with a nested `<svg>` viewport and its `<image>` per piece).
- GSAP 3.15.1 (Flip, DrawSVG) is served from `node_modules`, the version the app ships.
- Profiles (D14): `Pixel 7` Chromium at 1x and CDP 4x, `iPhone 13` WebKit at 1x and a 4x busy-wait stand-in (WebKit has no CPU throttling). A `Pixel 7` busy-wait run calibrates the stand-in against CDP.

## Steps

- [x] Baseline `npm run verify` on the untouched branch (green).
- [x] Write `spikes/motion/page.html`: scene builder, decode timing, node count, Flip 5 to 6 wedges, goo on and off during a pick, goo fade-in, a 4 s full replay stand-in.
- [x] Write `spikes/motion/run.mjs`: serve, launch each profile, fresh context per run, CDP throttling and metrics, process RSS, write `results.json`.
- [x] Run 3 runs per profile and record medians in `docs/spikes/motion.md`.
- [x] Confirm or propose changes to the C6 and C7 caps, with evidence.
- [x] `npm run verify` green; PR with the Contract section filled.
