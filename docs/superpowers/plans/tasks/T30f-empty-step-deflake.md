# T30f: empty state on the sauce step, Review Focus 4 wording, deterministic build unit tests

Jira: SUMMIT-527. Wave 3, lane builder, depends on T30d. Owns: the plan's T30f row.

## Decisions (from SUMMIT-527, not reopened)

1. Keep the catalog data. Review Focus 4 now says the empty state is proven on a stub catalog and
   `tests/e2e/filters-edge.spec.ts` pins real-catalog behavior.
2. Every step gets the empty state, the sauce step included.
3. The two build unit files become deterministic, not just slower to time out.

## Steps

- [x] First commit: the T30f index and Owns rows, plus the Review Focus 4 text.
- [x] Baseline `npm run verify`: red on exactly the flake this task fixes (`build-interactions` "jumps
      to a step", "moves on with N", `build-page` "composes the builder zones", load average 67).
- [x] Root cause: `/build` is a `React.lazy` route. The first mount in each test file triggers the
      dynamic import, which transforms the whole builder module graph. Under load that takes more
      than `findBy*`'s 1 s default, so whichever test mounts first fails (and the one after it, if
      the import is still running). The fake-timer wiggle tests query the grid synchronously after
      `render`, so they only pass because an earlier test in the file already resolved the lazy
      page: order-dependent.
- [x] Fix: `tests/unit/support/buildPage.ts` imports the Build module and mounts it once in
      `beforeAll` (bounded by the hook timeout, not a 1 s poll), so React's lazy wrapper is resolved
      before any test runs and every mount renders the page synchronously. Both files call it; no
      assertion changes.
- [x] Red: `tests/unit/build-sauce-empty.test.tsx` mocks `src/data/sauces.ts` so every sauce base
      carries sesame, filters "Free of" sesame, opens the sauce step: no `filters-empty` (fails).
- [x] Green: `src/pages/Build.tsx` renders the existing `EmptyStep` in the sauce step when
      `stepOptionCount("sauce", filters)` is 0 and the bowl has no sauce; Clear sets `NO_FILTERS`.
- [x] Prove: 30 runs of both files while 4 other vitest loops run in parallel.
- [x] Verify: `npm run verify`, `npm run test:e2e`. Visual: no fixture shows an empty sauce step on
      the real catalog, so no baseline changes.
