# T30c: builder fixtures move into the app, baselines

Jira: SUMMIT-522. Plan row: T30c in `docs/superpowers/plans/2026-12-02-slop-bowl-club-implementation.md`.

Goal: the builder fixtures render through the real Build page (`harness: "app"`) instead of the primitives gallery, new fixtures cover W05, W10, W14, W20 and D04, and every changed baseline is re-rendered in CI and explained.

## Steps

- [x] Baseline `npm run verify` on the untouched branch (green).
- [x] Amend the T30c row first (own commit): the moved fixtures' header comments may change, and `tests/visual/checks.{ts,spec.ts}` get two false-positive fixes (an open modal covering the action bar; the Sauce step's pad read as a 1-column grid), failing cases first.
- [x] Probe each moved fixture in the app at its viewport: list the visible test ids, check overflow and console errors.
- [x] Switch w03, w04, w06, w12 and w17 to `harness: "app"`; update `expect` and header comments.
- [x] New fixtures: w05 (Veggies 4/4), w10 (broken `/s/` link), w14 (desktop builder), w20 (offline banner), d04 (desktop Veggies step).
- [x] Failing first: run the visual layout checks and the affected e2e specs against the new fixtures; fix selectors only where the app's ids differ from the gallery's.
- [x] `npm run verify`, `npm run test:e2e`, visual layout and a11y locally.
- [x] Push, render baselines in `visual-baselines.yml`, commit only the images this task changes, label `visual-change`.
- [x] w06 drift from the T30a baseline run: explained (see PR body).

## Not in this task

- w18 stays in the gallery: the app has no way to open the bowl popover on a given part from a fixture (`Bowl` keeps the selected part in local state, and C9's `Fixture` has no field for it). It needs a `Bowl.tsx` seam, which is a product change outside T30c's edit scopes.
- d01 stays in the gallery: in the app it needs `overlay: "sauce"` (outside the `expect`-only scope), and below 1024 the app renders its state as the w06 sheet, so `sauce-station.spec.ts`'s d01 rows at 375 and 768 (which assert the pane-only `sauce-slot-aromatic` and `sauce-presets-more`) would fail. Making them pass means dropping those rows, which is a test change for the owner to approve, not a selector change.
- Transient states that a fixture cannot seed (W05's limit toast and wobble, W20's loading, no Web Share and toast frames, D04's hover and the shortcut list) are not in the fixtures; the toast and hover flows are covered by the T29, T30a and T30b e2e specs.
