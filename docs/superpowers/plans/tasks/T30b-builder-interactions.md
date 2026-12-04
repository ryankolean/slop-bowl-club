# T30b: builder interactions (SUMMIT-521)

Shortcuts, first visit, hover cross-highlight and Surprise me on the Build page. Spec: Interaction details > Desktop and keyboard; First visit; Navigation and history (Undo toast). Contracts: C5 (store, `load` with `source: "surprise"` sets `undo`), C9 (IngredientCard `onHover`, Bowl `highlight` and `onHover`), C4 (`surpriseBowl`), `STORAGE_KEYS.local.shortcuts`, `MOTION.wiggleAt`.

Owns: see the T30b row in the plan. The first commit amends it (CardGrid and IngredientCard edit scopes, a new ShortcutList file, the w02 fixture and baseline).

## Steps

- [x] Amend the T30b Owns row (first commit).
- [x] Failing unit tests: `tests/unit/build-shortcuts.test.tsx` (1 to 4, N, R, M, ?, ignored while typing, off-switch persisted), `tests/unit/build-cross-highlight.test.tsx` (card to wedge and wedge to card), `tests/unit/build-first-visit.test.tsx` (prompt on an empty step 1, hidden after the first pick, wiggle at 4 s, none under reduced motion), `tests/unit/build-surprise.test.tsx` (Surprise me loads a valid bowl, toast Undo restores the earlier one).
- [x] `useShortcuts.ts` and `ShortcutList.tsx`: a document keydown listener; modifiers, typing targets, an open overlay or the list itself skip it; single keys are off while `sbc:v1:shortcuts` is false. The "Shortcuts" button appears in the step row after the first key press and opens the list, which holds the off-switch.
- [x] `FirstVisit.tsx`: wraps the builder's bowl art, draws the prompt under the bowl while step 1 is empty and no pick has happened, fades it after the first pick, and wiggles the first card once after 4 s without input (not under reduced motion; through the motion registry).
- [x] `useCrossHighlight.ts`: hover state for cards and wedges on hover-capable pointers; CardGrid passes `highlight` and `onHover`, IngredientCard draws `data-highlight`.
- [x] `useSurprise.ts`: `surpriseBowl(filters, rand)`, `load` with `reveal: true`, the Undo toast, and a replay of the new bowl (RevealView remounts by key).
- [x] e2e: `tests/e2e/shortcuts.spec.ts`, `tests/e2e/first-visit.spec.ts`.
- [x] `npm run verify`, `npm run test:e2e`; w02 baseline regenerated through `visual-baselines.yml`.
- [x] UI check at 375, 768 and 1280.
