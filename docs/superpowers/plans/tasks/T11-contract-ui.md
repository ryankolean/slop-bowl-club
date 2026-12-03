# T11: Contracts C8, C9 and C12: tokens, UI props, fixtures (SUMMIT-461)

Branch `t11-contract-ui`. Contracts: [C8, C9, C12](../../../factory/contracts.md#c8-design-tokens-task-t11).

**Goal:** frozen token names (`src/styles/tokens.{css,ts}`), prop types for every component (`src/contracts/ui.ts`), the dev fixture route `/dev/fixture/:id` that mounts the real app through `App(props)`, fixtures for the Wave 1 screens, and the share stubs for T36.

**Done when:** fixture files exist for the Wave 1 screens; `/dev/fixture/w02` renders the placeholder shell through `App(props)`; the fixture route is absent from the prod `dist/`.

## Steps

- [x] **Step 1:** baseline `npm run verify` on the untouched branch (green).
- [x] **Step 2:** failing tests first:
  - `tests/contract/fixtures.test.ts`: every fixture file default-exports a valid `Fixture` whose id is its file name; `w02` and `primitives` exist; `matchDevRoute` accepts `/dev/fixture/<id>` and rejects everything else; `tokens.css` declares exactly the variables `tokens.ts` derives, with the C8 names and spec values; key color pairs meet 4.5:1; the share stubs export the C9 entry points.
  - `tests/unit/fixture-route.test.tsx`: `FixtureRoute` mounts `App` with the fixture props and marks itself ready; an unknown id shows a not-found message; the primitives harness renders.
  - `tests/e2e/fixture-route.spec.ts`: `/dev/fixture/w02` shows the shell at 375, 768 and 1280 with no horizontal scroll and no console errors.
- [x] **Step 3:** `src/styles/tokens.ts` (structured values plus `cssVars()`), `src/styles/tokens.css`.
- [x] **Step 4:** `src/contracts/ui.ts`.
- [x] **Step 5:** `src/dev/routes.ts`, `src/dev/FixtureRoute.tsx`, `src/dev/PrimitivesHarness.tsx`, `src/dev/fixtures/{w02,primitives}.ts`.
- [x] **Step 6:** stubs `src/share/index.ts`, `src/components/ShareSheet/`.
- [x] **Step 7:** minimal wiring: `App` accepts `AppProps`; `main.tsx` imports the tokens and, only when `VITE_FIXTURES` is true, lazy-loads the dev route.
- [x] **Step 8:** `npm run verify`, `npm run test:e2e`, `grep FixtureRoute dist/` after a production build.
- [x] **Step 9:** commit and open the PR with evidence.

## Decisions

- **Wave 1 screens:** only the placeholder shell exists in Wave 1, so the fixtures are `w02` (the builder route the shell stands in for) and `primitives` (the gallery T21a fills). The task that builds a screen takes over its fixture and its `expect` block.
- **Primitives harness** collects `src/components/**/*.harness.tsx` with `import.meta.glob`, so T21a and later tasks add gallery entries without editing T11's file.
- **Token values** follow the spec where it gives them and the open decision D9 (system fonts) and D10 (brand pass before T21) elsewhere. Only `tokens.css` and `tokens.ts` change when the brand lands, and the contract test keeps them in sync.
- **`ui.ts` imports types from `src/state/types.ts`** (C9 says it re-exports `Overlay` and `Fixture` uses `BowlState`). The contracts layer's import boundary forbids `src/state`, so the single type-only import carries a scoped `eslint-disable` with the reason.
- **RNG seeding** in the fixture route waits for `src/lib/rng.ts` (T08 stub, T16 implementation). Nothing in the Wave 1 shell is random.
