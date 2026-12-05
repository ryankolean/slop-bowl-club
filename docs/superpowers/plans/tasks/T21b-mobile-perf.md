# T21b: lift `/s/` and `/build` mobile Performance clear of 90

Jira: SUMMIT-540. Wave 6, lane quality, follows T47 (finding 2). Owns: the plan's T21b row.

## What the profile says

Baseline on main f8971d4, local Lighthouse 13 mobile (simulated throttling), production build served
by `wrangler dev` on port 8792, three runs each:

- `/` 97, 96, 97. `/build` 84, 84, 85 (LCP 4.4 s, TBT 55 to 89 ms). `/s/` 91, 91, 91 (LCP 3.4 s,
  TBT 111 to 136 ms).
- The LCP element on `/build` and `/s/` is the bowl photo inside the bowl SVG. Lantern's pessimistic
  LCP graph counts every request that finished before the observed LCP. On `/build` the grid's lazy
  card photos (about 500 KB) are requested in the same frame the bowl first lays out, finish before
  the bowl paints, and so count against LCP; four of them also get High priority from Chrome's
  first-images boost and count in the optimistic graph too.
- Route chunks already load in parallel (one hop after `index`), but only once React renders the
  lazy page.
- Main-thread time before the first paint: the share video encoder probe at module load (about 66 ms
  at 4x CPU, `src/share/video/index.ts`, off limits here: T36a owns `src/share/**` right now) and the
  steam timeline's first style read (`src/motion/steam.ts`). GSAP plugin registration costs about
  6 ms at 4x, too small to justify changing the sauce entrance's import contract.

## Steps

- [x] First commit: the T21b wave, index and Owns rows, and this plan.
- [x] Red, unit: `tests/unit/card-art-gate.test.tsx`: a card keeps its photo `hidden` (a hidden lazy
      image never starts loading) until the bowl's art has decoded and two frames have passed, then
      shows it; the cap opens the gate when the bowl art never decodes. `src` stays set throughout,
      so the art-mode tests are untouched.
- [x] Red, unit: `tests/unit/router-preload.test.ts`: loading the router module on `/build` starts the
      Build page chunk before anything renders; on `/` it does not.
- [x] Green: `src/components/IngredientCard/artGate.ts`, the `hidden` gate in `IngredientCard.tsx`
      and `.img[hidden]` in its CSS module; the initial-route preload in `src/router.ts`.
- [x] Measure: three local Lighthouse mobile runs per page on the production build; `npm run size`
      shows the initial JS unchanged.
- [x] Red, unit: `tests/unit/video-probe-timing.test.ts`: the encoder probe does not run at module
      load, only after the first frame and an idle slot (coordinator decision on PR 93).
- [x] Green: `src/share/video/index.ts` schedules the probe after the first frame, then idle time.
- [x] Red, unit: `tests/unit/popover-resize.test.tsx`: a popover whose panel grows while open is placed
      again, anchored and centered on its control; its ResizeObserver stops on close and unmount.
      CI visual `w20-share-desktop` showed the share popover placed for its size before Save video
      appeared (the probe now answers after the popover opens at mount).
- [x] Green: `src/components/Popover/Popover.tsx` re-runs `place()` on panel resize while open
      (coordinator decision on PR 93, edit scope T21a, T11b, T11c).
- [x] Verify: `npm run verify`, `npm run test:e2e`, `npm run test:visual` with no baseline change.

## Result

Same setup, rebased on ae03f08, three runs each: `/` 96, 96, 96; `/build` 93, 94, 94 (LCP 3.1 s);
`/s/` 91, 93, 92 (median 92). `/s/` has no grid, so the art gate does not help it; its remaining
cost is main-thread time before the Reveal paints. Tried and dropped: deferring the steam
timeline's first style read only moved the forced style recalculation to the next layout effect
(ProteinMeter), with no score change. Patching the built Build chunk to skip the encoder probe gave
`/s/` 93, 93, 93 on main and 93, 85, 93 with this branch, so the probe (deferred until after first
paint, in `src/share/video/index.ts`) is the next fix; it was outside this task's Owns.

Coordinator decision on PR 93: the probe deferral landed here, with an edit scope on
`src/share/video/index.ts` (T45). Same setup, merged with main 6f5ca0d, three runs each: `/` 97, 97,
96 (median 97); `/build` 94, 94, 95 (median 94); `/s/` 93, 93, 93 (median 93, TBT 26 to 31 ms).
