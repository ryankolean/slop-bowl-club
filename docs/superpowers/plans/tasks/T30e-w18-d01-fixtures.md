# T30e: w18 and d01 render through the app

Jira: SUMMIT-526. Plan row: T30e in `docs/superpowers/plans/2026-12-02-slop-bowl-club-implementation.md`.

Goal: the two builder fixtures T30c left in the gallery (w18, the bowl popover open on a chosen part; d01, the desktop sauce pane) render through the real Build page, and `tests/e2e/sauce-station.spec.ts` proves the station is a sheet at 375 and 768 and the pane at 1280.

## Design

- **w18, no contract change.** C9 already lets a fixture seed `overlay: "popover"`, but the Bowl only opens its popover when a part is chosen, and that choice lives in Bowl's local state. While the popover overlay is open with no part chosen, the Bowl now opens it on its first wedge (else its base; proteins come first, so w18 opens on chicken thigh). In the app this happens only when the overlay was opened from outside: a fixture seeds it. Without it the overlay would be open, showing nothing and holding the builder's shortcuts. No new prop, no `Fixture` field, no `Build.tsx` edit.
- **d01.** `overlay: "sauce"` at 1280, `harness: "app"`. The app shows the w06 sheet below 1024, so d01's e2e rows run at 1280 only; w06 keeps the sheet rows at 375 and 768. In the app's half-width pane at 1280 x 800 the Sweet and Aromatics rows sit below the pane's fold (the pane scrolls), so d01's `expect` lists what is in view and the pane e2e scrolls each of the five rows into view. Whether the pane should fit all five rows (wireframe D01 shows them) is an owner call outside T30e.

## Steps

- [x] Baseline `npm run verify` on the untouched branch (green; one known load-timeout flake in `build-interactions` passed on rerun).
- [x] Plan rows first (own commit).
- [x] Failing first: a unit test that a Bowl mounted with the popover overlay open shows the first wedge's popover; sauce-station rows that assert `sheet-sauce` and the dialog at 768, and the pane (no sheet) at 1280 for d01; switch w18 and d01 to `harness: "app"` and watch `bowl.spec.ts`, `bowl-no-flash.spec.ts` and the visual layout checks.
- [x] Bowl.tsx: the uncontrolled selection falls back to the first part while the popover overlay is open with none chosen.
- [x] Fixtures: `harness: "app"`, d01 `overlay: "sauce"`, `expect`, header comments.
- [x] Fix the outdated header and "gallery" comments in `sauce-station.spec.ts`.
- [x] `npm run verify`, `npm run test:e2e`, visual layout and a11y locally.
- [ ] Push, render baselines in `visual-baselines.yml`, commit `w18-375.png` and `d01-1280.png`, label `visual-change`.
