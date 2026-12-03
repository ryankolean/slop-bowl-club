# T22: Ingredient card, portion control, allergen tags, legend (SUMMIT-474)

Branch `t22-ingredient-card`. Contracts: [C8](../../../factory/contracts.md#c8-design-tokens-task-t11) (tokens), [C9](../../../factory/contracts.md#c9-ui-component-props-and-fixtures-task-t11) (`IngredientCardProps`, `AllergenTagsProps`, `LegendProps`, fixtures), [C12](../../../factory/contracts.md#c12-evidence-and-test-layout-tasks-t02-t11) (evidence). Consumes T21a's `Sheet` and `Popover`, T17's `useOverlay` and reducer, T16's `filterConflicts` reasons, T14's `pickGrams`, T40's `createFeedback`.

**Goal:** the builder's card grid pieces (spec: Cards and portions; Allergen tag contrast; Diet and allergens; Mobile layout (375); Desktop and keyboard; W03, W12, W19).

**Done when:** card states per W19; reserved portion row (card height unchanged on select); portion radio group with arrow keys; legend sheet (mobile) and popover (desktop); fixtures w02, w03, w12, w19.

## Steps

- [x] **Step 1:** baseline `npm run verify` on the untouched branch (green after `npm ci` in the worktree).
- [x] **Step 2:** failing tests first:
  - `tests/unit/allergen-tags.test.tsx`: one tag per allergen in ALLERGENS order with label and color mark; "No major allergens" when empty; compact tags keep the label as accessible name; tags are plain (not buttons) without `onOpenLegend`, buttons that pass their allergen with it.
  - `tests/unit/portion-control.test.tsx`: `radiogroup` with three radios, one checked and the only tab stop; arrows (and Home/End) move the choice with wrap; click sets the portion.
  - `tests/unit/ingredient-card.test.tsx`: unselected shows grams, kcal, protein and tags; selected shows the check and the portion control; tapping the body toggles, tapping a segment never deselects; the reserved row is always rendered (same DOM slots, so height cannot change); filtered shows the reason; art loading and failed states keep the name; a rejection shakes only the card that was tapped (no shake under reduced motion); pick sound plays once on an accepted tap.
  - `tests/unit/legend.test.tsx`: lists all 9 allergens plus "No major allergens" with descriptions; `layout="sheet"` renders the Sheet, `layout="popover"` the Popover; Close and Esc call `onClose`; `highlight` marks the row.
  - `tests/e2e/cards.spec.ts`: fixtures w02-cards, w03, w12, w12-desktop and w19 render with no sideways scroll at 375, 768 and 1280 and no console errors; card height is unchanged after select; arrow keys move the portion.
- [x] **Step 3:** `src/components/AllergenTags/` (labels, descriptions, vector icons, tag row).
- [x] **Step 4:** `src/components/PortionControl/`.
- [x] **Step 5:** `src/components/IngredientCard/` (card, `cardGrams` helper).
- [x] **Step 6:** `src/components/Legend/` (legend content, `LegendButton` "?" trigger).
- [x] **Step 7:** gallery entries `*.harness.tsx` and fixtures `w02-cards`, `w03`, `w12`, `w12-desktop`, `w19`.
- [x] **Step 8:** `npm run verify`, e2e for the new spec, 375 / 768 / 1280 layout check.
- [x] **Step 9:** commit and open the PR with evidence.

## Decisions

- **Fixtures use the primitives harness.** The app shell (T21) and the Build page (T30) are not on main, so the screens render as gallery entries that read the fixture path (as the Sheet demo does). `w02` stays an app fixture because `tests/contract/fixtures.test.ts` pins it to `harness: "app"`; the card grid for W02 lives in `w02-cards`. T30 moves `w03` and `w12` to the app when the page lands. The full-app check stays open.
- **Extra optional props beyond C9.** `LegendProps` has no anchor, so `Legend` takes an optional `anchor` ref for the popover (it falls back to the gutter position without one). `IngredientCard` takes an optional `tabIndex` for the grid's roving tab stop (T30). Both are optional, so the C9 shapes still type-check.
- **Filtered reason.** The card gets `filtered: boolean`, not the filters, so the reason lists the item's allergens ("Contains soy") or says it is outside the diet filter when it has none.
- **Tags in cards are decorative** (`aria-hidden`); the card body's accessible name carries the allergen text instead, so screen readers do not lose it.
- **Sound.** The card plays `pick(form)` only when a tap of its own is accepted (the pick appears after the tap), so loads, Surprise me and rejected taps stay quiet. Error sound and toast belong to the Bowl and the limit toast.
- **Motion.** The row cross-fade (200 ms opacity) and the 3-shake (x transform) run through `useGSAP` scoped to the card. Under reduced motion the cross-fade jumps and the shake is skipped. Press scale and hover lift are CSS transforms with token timings.
- **No visual baselines** (Docker unavailable); layout and behavior are covered by Vitest and a Playwright e2e spec.
