# T11b: popover fade in the motion registry, fixture ready reset, harness networkidle

Jira: [SUMMIT-534](https://ryan-kolean.atlassian.net/browse/SUMMIT-534). Deps: T11a. Follow-ups
reported by T11a (SUMMIT-531, PR 79).

## 1. Popover open fade (T21a's `src/components/Popover/Popover.tsx`)

The open fade was a bare `gsap.fromTo`, so `finishAll()` (C7) never reached it and a fixture could
be captured mid-fade. It now runs as a one-tween timeline handed to the registry's `play` under the
key `popover-<id>`, the way cards, the meter and the reveal register. Duration, easing, start and
end values and the close fade are unchanged.

## 2. Fixture ready reset (`src/dev/FixtureRoute.tsx`)

`ready` was a boolean that stayed true when the fixture id changed without a reload. The route now
remembers the id it shows and, when the id prop differs, drops `ready` during render (React's
"adjust state on a prop change" pattern), so no commit shows the old id's settle. An id switched
away from and back before the other settled has to settle again (found by the local review).

## 3. Harness `networkidle` (`tests/visual/harness.ts`)

After T11a the flag waits for the lazy page, so the wait looked redundant. Kept: with it removed,
CI visual failed w09 at 1280 ("share-outputs-square is not visible", "share-outputs-preview is not
visible"). W09 is a primitives-gallery fixture whose share cards T36 renders through the export
after mount, async work the ready flag does not track, and `networkidle` covers it. The file is
unchanged from main.

## Steps

- [x] Failing tests first: `tests/unit/popover-motion.test.tsx` (`finishAll()` leaves the panel at
      opacity 1) and `tests/unit/fixture-ready-reset.test.tsx` (the flag reads false right after an
      id switch, then true; and after A to B to A before B settles). Both fail on main.
- [x] Register the open fade; reset the flag per id.
- [x] Remove `networkidle`, push, read CI visual: w09 failed, so the wait is restored.
- [x] No visual baseline changes.
- [x] `npm run verify`, `npm run test:e2e`, visual.
