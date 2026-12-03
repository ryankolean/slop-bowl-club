# T21a: Sheet, Popover, Scrim primitives and history adapter (SUMMIT-472)

Branch `t21a-primitives`. Contracts: [C9](../../../factory/contracts.md#c9-ui-component-props-and-fixtures-task-t11) (shared primitives, fixtures), [C10](../../../factory/contracts.md#c10-platform-adapters-task-t12) (`HistoryAdapter`). Consumes T17's `useOverlay` (`src/state/ui.ts`).

**Goal:** the shared overlay primitives every sheet and popover in the app is built on, and the real browser history adapter, so Back closes the top overlay first (spec, Navigation and history; Gestures; Focus management; Reduced motion; W21).

**Done when:** focus trap with focus return on close; dragging past 30% or a flick closes a sheet; scrim click, Esc and swipe all call `history.pop()`; Back closes the top overlay first; fixture `primitives-sheet` with `harness: "primitives"` works.

## Steps

- [x] **Step 1:** baseline `npm run verify` on the untouched branch (green).
- [x] **Step 2:** failing tests first:
  - `tests/unit/history.test.ts`: `push` adds a `pushState` entry; `pop` calls `history.back()` only when the top entry is ours and never calls `onPop`; a browser Back (popstate) calls only the top entry's `onPop`; `replaceStep` keeps our entry marker; no window means memory only.
  - `tests/unit/primitives.test.tsx`: Sheet and Popover trap Tab, focus the first control and return focus on close; scrim click, Esc, a drag past 30% and a flick each close through `useOverlay` and `history.back()`; a short slow drag snaps back; Back (popstate) closes the open sheet; reduced motion fades without sliding.
  - `tests/e2e/primitives-sheet.spec.ts`: `/dev/fixture/primitives-sheet` opens the sheet; Esc and browser Back close it; no sideways scroll at 375, 768 and 1280.
- [x] **Step 3:** `src/platform/history.ts` (pushState, popstate, replaceState; delete `__STUB__`).
- [x] **Step 4:** `src/components/Scrim/`, `src/components/Sheet/` (with the shared `useModal` focus trap), `src/components/Popover/`.
- [x] **Step 5:** gallery entries `*.harness.tsx` and fixture `src/dev/fixtures/primitives-sheet.ts`.
- [x] **Step 6:** `npm run verify`, `npm run test:e2e`.
- [x] **Step 7:** commit and open the PR with evidence.

## Decisions

- **Controlled props.** `Sheet` and `Popover` take `open` and `onClose`, like `LegendProps` and `ShareSheetProps`. Callers pass `onClose={() => setOverlay(null)}` from `useOverlay`, which is what calls `history.pop()`. The gallery demos and the unit tests wire them exactly that way.
- **Props live with the components.** `src/contracts/ui.ts` has no Sheet, Popover or Scrim types and is a contract file, so the prop types are exported from each component's `index.ts`.
- **History entries carry a per-page session token** so entries left over from before a reload never match live ones. `pop()` counts the `popstate` it causes and swallows it, so `onPop` runs only on a real Back.
- **Thresholds** from W21: close when released past 30% of the sheet height or flicked down faster than 0.5 px/ms.
- **Motion:** slide in and out on `yPercent` and the drag on `y` (transform only), 250 ms (`MOTION.flip`). Under reduced motion (the media query, or `data-reduced-motion` that the fixture route sets) both become a 150 ms opacity fade; the drag still follows the finger since it is direct manipulation.
- **Fixture file:** C9 assigns a fixture to the task that builds the screen, so `src/dev/fixtures/primitives-sheet.ts` is new and owned here. `FixtureRoute` does not pass `overlay` to the primitives harness, so the Sheet demo opens itself when the path is `/dev/fixture/primitives-sheet`.
- **No visual baselines** in this PR: Docker is unavailable for the pinned image. Behavior is covered by Vitest and Playwright e2e instead.
