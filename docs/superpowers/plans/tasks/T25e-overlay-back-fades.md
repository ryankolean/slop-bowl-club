# T25e: overlay close fades animate again; deflake the first-visit wiggle

Jira: SUMMIT-538. Wave 4, lane motion, depends on T25d and T11c. Owns: the plan's T25e row.

## Steps

- [ ] First commit: the T25e wave, index and Owns rows, and this plan.
- [ ] Red, unit: `tests/unit/overlay-back-motion.test.ts` drives the real history adapter and
      `watchNavigation` together; the app's own `pop()` (Esc, scrim tap, swipe) finishes motion on
      main, a user Back must still finish it (Navigation API and popstate fallback).
- [ ] Red, e2e: `tests/e2e/overlay-close-fade.spec.ts` (chromium and webkit, fake clock installed and
      paused before load) finds the popover and its scrim partway through their close fades mid-fade
      after Esc and after a scrim tap; a real browser Back still finishes them.
- [ ] Green: `src/platform/history.ts` marks its own `history.back()`; `src/motion/navigation.ts`
      skips the traverse it causes and still finishes motion on a user Back or Forward.
- [ ] Flake: `tests/e2e/first-visit.spec.ts` "wiggles the first card once" pauses the fake clock
      before load and moves it only by `runFor` once the page has mounted; root cause named in the PR;
      `--repeat-each=20` on chromium and webkit under parallel load.
- [ ] Verify: `npm run verify`, `npm run test:e2e`, visual with no baseline change.
