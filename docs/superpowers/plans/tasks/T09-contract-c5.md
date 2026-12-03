# T09: Contract C5, bowl state

Jira: SUMMIT-459. Contract: `docs/factory/contracts.md` section C5. Implemented later by T17.

## Owns

- `src/state/types.ts`
- Safe-fake stubs (pass to T17): `src/state/{reducer,selectors,filters,ui,myBowls}.ts`, `src/state/store.tsx`
- `tests/contract/reducer.test.ts`
- This plan

## Steps

- [x] Orient: read AGENTS.md, CLAUDE.md, Wave 1 intro and the T09 row, C5 and "Stubs and hand-off", the spec's selection, sauce station, navigation and screen reader sections, C1 sources.
- [x] Baseline: `npm run verify` green on the untouched branch.
- [x] Failing tests first: `tests/contract/reducer.test.ts` covers every `BowlAction`, every limit rejection (base, protein, veg, sauce count, and the heat, acid and aromatic slots), the max-1 slot replacement (base, sweet), undo for startOver, sauceRemove, deselect and Surprise load, the shared `edited` flag, the selectors, and purity. Logic cases use `contractIt`, so they run as expected failures while the module exports `__STUB__`.
- [x] Types: `src/state/types.ts` with `Rejection`, `UndoEntry`, `BowlState`, `BowlAction`, `Overlay`, and `LiveBowl` (mirrors C4 `liveBowl`, so state does not wait on T08).
- [x] Stubs: safe fakes exporting `__STUB__ = true`; none throw. `BowlProvider` renders its children with the stub reducer.
- [x] Render check: the stubs render under `BowlProvider` (server render in the node contract project) without throwing.
- [x] `npm run verify` green; `/code-review`; PR labeled `contract-change`.

## Notes

- `src/data` is not imported (T06 lands in parallel). Tests use the placeholder ids from `src/art/placeholders/` and the spec's preset table; the preset id `spicy-mayo` is assumed to be the kebab-case of the preset name.
- `reason: "filtered"` cannot be produced by the reducer as specified: `BowlState` carries no filters. It is left to T17 and the consumers; no test here asserts it.
- Servings outside `SERVINGS` cannot be a `Rejection` (no matching target), so the test only asserts the value stays in range.
- `LiveBowl` mirrors C4 `liveBowl`; T17 should alias it to `ReturnType<typeof liveBowl>` once T08 lands.
