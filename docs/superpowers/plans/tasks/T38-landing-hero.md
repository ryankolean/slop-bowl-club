# T38: Landing and hero self-build

Jira: [SUMMIT-495](https://ryan-kolean.atlassian.net/browse/SUMMIT-495). Owns `src/pages/Landing.tsx` and `src/components/Hero/`, plus new tests, fixtures w01 and d03 and their baselines.

Spec: Goals 10 (landing moment), Layout (About in the landing footer), Interruptibility (tap-to-skip on the landing), Reduced motion, Performance budget (LCP). Wireframes W01, D03.

## Done when

- The hero is not the LCP element: the headline and buttons paint first; the hero bowl starts hidden and fades in after first paint.
- Skip: a Skip button and taps on empty landing space finish the build; never the buttons or links.
- Reduced motion: the hero shows the finished bowl (fade only, no Skip).
- Links to the 12 archetype pages (`/bowls/<slug>` from `ARCHETYPES`) and an About link in the footer.
- Keeps `data-testid="page-landing"`.
- Fixtures w01 (375) and d03 (1280) with CI-rendered baselines.

## Steps

- [x] Baseline `npm run verify` (two Build page unit tests timed out on a cold first run and passed on rerun; see PR notes).
- [x] Failing unit tests: `tests/unit/landing.test.tsx` (links, My bowls only with saved bowls, Surprise me lands on the Reveal, Skip and tap-to-skip, reduced motion finished with no Skip, hero archetype seeded and stable).
- [x] `src/components/Hero/` (`Hero.tsx`, `pick.ts`, `Hero.module.css`, `index.ts`): a decorative bowl drawn with the C6 layer ids, built by `masterReplay` after first paint, about 3 s, fading in from hidden so it never becomes the LCP element.
- [x] `src/pages/Landing.tsx` and `Landing.module.css`: W01 phone stack, D03 two columns at 1024 and up.
- [x] Failing e2e `tests/e2e/landing.spec.ts`: the LCP element sits outside the hero; Skip finishes; reduced motion shows the finished bowl; no horizontal scroll at 375.
- [x] Fixtures `src/dev/fixtures/{w01,d03}.ts`; baselines from `npm run test:visual:update`.
- [x] Verify: `npm run verify`, `npm run test:e2e`, visual, Lighthouse, UI at 375 / 768 / 1280.
