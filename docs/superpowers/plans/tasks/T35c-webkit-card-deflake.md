# T35c: layered card pixel test deterministic on WebKit

Jira: SUMMIT-543. Wave 5, lane share, depends on T35b (SUMMIT-542, PR 92).
Owns: the plan's T35c rows, this plan, new test files; edit scopes in `src/art/export/raster.ts`
(T35, T35b) and `tests/e2e/export/harness.js`, `tests/e2e/export-render.spec.ts` (T35, T35b).

## Problem

`tests/e2e/export-render.spec.ts` "draws the story card's bowl in layers with the one-shot draw's
exact pixels" failed on CI WebKit (Linux, pinned Playwright image) in PR 93 run 47470071693
attempt 1 with `differing: 2158` on both tries, then passed on a job rerun. It passes on macOS
WebKit and on Chromium. In the failing run the card comparison (`cardBowlVsOneShot`, line 143)
passed and only `layersVsOneShot` (line 144) failed, so the same two drawing paths gave equal
pixels once and unequal pixels moments later in the same page.

## Steps

- [ ] First commit: the T35c wave, index and Owns rows, and this plan.
- [ ] Find the nondeterminism: a scratch diagnostic test (retries 0) draws the one-shot and the
      layered bowl several times each, in both orders, and each layer alone three times, and logs
      which draws differ, by how much and where, plus the runner CPU. Run it on CI WebKit and
      locally.
- [ ] Red: a test that fails for the found cause.
- [ ] Green: make the draw deterministic in `src/art/export/raster.ts` if the cause is in the
      draw; otherwise allow only measured one-shot-vs-one-shot noise on WebKit, documented in the
      test. Chromium stays exact; the card pixels on Chromium do not change.
- [ ] Remove the scratch diagnostic.
- [ ] Evidence: 30 repeats on CI WebKit (run ids) and locally; `npm run verify`,
      `npm run test:e2e`, visual green.
