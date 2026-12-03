# T46: Visual, a11y and Lighthouse harness (SUMMIT-471)

Branch `t46-harness`. Depends on T11 (C9 fixtures and `/dev/fixture/:id`).

**Done when:** the harness from [visual-checks.md](../../../factory/visual-checks.md) runs in CI; baselines exist for the fixtures that already render.

## Owns

- `tests/visual/*`, `tests/a11y/*`, `lighthouserc.json`, `scripts/visual/*` (nothing needed there yet)
- this plan

## What already existed

- CI jobs `visual` (runs `npm run test:visual`, the `visual` and `a11y` Playwright projects, in the pinned `mcr.microsoft.com/playwright:v1.65.2-noble` image), `lighthouse` (no-op until a `lighthouserc` exists) and the manual `visual-baselines.yml` with `npm run test:visual:update`.
- `playwright.config.ts` projects `visual` (C9 `snapshotPathTemplate`, `maxDiffPixelRatio: 0.002`, animations off, caret hidden) and `a11y`; `@axe-core/playwright` and `@lhci/cli` installed.
- `scripts/check-size.mjs` (Layer 7 bundle budget) and the 22 fixtures under `src/dev/fixtures`.
- Missing: every spec under `tests/visual` and `tests/a11y`, the baselines and `lighthouserc.json`.

## Steps

- [x] **Step 1:** orient, `npm ci`, baseline `npm run verify` green.
- [x] **Step 2:** probe all 22 fixtures in the running app: 18 render their expected test ids, 4 (`f01`, `f02`, `f03`, `t01`) wait on the Build screen (T30) and show only the header.
- [x] **Step 3:** `tests/visual/checks.spec.ts` first: each Layer 1 check passes a conforming page and catches a broken one (visibility, order, zones, bowl zone, sideways scroll, targets, toast and action bar, bowl SVG budget, grid columns). Then `tests/visual/checks.ts` until green.
- [x] **Step 4:** `tests/visual/harness.ts` (fixture loader, `openFixture` with fixed clock, fonts and decoded images, pending detection) and `tests/visual/layout.spec.ts` (Layer 1 over every fixture, plus no console errors).
- [x] **Step 5:** `tests/a11y/axe-gate.spec.ts` (proves the axe configuration reports violations), then `tests/a11y/axe.spec.ts` (Layer 6, every fixture, zero violations).
- [x] **Step 6:** `tests/visual/screens.spec.ts` (Layer 3). Locally: rendered twice with `--repeat-each=2`, stable; local images deleted, never committed.
- [x] **Step 7:** `lighthouserc.json` (Layer 7): `/`, `/build`, one `/s/` code, mobile preset, 3 runs, median, performance and accessibility at least 0.9, temporary public storage. Local `lhci collect && lhci assert` passes.
- [x] **Step 8:** `npm run verify`, push, render baselines in CI with `npm run test:visual:update`, commit them with the `visual-change` label, PR, watch checks.

## Decisions

- **Fixture loading:** the specs import `src/dev/fixtures/*.ts` by computed path at collection time, so new fixtures join every layer with no spec edit (C9), and the node tsconfig does not typecheck app sources.
- **Pending fixtures:** a fixture with no baseline whose expected test ids are absent is pending: it still loads with no console errors and no sideways scroll, and passes axe, with a `pending` annotation in the report. Once its screen renders, layout checks apply and the missing baseline fails until the owning task commits one from CI. No skip lists, no `.skip`.
- **Widths:** each fixture is captured at its own viewport (C9 has one per fixture); extra widths come as fixture variants, as `w12-desktop` already does.
- **Harness chrome:** the gallery's `*-demo-open` and `*-demo-close` buttons are not product UI and are left out of the target-size check. Compact allergen tags (`data-compact="true"`) use the 24 px minimum.
- **Lighthouse server:** a production build plus `wrangler dev`, not the fixtures build, so the measured bundle is the shipped one.

## Not in this task (extension points)

- Layer 1 checks that need screen knowledge: card height stability on select, bowl `data-layer` set, emulated safe-area insets, card body to portion control spacing. They land with the Build screen (T30) and the bowl.
- Layer 2 `visual-review` job in `claude-review.yml` (not owned by T46; described in the PR).
- Layer 4 `motion.spec.ts` and Layer 5 `export.spec.ts`: their subjects (entrance timelines, share exports) do not exist yet; their tasks add them.
- Layer 6 keyboard flows and live regions: covered per component in `tests/e2e` today; screen level flows come with T30.
- Layer 7 frame budget smoke: T19 and T47.
