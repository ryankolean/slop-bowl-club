# T30a: Build page core (SUMMIT-487)

**Owns:** `src/pages/Build.tsx`, new `src/pages/build/*`, `tests/e2e/build.spec.ts`, this plan and new unit tests. Edit scopes: `src/components/Shell/BuilderLayout.{tsx,module.css}` (Reveal mode and desktop side pane, zone ids unchanged), `src/components/Shell/stubs.{tsx,module.css}` (delete the Build stub only), `tests/visual/harness.ts` (fixture `scroll` applies to `[data-testid=grid]`), `src/dev/fixtures/{f01,f02,f03,t01,w02}.ts` (`expect` only) and their baselines.

**Done when:** the page composes BuilderLayout with the Bowl, ProteinMeter, IngredientCards with the legend "?", FilterBar and FiltersSheet, SaucePad plus SauceStation (sheet on phones, side pane at desktop) and the Reveal (`art`, `onOpenLegend`, `onShareAction`, `onShare` opening the ShareSheet stub); mounts ToastHost, OfflineBanner and the polite live region (`liveSummary`, 400 ms debounce); Save to My bowls is wired to the store; `/s/:code` loads the bowl onto the Reveal, an invalid code shows "This bowl hit the floor"; `page-build` and every zone id stay; the full build flow e2e; f02's baseline shows the collapsed 112 px bowl zone.

## Steps

- [x] Orient: AGENTS.md, CLAUDE.md, `.claude/rules/tests.md`, the T30a rows and Ownership rules, SUMMIT-487 and its comments, spec Layout, Steps, Sauce station, Reveal, Interaction details, Sharing and Codec; C5, C9, C10; every component the page composes.
- [x] Baseline `npm run verify` green on the untouched branch.
- [x] Failing tests first:
  - `tests/unit/builder-layout-modes.test.tsx`: Reveal mode drops tabs, step row, action bar and the `tabpanel` role; the side pane replaces the right-hand zones; default render unchanged.
  - `tests/unit/build-live.test.tsx`: the live region announces once, 400 ms after the last change, and rapid changes collapse into one summary.
  - `tests/unit/build-page.test.tsx`: zones and real parts render; ToastHost, OfflineBanner and live region are mounted; the offline flag shows the banner; a valid `/s/` code lands on the shared Reveal; an invalid one shows the floor screen inside `page-build`; Save writes My bowls; Start over offers Undo.
  - `tests/e2e/build.spec.ts`: the full flow from an empty bowl to a saved Reveal and back to Edit; a shared link; a broken link; no sideways scroll at 375.
- [x] BuilderLayout: `reveal` and `pane` props plus their CSS.
- [x] `src/pages/Build.tsx` and `src/pages/build/*`: card grid with roving tab stop and the empty-step state, action bar, live region, shared-code load, floor screen, media hooks.
- [x] Delete the Build stub (a plain placeholder keeps the stubs table complete).
- [x] Harness: apply `scroll` to the grid for app fixtures; f02 comment and `expect` updates for f01 to f03, t01 and w02.
- [x] `npm run verify`, `npm run test:e2e`, UI check at 375, 768 and 1280 on `/build` and the fixtures.
- [x] Push, regenerate baselines in CI, commit only f01, f02, f03, t01 and w02 images.

## Decisions

- Reveal mode renders only the content area across the whole builder: the Reveal brings its own bowl (the Bowl goes in as `art`) and its own two panes at desktop, so the bowl and meter zones are left out instead of drawing the bowl twice.
- The sauce station is open while the shared overlay is `"sauce"` on every size, so the Bowl popover's Edit, Back and Esc behave the same; at desktop (1024 and up) it renders in the side pane, below that as the sheet.
- A shared link dispatches `load` with `reveal: true` (no history entry, per T21), and the master replay runs on the Reveal's bowl; a tap on the Reveal finishes it. Under reduced motion it jumps to the end.
- Surprise me on the Reveal is a no-op until T30b wires `useSurprise`. Card and wedge cross-highlight, shortcuts and the first-visit prompt are T30b's too.
- Remix keeps the address on `/s/:code`; it only leaves the Reveal for the builder.
