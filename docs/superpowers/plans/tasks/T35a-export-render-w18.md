# T35a: export-render e2e against the app-harness w18

Jira: [SUMMIT-530](https://ryan-kolean.atlassian.net/browse/SUMMIT-530). Deps: T35, T30e.

## Root cause

`tests/e2e/export-render.spec.ts` "the export copy matches the live w18 bowl's end state" fails on
main (CI run 47387894948) with `root.getScreenCTM` on null. T35 wrote it against w18 in the gallery
harness, where the bowl mounts with the fixture root. T30e moved w18 to `harness: "app"`: the Build
page is lazy, so `data-fixture-ready` turns true before `bowl-svg` exists, and `page.evaluate` (no
auto-wait) finds nothing.

## Steps

- [x] Reproduce locally on port 8794: same TypeError in chromium.
- [x] Fix: after the ready flag, wait for `bowl-svg` and the seeded popover
      (`bowl-popover-chicken-thigh`) before measuring. The comparison is unchanged (full `toEqual`).
- [x] Confirm the export is not wrong: with the wait, the app's w18 geometry (popover open) equals
      the export copy in chromium and webkit, so `src/art/export/*` is untouched.
- [x] `--repeat-each=10` on chromium and webkit.
- [x] `npm run verify`, `npm run test:e2e`.
