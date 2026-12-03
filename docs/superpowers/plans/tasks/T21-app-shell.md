# T21: App shell, router, layout zones, step tabs

Jira: SUMMIT-473. Contracts: `docs/factory/contracts.md` C8 (tokens), C9 (App entry, routes, fixtures), C10 (history adapter), C12 (evidence). Spec: Experience > Layout; Interaction details > Navigation and history, Mobile layout (375), Focus management, Desktop and keyboard. Wireframes F01, F02, F03, T01.

## Owns

- `src/App.tsx`, `src/router.ts`, `src/components/{Shell,StepTabs,Header}/`
- New fixtures `src/dev/fixtures/{f01,f02,f03,t01}.ts` (C9: the owner is the task that builds the screen; confirmed by the owner)
- New tests: `tests/unit/{router,step-tabs,shell,app-shell,shell-fixtures}.test.tsx`
- `@testing-library/react` and `@testing-library/dom` (dev dependencies)
- This plan

Not written here: `src/pages/*.tsx` (see Decisions).

## Steps

- [x] Orient: AGENTS.md, CLAUDE.md, `.claude/rules/tests.md`, the T21 rows, C8, C9, C10, C12, the spec sections above, wireframes F01 to F03 and T01, T17's store and hooks, the fixture route.
- [x] Baseline: `npm run verify` green on the untouched branch.
- [x] Failing tests first:
  - `router.test.tsx`: every C1 route maps to its page; unknown paths fall back to the landing; links push history; Back (popstate) re-renders; `/s/:code` gets a landing entry under it.
  - `step-tabs.test.tsx`: `role="tablist"`, `aria-selected`, roving tabindex, arrows wrap, Home/End, Enter/Space/click select; done steps get a check, the active step its count.
  - `shell.test.tsx`: zone order and test ids; bowl zone `open` / `picked` / `scrolled` (24 px threshold); step change resets the grid scroll, expands the bowl and focuses the step heading; tapping the collapsed bowl scrolls to the top; step changes call `history.replaceStep`; Reveal pushes a `"reveal"` entry, Back from it dispatches `edit`, Edit bowl pops it; a shared load with `reveal` pushes nothing.
  - `app-shell.test.tsx`: header (logo h1 links to `/`, My bowls, sound toggle with `aria-pressed`), standalone back arrow on every route except `/`, App props seed filters and overlay.
- [x] `router.ts`: route table, lazy pages, `RouterProvider` (browser or memory mode), `useRoute`, `useNavigate`, `Link`.
- [x] `Header`, `StepTabs`, `Shell` (app frame) and `BuilderLayout` (zones and history rules) with module CSS on tokens only.
- [x] Page stubs inside `src/components/Shell/stubs.tsx`; the router collects `src/pages/*.tsx` with `import.meta.glob`, so a page task adds its module with no router edit. The Build stub composes `BuilderLayout` with placeholder zone content for T30.
- [x] Fixtures f01, f02, f03, t01, rendered through the fixture route in `tests/unit/shell-fixtures.test.tsx`.
- [x] `npm run verify` green; e2e (chromium) green; preview check of `/build` at 375x812, 375x667, 430x932, 768x1024 and 1280x800; scrollWidth at 375; console clean.
- [x] PR with evidence.

## Decisions

- Page routes (link clicks, popstate) live in `src/router.ts` with `window.history` directly: the C10 adapter only covers sheet and Reveal entries and step replacement. Builder entries still go through `getPlatform().history`.
- Step tabs use manual activation: arrows, Home and End move focus (roving tabindex follows it); Enter, Space or a click selects. The spec moves focus to the step heading on step change, which automatic activation would break mid-arrow.
- `BuilderLayout` owns the zones and the history rules, so T30's Build page composes it and gets both. Reveal entries are pushed only when `revealed` turns on without a bowl change, so a shared load that opens straight on the Reveal adds nothing and Back goes to the landing.
- Media queries carry the C8 breakpoints as px (custom properties cannot be used there); `tests/unit/shell.test.tsx` checks they equal `BP` in tokens.ts.
- Layout snaps; the FLIP play-through of the bowl art and grid is left to the motion lane (T25) and T30.
- C9 puts the page stubs in `src/pages/*.tsx`. The router instead collects that folder with `import.meta.glob` and falls back to the shell's stub per page, which keeps T21 inside its Owns and still means no page task edits the router.
- `fixture.scroll` (f02) is not applied by `FixtureRoute.tsx` (T11). An f02 fixture renders the picked state until the grid is scrolled past 24 px.
