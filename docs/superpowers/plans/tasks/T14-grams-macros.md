# T14: Grams, fractions, macros, grocery (and live)

Jira: SUMMIT-464. Contract: `docs/factory/contracts.md` section C4. Stubs created by T08.

## Owns

- Bodies of `src/lib/{grams,fractions,macros,grocery,live}.ts` (removes `__STUB__` from each one it finishes)
- New unit tests: `tests/unit/{macros-golden,fractions,grocery}.test.ts`
- This plan

## Steps

- [x] Orient: AGENTS.md, CLAUDE.md, `.claude/rules/{shared-logic,tests}.md`, the T14 row and the stub hand-off table, C4, the spec's Portions and grams, Sauce station, Macro sanity and goal 16, the T08 plan's pinned decisions, the C4 contract tests, `src/contracts`, `src/data`.
- [x] Baseline: `npm run verify` green on the untouched branch.
- [x] Failing tests first: `tests/unit/macros-golden.test.ts` (every archetype's grams and rounded macros equal `golden-archetypes.json`), `tests/unit/fractions.test.ts` (plurals, float noise, empty sauce), `tests/unit/grocery.test.ts` (repeated picks and shared components summed, order within a section).
- [x] `grams.ts`: equal split, x `PORTION_MULT`, `Math.round`.
- [x] `fractions.ts`: nearest kitchen step (half up, never below one step), quarter fractions, `sauceRecipe` scaled to 40 g x servings before rounding.
- [x] `macros.ts`: per100g x rounded pick grams, plus each sauce scaled to 40 g; `roundMacros` display rounding.
- [x] `grocery.ts`: one line per id, grouped Produce, Protein, Pantry, first-seen order inside a section.
- [ ] `live.ts`: blocked on T15 (see Decisions).
- [x] Contract tests pass as normal tests; `npm run verify` green; self-review; PR.

## Decisions

- `formatAmount` pluralizes clove and piece above one (`"2 cloves"`, `"1 1/2 pieces"`); tsp, tbsp and cup stay as written (the tests pin them).
- `roundAmount` adds a 1e-9 nudge before rounding so a scaled amount that should land on a half step (for example 4.4999999 steps) still rounds up.
- `RecipeLine.grams` is unrounded (the tests allow either); the UI rounds for display.
- Unknown ids throw: bowls reach `src/lib` only through the codec or the reducer, which validate ids, so an unknown id is a programming error. An empty sauce adds nothing.
- Grocery: an ingredient picked twice sums its grams into one line (`"<grams> g"`). A component shared by two sauces sums the two recipe amounts (each already a kitchen step), so a single-sauce component's qty equals its `sauceRecipe` display exactly.
- `live.ts` needs `sauceName`, `matchPreset`, `mixColor` and `sauceStyle` from T15. Against T15's stubs the sauce-name cases fail, and a real body with `__STUB__` kept would make the empty-bowl case pass under `it.fails` (red). So `live.ts` stays the T08 stub in this PR and gets its body once T15 merges.
