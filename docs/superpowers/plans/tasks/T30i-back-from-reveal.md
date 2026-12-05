# T30i: deflake "Back from the Reveal returns to the builder"

Jira: SUMMIT-544. Wave 3, lane quality, depends on T30g. Owns: the plan's T30i rows, this file and
the `pick` helper in `tests/e2e/build.spec.ts` (edit scope, T30a merged).

## Rules

1. Fix the cause with a real wait on app state. No sleeps, no raised timeouts, no assertion removed.
2. App bug: failing test first, then the app fix. Test race: fix the test.

## Steps

- [ ] First commit: the T30i wave, index and Owns rows, and this plan.
- [ ] Read the failure: CI runs 47472516115 and 47474716585 log and the Playwright trace.
- [ ] Reproduce on main: `build.spec.ts:68` `--repeat-each=30 --workers=4` on chromium and webkit
      with CPU load.
- [ ] Name the root cause.
- [ ] Fix (test or app, per rule 2).
- [ ] Prove: the same command passes 60 of 60 under load.
- [ ] Verify: `npm run verify`, `npm run test:e2e`, visual in CI.
