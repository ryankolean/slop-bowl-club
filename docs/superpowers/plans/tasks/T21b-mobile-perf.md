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
- [ ] Red, unit: `tests/unit/card-art-gate.test.tsx`: a card keeps its photo `hidden` (a hidden lazy
      image never starts loading) until the bowl's art has decoded and two frames have passed, then
      shows it; the cap opens the gate when the bowl art never decodes. `src` stays set throughout,
      so the art-mode tests are untouched.
- [ ] Red, unit: `tests/unit/router-preload.test.ts`: loading the router module on `/build` starts the
      Build page chunk before anything renders; on `/` it does not.
- [ ] Green: `src/components/IngredientCard/artGate.ts`, the `hidden` gate in `IngredientCard.tsx`
      and `.img[hidden]` in its CSS module; the initial-route preload in `src/router.ts`.
- [ ] Measure: three local Lighthouse mobile runs per page on the production build; `npm run size`
      shows the initial JS unchanged.
- [ ] Verify: `npm run verify`, `npm run test:e2e`, `npm run test:visual` with no baseline change.
