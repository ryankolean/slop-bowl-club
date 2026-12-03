# T28 Reveal, macro panel, grocery list, servings

Jira: SUMMIT-480. Branch: `t28-reveal`.

Owns: `src/components/{Reveal,MacroPanel,GroceryList,ServingsStepper}/`, `src/dev/fixtures/{w07,w08,d02}*.ts`, new tests.

Done when: action grouping per spec; shared-bowl variant; the 1280x800 two-pane fit; fixtures w07, w08, d02.

## Decisions

- Props follow C9 `RevealProps`, `MacroPanelProps` and `GroceryListProps`. C9 has no stepper props, so `ServingsStepperProps` lives with the component.
- The bowl art (T24), the legend (T22) and the share sheet (T36) are not on main. The Reveal takes optional extras beside the C9 props: `art` (the Bowl, a neutral placeholder until T30 passes it), `onOpenLegend` (the "?" button shows only when given) and `onShareAction` (which share action was pressed; without it every share action calls `onShare`).
- The app shell does not render the Reveal until T30, so the fixtures use `harness: "primitives"`. `Reveal.harness.tsx` renders a full-viewport Reveal from the fixture's state when the path is one of its fixtures, and a boxed demo in the plain gallery.
- Breakpoints in CSS use `em` (64em = 1024 px), since custom properties cannot be used in media queries and raw px stays out of module CSS.

## Steps

- [x] Baseline `npm run verify` green on the untouched branch.
- [x] Failing tests: `tests/unit/servings-stepper.test.tsx`, `macro-panel.test.tsx`, `grocery-list.test.tsx`, `reveal.test.tsx`.
- [x] ServingsStepper: 1 to 7, buttons disabled at the ends, polite live value.
- [x] MacroPanel: one bowl, rounded, calorie split bar (aria-hidden), fiber, "approximate", servings total line.
- [x] GroceryList: Produce, Protein, Pantry for the chosen servings; Copy with a toast on success or denial.
- [x] Reveal: three action rows with one primary, shared-bowl variant, name focus, type-in and slide (GSAP, transform and opacity, finishes on tap), reduced-motion fades, slam beat, preview upload on mount, recipe pane scaled by servings.
- [x] Fixtures w07, w07-shared, w08, d02.
- [x] Layout check at 375, 768, 1280 and the 1280x800 fit with headless Playwright; no console errors.
- [x] `npm run verify` green.
