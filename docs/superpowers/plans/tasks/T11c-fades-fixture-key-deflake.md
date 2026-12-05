# T11c: overlay fades in the registry, fixture App keyed, rapid-taps deflake

Jira: SUMMIT-536. Lane quality, wave 4, after T11b and T18a.

## Steps

- [x] Plan rows (index, wave, Owns with edit scopes) as the first commit.
- [x] Red: `tests/unit/overlay-fades-registry.test.tsx` (popover close fade, scrim fade in and out end under `finishAll()`).
- [x] Red: `tests/unit/fixture-app-remount.test.tsx` (w02 to w03 without a reload shows w03's step and pick).
- [x] Green: Popover close fade and Scrim fades become timelines passed to `play`; timing and easing unchanged.
- [x] Green: `<App key={`${fixture.id}:${artMode}`}>` in `FixtureRoute`; ready and art-mode logic unchanged.
- [x] Reproduce the rapid-taps flakes under parallel load and name each root cause.
- [x] Deflake `tests/e2e/rapid-taps.spec.ts` by waiting on page state (photo loads, fetches), no assertion loosened, no timeout raised.
- [x] Prove: `--repeat-each=20` on chromium and webkit with other loops running.
- [x] `npm run verify`, `npm run test:e2e`, visual green with no baseline change.

## Root causes

1. Legend case (and any case that compares to the reference bowl): the pile photo fallback (Review Focus 5, `PILE_FALLBACK_MS` = 300 in `src/art/layers.tsx`) is a timer on Playwright's fake clock, while the photo loads over the real network. `midReplay` jumps the clock 400 ms in one step; when the runner is slow the photo's load event has not arrived yet, so the fallback fires, recolors the pile's shadow and drops its `translate(10 18)` offset. The pile's box then measures 0.460 of the bowl's width instead of 0.4715, and `expectSameBowl` against the reference fails. Fix: the clock advances only once every pile photo on the page has fired load or error.
2. WebKit mid-replay cases: the Reveal warms the image cards 1.2 s (fake) after its intro and fetches each photo once (`src/share/index.ts`, `src/art/export/images.ts`). `reference()` navigates to `/build` while those fetches can still be running; WebKit logs a console error ending "due to access control checks." for each cancelled photo fetch, which trips `expect(errors).toEqual([])`. Fix: `reference()` waits until the page has no fetch in flight before it leaves.
3. "a tab mid-entrance" (found in the 20-repeat proof, 1 in 360): after rice is picked, quinoa sits below the grid's fold at 375 x 812 (card top 805 px, grid bottom 752 px). Its click scrolls the grid past 24 px, which collapses the bowl zone (grid top 391 to 276 px) and moves the card between the press and the release, so the tap is lost and `aria-pressed` stays false. This is the race T30g fixed elsewhere. Fix: `tap()` goes through T30g's `tapCard` helper, which scrolls first and taps once the zone has settled. The clock steps are also gated at most 200 ms apart, so a photo mounted during a long run is waited for before its 300 ms fallback.

Neither is the navigation `finishAll()` (T25d's area): in every failing run the bowl was already in its finished state and stayed there through the settle.
