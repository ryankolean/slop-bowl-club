# T23: Filter bar and filters sheet (SUMMIT-475)

Branch `t23-filters`. Contracts: [C5](../../../factory/contracts.md#c5-bowl-state-task-t09-implemented-by-t17) (`useFilters`, `useOverlay`, `useBowl`), [C8](../../../factory/contracts.md#c8-design-tokens-task-t11) (tokens), [C9](../../../factory/contracts.md#c9-ui-component-props-and-fixtures-task-t11) (`FilterBarProps`, fixtures, test ids), [C12](../../../factory/contracts.md#c12-evidence-and-test-layout-tasks-t02-t11) (evidence). Consumes T16 (`itemAllowed`, `presetAllowed`, `filterConflicts`), T17 (`useFilters`, `useBowl`), T21a (`Sheet`), T29 (`toast`).

**Goal:** the builder's diet and "Free of" filters: the inline chip bar (tablet and desktop), the phone "Filters" button with its count badge, the W04 filters sheet, the conflict warning for items already in the bowl, and the empty-step state (spec, Diet and allergens; Mobile layout (375); W04).

**Done when:** filters persist (reload keeps them); empty-step state when filters leave a step with nothing; the allergen-row conflict warning (the wedge badge is T24); fixtures w04 and w05-filtered.

## Steps

- [x] **Step 1:** baseline `npm run verify` on the untouched branch (green).
- [x] **Step 2:** failing tests first:
  - `tests/unit/filter-bar.test.tsx`: the button layout shows the active count and calls `onOpen`; the chips layout toggles diet (one at a time, `aria-pressed`) and "Free of" chips through `onFilters`; `stepOptionCount` counts what the filters leave per step; `EmptyStep` says "Nothing fits your filters" and Clear filters resets them; a chip toggled through `useFilters` survives a remount on fresh modules (the reload).
  - `tests/unit/filters-sheet.test.tsx`: the sheet lists every allergen, "Clear all" resets, "Show n proteins" reflects the live count and closes; conflict wording ("Contains sesame, which you filtered out", "... isn't vegetarian"); Remove drops the item (ingredient deselect or sauce remove) with an Undo toast; new warnings ease in with opacity and `y` only, fade only under reduced motion, and warnings present at mount do not animate.
  - `tests/e2e/filters.spec.ts`: chips on `/dev/fixture/primitives` persist across a reload; w04 and w05-filtered render at 375 / 768 / 1280 with no sideways scroll and no console errors.
- [x] **Step 3:** `src/components/FilterBar/` (`FilterBar`, `FilterChips`, `EmptyStep`, `counts.ts`).
- [x] **Step 4:** `src/components/FiltersSheet/` (`FiltersSheet`, `FilterConflicts`, `useRemoveFiltered`, `conflicts.ts`).
- [x] **Step 5:** gallery entries `*.harness.tsx` and fixtures `src/dev/fixtures/{w04,w05-filtered}.ts`.
- [x] **Step 6:** `npm run verify`; layout check at 375 / 768 / 1280 with headless Playwright against a local Vite.
- [x] **Step 7:** commit and open the PR with evidence.

## Decisions

- **Controlled props.** `FilterBar` follows `FilterBarProps` (C9). `FiltersSheet` has no contract type, so it takes `open`, `onClose`, `bowl`, `step`, `filters`, `onFilters`, `onRemove` and `onLegend` like the other controlled overlays; T30 wires `open` from `useOverlay() === "filters"`, `filters` from `useFilters`, and `onRemove` from `useRemoveFiltered()`.
- **Conflict warnings are their own component** (`FilterConflicts`) so the sheet and the Reveal or step allergen row (T28, T30) show the same text and remove button. Wording: an allergen reason reads "Chicken thigh: contains sesame, which you filtered out"; a diet reason reads "Your bowl has chicken thigh, which isn't vegetarian" (W04).
- **Remove** deselects an ingredient (`toggle`) or removes the first sauce that holds the component (`sauceRemove`); both set `undo` in the reducer, and the remove shows an Undo toast. Focus moves to the sheet's primary button, since the pressed button disappears.
- **Step counts:** base, protein and veg count allowed ingredients; the sauce step counts allowed sauce-base components, since a sauce needs exactly one base (spec example "no sauce base"). With today's catalog no filter set empties a step, so the empty state is tested with a stubbed catalog.
- **Gallery wiring:** the T21a Sheet demo opens on any `"filters"` overlay, so the filters sheet demo keeps its own open state in the gallery instead of `useOverlay` (two sheets would open at once otherwise). The demos open themselves on their fixture paths and take the fixture's state and filters, since `FixtureRoute` passes neither to the primitives harness.
- **Motion:** chip press is a CSS `transform` scale (0.96, `--m-press`), off under reduced motion. A warning that a filter change causes enters with GSAP through `useGSAP` with a scope (opacity and `y`), a 150 ms opacity fade under reduced motion. Warnings already there at mount (the sheet opening, a fixture) do not animate, so fixtures render settled.
- **No visual baselines** (Docker unavailable); screenshots stay under `test-results/`.
