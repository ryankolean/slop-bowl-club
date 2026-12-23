# T21c: recover a tab left open across a release

Jira: none yet. Wave 6, lane quality, follows T21b and T42. Owns: the plan's T21c row.

## The bug

Every page is a lazy import of a hashed file. After a deploy the old file is gone and
`not_found_handling: single-page-application` answers its address with index.html, so the import
rejects. With no error boundary React unmounted the whole app: on a production build served by
`wrangler dev`, tapping About with its file removed left `#root` empty at `/about`.

## Decisions

- An error boundary around the routed page, not `vite:preloadError`: that event fires for every
  dynamic import, the video encoder's included. The encoder keeps its own failure panel and Retry.
- One reload at the address already in the address bar, only for a page file that failed to load,
  only while that page is still the one showing, and only when the site answers a `HEAD /`. Offline
  goes straight to the error screen, since a reload there shows the browser's own error page.
- The guard is raw sessionStorage (`sbc:v1:reloaded`), read back after writing. If it cannot be
  kept, or the bowl is only in memory, there is no automatic reload. A page file that loads clears
  it, so the next release in the same tab recovers too.
- There is no service worker, so nothing else serves old files.
- Kept over the reload: the bowl (`sbc:v1:draft`), filters, My bowls and sound. Lost, as in any
  reload: the current step, whether the Reveal was open, servings, a half-mixed sauce and Undo.

## Steps

- [x] First commit: the T21c wave, index and Owns rows.
- [x] Red, e2e: `tests/e2e/stale-tab.spec.ts` against the production build before the change.
- [x] Red, unit: `tests/unit/recovery.test.ts`, `tests/unit/page-boundary.test.tsx`, and the About
      page naming the new key.
- [x] Green: `src/platform/recovery.ts`, `PageBoundary`, `PageError`, `src/router.ts`, `src/App.tsx`,
      `src/pages/About.tsx`.
- [x] Screenshots of the error screen at 375, 768 and 1280, with no sideways scroll at 375.
- [x] Typecheck, lint, unit and contract tests, build and size.
