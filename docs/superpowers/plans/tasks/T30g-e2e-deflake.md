# T30g: deterministic shortcuts, filters-edge and sauce pane e2e

Jira: SUMMIT-528. Wave 3, lane builder, depends on T30e. Owns: the plan's T30g row.

## Decisions (from SUMMIT-528, not reopened)

1. The desktop sauce pane (d01) scrolls to its Sweet and Aromatics rows at 1280 x 800. Accepted as
   is and recorded in the T30e row note.
2. Fix causes (wait on app state), never weaken an assertion, never only raise a timeout.

## Steps

- [x] First commit: the T30g index and Owns rows, T30c's Done-when pointing at T30e, the T30e note.
- [x] Reproduce: `--repeat-each=60` with 6 to 10 workers while 3 vitest loops run. `filters-edge`
      failed on `card-tofu-body` `aria-pressed` (as in CI runs 47381004138 and 47385763692),
      `shortcuts` on the Reveal after R (3 of 60 chromium runs, as in CI run 47379789817), each
      with tofu missing from the bowl.
- [x] Root cause (both): tofu is below the fold at 375. Playwright scrolls the grid to it, the grid
      passes 24 px, and the bowl zone collapses from 28dvh to 112 px one scroll event and one React
      render later. The click can pass the stability check before the collapse and land where tofu
      was. Not an app bug: a person scrolls, sees the collapse, then taps.
- [x] Fix: `tests/e2e/support/cards.ts` `tapCard` scrolls the card into view, waits until the bowl
      zone matches the grid's scroll (`data-zone="scrolled"` exactly when `scrollTop > 24`), then
      taps. `filters-edge` `pick` and the `shortcuts` card taps use it; shortcuts also checks tofu's
      `aria-pressed`.
- [x] d01 root cause (app): at 1280 x 800 the page overflowed by 56 px. The station's visually
      hidden text (`.sr`, `position: absolute`) had no positioned ancestor inside the pane, so the
      page was its containing block and the spans below the pane's fold extended the page. A scroll
      into view could then move the page too: the pane test's `window.scrollY` read 45 on webkit
      under load. Red first: the pane test now checks the d01 page has no vertical overflow
      (received 56 on both engines). Fix: `.station { position: relative }`.
- [x] d01 test: `data-fixture-ready` turns true 230 to 390 ms before the lazy Build page mounts the
      pane, so the d01 tests wait for the pane, its seeded sriracha chip and the commit bar, and
      check the first heat chip took before the second. The chips sit clear of the sticky bar and
      the toast (probe), so no other click race remains.
- [x] d01 pane test: under load, Playwright's `scrollIntoViewIfNeeded` on the Aromatics row hung
      for the rest of the 30 s budget in 2 of 40 chromium runs, with the page drawing no frame from
      just before the call (trace screencast). 250 standalone probe runs did not hang. The test now
      scrolls each row with the DOM's `scrollIntoView({ block: "nearest" })`, as keyboard focus
      would, and keeps `toBeInViewport`, the no-overflow check and `scrollY` 0: 120 of 120 then.
- [x] Leftovers: the w18 mapping in `Bowl.harness.tsx`, the d01 mapping and pane branch in
      `SauceStation.harness.tsx`, and the harness-only unit case for d01.
- [x] Prove: the five target tests `--repeat-each=20` on chromium and webkit with 3 vitest loops
      running (load average 71 to 100): 200 passed.
- [x] Verify after merging main: `npm run verify`; the e2e suite on both engines, 254 passed; the
      five target tests x 20 again under load, 200 passed.
