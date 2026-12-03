# T08: Contract C4, derivation signatures and golden tests

Jira: SUMMIT-458. Contract: `docs/factory/contracts.md` section C4. Implemented later by T14 (grams, fractions, macros, grocery, live), T15 (matcher, colormix), T16 (diet, filters, rng, name, surprise, derive) and T49 (score).

## Owns

- Safe-fake stubs (each exports `__STUB__ = true`): `src/lib/{grams,fractions,macros,matcher,colormix,diet,filters,rng,name,grocery,surprise,derive,live,score}.ts`
- `scripts/contract/golden.mjs` and the generated `tests/contract/golden-archetypes.json` (names left empty for T16)
- New C4 contract tests: `tests/contract/{grams,fractions,macros,matcher,colormix,diet,filters,rng,name,grocery,surprise,derive,live,score,golden}.test.ts`
- Owner-delegated Macro sanity remedy: `CATEGORY_GRAMS.protein` in `src/contracts/constants.ts`, its snapshot and the one matching assertion in `tests/contract/constants.test.ts`
- This plan

## Steps

- [x] Orient: AGENTS.md, CLAUDE.md, `.claude/rules/{shared-logic,tests}.md`, Wave 1 intro and the T08 row, C4 and "Stubs and hand-off", the spec's Portions and grams, Sauce station, Diet and allergens, Reveal (naming), Ranking and Macro sanity, `src/contracts`, `src/data`, PR #15 notes.
- [x] Baseline: `npm run verify` green on the untouched branch.
- [x] Golden first: `scripts/contract/golden.mjs` computes every archetype independently of `src/lib` (grams, macros, diet, allergens, mask, family, sauce names, C3 code). At protein 130 g, Mediterranean (439) and Buffalo (419) fell under 450 kcal.
- [x] Macro sanity remedy: protein total 130 g to 160 g (base 150 g stays, so the spec's `[113, 75]` example holds). All 12 archetypes now land in 468 to 687 kcal.
- [x] Failing tests first: one contract file per module, at least 3 spec-derived cases per function, each gated with `contractIt` so it runs as an expected failure against the stub. Every case was checked to fail against the stub and to pass against a throwaway reference implementation (not committed).
- [x] Non-stub test: `golden.test.ts` asserts 450 <= kcal <= 800 for every archetype from the golden file and that the file matches the generator's output.
- [x] Stubs: safe fakes with the C4 signatures; none throw.
- [x] `npm run verify` green; self-review; PR labeled `contract-change`.

## Decisions pinned by the tests (for T14 to T16)

- Macros use the rounded per-pick grams from `pickGrams` (what the recipe shows), not the unrounded split. Sauce macros scale by 40 g over the sauce's total default grams.
- `roundMacros` rounds fiber with `Math.round(x * 10) / 10`.
- `formatAmount` writes the unit unchanged (`"2 tbsp"`, `"1/4 cup"`); tests only pin tsp, tbsp and cup, so plurals for clove and piece are T14's call.
- `RecipeLine.grams` may be rounded or not: tests allow 0.5 g per line.
- `groceryList` gives one line per id. Ingredient qty contains `grams x servings`; a sauce component's qty equals its `sauceRecipe(sauce, servings)` display. How a component shared by two sauces sums its amounts is not pinned.
- `sauceName` for a custom sauce: ends in " sauce", contains the base name, is independent of component order. The flavor choice is T15's.
- `filterConflicts`: tests sort by id and reasons, so output order is free; a component in two sauces is not pinned.
- `bowlName`: same code gives the same name (sauce component order does not matter), at least 6 distinct names over the 12 archetypes. Exact names get frozen when T16 fills the golden file.
- `seedFrom(code, salt)`: the salt changes the seed; how it is mixed in is T16's call.
