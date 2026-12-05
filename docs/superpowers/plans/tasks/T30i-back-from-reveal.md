# T30i: deflake "Back from the Reveal returns to the builder"

Jira: SUMMIT-544. Wave 3, lane quality, depends on T30g. Owns: the plan's T30i rows, this file and
the `pick` helper in `tests/e2e/build.spec.ts` (edit scope, T30a merged).

## Rules

1. Fix the cause with a real wait on app state. No sleeps, no raised timeouts, no assertion removed.
2. App bug: failing test first, then the app fix. Test race: fix the test.

## Steps

- [x] First commit: the T30i wave, index and Owns rows, and this plan.
- [x] Read the failure: both CI runs (47472516115, 47474716585) fail the same way, on chromium:
      the first `pick(quinoa)` times out on `aria-pressed="true"` (received "false"). No
      navigation or Back was involved: the test never reached the Reveal.
- [x] Reproduce on main: `build.spec.ts:68` `--repeat-each=30 --workers=4` on chromium and webkit
      with 6 spinning CPU threads (load average 16): 2 of 60 failed, both chromium, one on
      `pick(quinoa)` and one on `pick(tofu)`, both `aria-pressed` "false".
- [x] Root cause (test race, the T30g one): at 375 x 812 quinoa and tofu sit below the fold.
      `pick` used a bare `click()`, so Playwright scrolled the grid past 24 px and clicked; the
      bowl zone collapses one scroll event and one render later, moving every card up mid-click.
      The CI trace shows it: the click point (275, 620) is chosen with quinoa's box at y 561 to
      679, the screencast frame 15 ms later shows the collapsed zone with quinoa at about y 340 to
      520, and after the click quinoa holds the roving `tabindex="0"` (the mousedown focused it)
      while `aria-pressed` stays "false" (the mouseup landed on another card, so no click event
      reached quinoa). Not an app bug: a person scrolls, sees the collapse, then taps.
- [x] Fix: `pick` taps through T30g's `tapCard` (scroll into view, wait until the bowl zone
      matches the grid's scroll, then tap) and keeps its `aria-pressed` check.
- [x] Prove: the same command under the same load (load average 30 to 56) passes 60 of 60 twice
      (120 of 120); the whole `build.spec.ts` `--repeat-each=10 --workers=4` on both engines under
      load: 100 of 100.
- [x] Verify: `npm run verify` green; `npm run test:e2e` 334 passed; CI e2e and visual on the PR.
