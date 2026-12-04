# T11a: fixture ready flag waits for the page to mount

Jira: [SUMMIT-531](https://ryan-kolean.atlassian.net/browse/SUMMIT-531). Deps: T11, T35a.

## Root cause

`src/dev/FixtureRoute.tsx` flips `data-fixture-ready` once `finishAll()` has run and fonts have
loaded. An app-harness fixture renders the routed page through `React.lazy` (C9 routes), so the
flag can flip while the page's chunk is still loading and the content area is empty. A spec that
reads the DOM with `page.evaluate` right after the flag sees no page (T35a hit this on w18).

## Mechanism

Every page module keeps `data-testid="page-<id>"` on its root (Ownership rule 7). For an
app-harness fixture, the route resolves the fixture's route to its page id (`matchRoute`) and
watches its own wrapper with a `MutationObserver` until `page-<id>` is in the DOM, which means the
lazy page has resolved and committed. A `MessageChannel` message then lets React run the page's
passive effects (a message, not a timer, so a spec's fake clock cannot hold it). Only then does it
run `finishAll()` and await fonts, and the flag flips in a later commit. The primitives harness has no lazy page and keeps today's path. No page file and no
contract changes.

## Steps

- [x] Failing test first: `tests/e2e/fixture-ready.spec.ts` records, in the same task as the
      attribute flips, whether the page root (and, on w18, the bowl) is in the DOM, on w18 and w11.
      A unit test does the same in jsdom for w11. Both fail on main.
- [x] Fix `FixtureRoute.tsx` as above. The w02 test in `tests/unit/fixture-route.test.tsx` now
      waits for the flag, since the lazy page gates it (edit scope added in the first commit).
- [x] Every flag consumer still passes: `tests/visual/harness.ts`, the e2e specs, a11y.
- [x] No visual baseline changes.
- [x] `npm run verify`, `npm run test:e2e`, visual.
