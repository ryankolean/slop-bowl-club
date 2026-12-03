# T46: Visual, a11y and Lighthouse harness (SUMMIT-471)

Branch `t46-harness`. Depends on T11 (C9 fixtures and `/dev/fixture/:id`).

**Done when:** the harness from [visual-checks.md](../../../factory/visual-checks.md) runs in CI; baselines exist for the fixtures that already render.

## Owns

- `tests/visual/*`, `tests/a11y/*`, `lighthouserc.json`, `scripts/visual/*` (nothing needed there yet)
- this plan

## What already existed

- CI jobs `visual` (runs `npm run test:visual`, the `visual` and `a11y` Playwright projects, in the pinned `mcr.microsoft.com/playwright:v1.65.2-noble` image), `lighthouse` (no-op until a `lighthouserc` exists) and the manual `visual-baselines.yml` with `npm run test:visual:update`.
- `playwright.config.ts` projects `visual` (C9 `snapshotPathTemplate`, `maxDiffPixelRatio: 0.002`, animations off, caret hidden) and `a11y`; `@axe-core/playwright` and `@lhci/cli` installed.
- `scripts/check-size.mjs` (Layer 7 bundle budget) and 23 fixtures under `src/dev/fixtures`.
- Missing: every spec under `tests/visual` and `tests/a11y`, the baselines and `lighthouserc.json`.

## Steps

- [x] **Step 1:** orient, `npm ci`, baseline `npm run verify` green.
- [x] **Step 2:** probe every fixture in the running app for its expected test ids, target sizes and sideways scroll.
- [x] **Step 3:** `tests/visual/checks.spec.ts` first: each Layer 1 check passes a conforming page and catches a broken one (visibility, order, zones, bowl zone, sideways scroll, targets, toast and action bar, bowl SVG budget, grid columns). Then `tests/visual/checks.ts` until green.
- [x] **Step 4:** `tests/visual/harness.ts` (fixture loader, `openFixture`, pending detection) and `tests/visual/layout.spec.ts` (Layer 1 over every fixture, plus no console errors).
- [x] **Step 5:** `tests/a11y/axe-gate.spec.ts` (proves the axe configuration reports violations), then `tests/a11y/axe.spec.ts` (Layer 6, every fixture, zero violations).
- [x] **Step 6:** `tests/visual/screens.spec.ts` (Layer 3). Locally: rendered, then compared twice with `--repeat-each=2`, stable; local images deleted, never committed.
- [x] **Step 7:** `lighthouserc.json` (Layer 7): `/`, `/build`, one `/s/` code, mobile preset, 3 runs, median, performance and accessibility at least 0.9, temporary public storage. Local `lhci collect && lhci assert` passes.
- [x] **Step 8:** the first CI baselines exposed three harness bugs, fixed test first: a frozen clock held every GSAP tween at frame 0 (sheets stayed transparent), gallery fixtures captured the gallery top instead of their subject, and readiness flipped before lazy page chunks rendered. The visibility check now also requires opacity above 0 and a place in the viewport.
- [x] **Step 9:** `npm run verify`, push, render baselines in CI with `npm run test:visual:update`, commit them with the `visual-change` label, PR, watch checks.

## Decisions

- **Fixture loading:** the specs import `src/dev/fixtures/*.ts` by computed path at collection time, so new fixtures join every layer with no spec edit (C9), and the node tsconfig does not typecheck app sources.
- **Readiness:** `data-fixture-ready`, then network idle (page modules are lazy chunks), then every image decoded.
- **Clock:** `page.clock.install` at a fixed date, then `resume`. `setFixedTime` freezes `Date.now`, which GSAP's ticker reads, so no tween would ever finish.
- **Gallery subjects:** for `harness: "primitives"` fixtures the first `expect.visible` id is scrolled to the top of the viewport, unless it sits in a fixed layer (open sheet, full screen Reveal).
- **Pending fixtures:** a fixture with no baseline and an expected test id that is not visible is pending: it still loads with no console errors and no sideways scroll, and passes axe, with a `pending` annotation in the report, and gets no baseline of the wrong picture. Once it renders as declared, layout checks apply and a missing baseline fails until the owning task commits one from CI. No skip lists, no `.skip`.
- **Widths:** each fixture is captured at its own viewport (C9 has one per fixture); extra widths come as fixture variants, as `w12-desktop` already does.
- **Target exemptions:** the gallery's `*-demo-open` and `*-demo-close` buttons are harness chrome. Compact allergen tags (`data-compact="true"`) use the 24 px minimum. Links laid out inline in running text take the WCAG 2.5.8 inline exception.
- **Lighthouse server:** a production build plus `wrangler dev`, not the fixtures build, so the measured bundle is the shipped one.

## Findings for other owners

- `w08` (T28, `Reveal.harness.tsx`): the harness sets the Reveal's `scrollTop` in a layout effect, then the Reveal focuses its name on mount and scrolls back to 0, so the recipe never shows. Pending until fixed.
- `w04` (T23, FiltersSheet): `filters-show` renders at y 835 in a 812 tall viewport, below the sheet's visible area. Pending until fixed.
- `f02` (T30): `scroll: 200` has no visible effect on the Build screen yet, so its baseline shows the unscrolled state.

## Not in this task (extension points)

- Layer 1 checks that need screen knowledge: card height stability on select, bowl `data-layer` set, emulated safe-area insets, card body to portion control spacing. They land with the Build screen (T30) and the bowl.
- Layer 2 `visual-review` job in `claude-review.yml` (not owned by T46; described in the PR).
- Layer 4 `motion.spec.ts` and Layer 5 `export.spec.ts`: their subjects (entrance timelines, share exports) do not exist yet; their tasks add them.
- Layer 6 keyboard flows and live regions: covered per component in `tests/e2e` today; screen level flows come with T30.
- Layer 7 frame budget smoke: T19 and T47.
