# T17: Bowl store, storage wrapper, session mirror

Jira: SUMMIT-467. Contracts: `docs/factory/contracts.md` sections C5 and C10 (stubs and tests from T09 and T12), plus T13 (rules and codec).

## Owns

- `src/state/{reducer,selectors,filters,ui,myBowls}.ts` and `src/state/store.tsx` (bodies; `__STUB__` removed)
- `src/platform/storage.ts` (body; `createStorage` name and signature kept; `__STUB__` removed)
- `tests/unit/{storage,store,state-hooks}.test.ts(x)`
- This plan

## Steps

- [x] Orient: AGENTS.md, CLAUDE.md, `.claude/rules/tests.md`, the T17 row, Review Focus 2, the stub hand-off table, C5, C10, the spec's selection rules, sauce station, navigation and history, persistence and screen reader sections, the T09 and T12 plans, the stubs and both contract test files.
- [x] Baseline: `npm run verify` green on the untouched branch.
- [x] Failing tests first: `tests/unit/storage.test.ts` (Review Focus 2: private mode throwing, quota exceeded on `set`, invalid JSON and old shapes in `sbc:v1:myBowls`, an entry whose code no longer decodes), `tests/unit/store.test.tsx` (a seeded `sbc:v1:draft` restores the bowl; the bowl is mirrored back), `tests/unit/state-hooks.test.tsx` (filters persist and are shared; overlays push and pop history).
- [x] `storage.ts`: Web Storage per area, read lazily and guarded so Node never touches a DOM; every call in try/catch; a write Web Storage refuses lands in memory and answers false; reads prefer that memory copy; values are JSON strings, so callers get copies.
- [x] `reducer.ts` and `selectors.ts` per C5 and the spec.
- [x] `store.tsx`: one `useReducer`; lazy init restores `sbc:v1:draft`; an effect mirrors `bowl` to it; `derived` only for a valid bowl; `live` from `liveBowl`.
- [x] `filters.ts`, `ui.ts`, `myBowls.ts`: shared, persisted where C5 says so.
- [x] Remove every `__STUB__`; the reducer and platform contract suites pass as plain `it`.
- [x] `npm run verify` green; self-review; PR.

## Decisions on points C5 and C10 leave open

- `seq` increases by one on every action that changes state; a no-op returns the same object, so React skips the render. A rejection always counts as a change, so a repeat gets a new `at`.
- Any successful bowl change clears `rejection`, clears `undo` (the spec keeps the last Undo "until the next change") and resets `saved`; it sets `edited` (C5 only reads it after a shared load).
- `undo` keeps one level: the stored `prev` has its own `undo` cleared, so entries never nest.
- `load` resets the step to Base, clears the draft, sets `revealed` from `reveal`, `edited: false` and `saved: source === "saved"`. It sets `undo` only for Surprise me on a Reveal, as C5 says.
- `reveal` is a no-op until `canReveal`. `canReveal` is `validateBowl(bowl)` being empty, so it matches `derived` being non-null.
- `toggle` ignores ids that are unknown, from another step or retired (when adding). `draftToggle` ignores unknown and retired components. `draftOpen(i)` for a missing sauce is a no-op.
- `reason: "filtered"` is never produced here: `BowlState` has no filters (T09 note). Consumers that know the filters show it.
- `liveSummary` computes grams with the C4 formula (category grams split across picks, times `PORTION_MULT`, rounded) inline, because `pickGrams` is still a T14 stub; swap to `pickGrams` once T14 lands.
- Storage: when Web Storage throws on `set` (private mode, quota), the value is kept in memory for this page and `set` answers false, so the UI can toast "storage full" while the session keeps working.
- `useFilters` and `useOverlay` are shared module stores (`useSyncExternalStore`), so every caller sees one value.
- `useOverlay`: opening the first overlay pushes one `"sheet"` history entry; switching overlays reuses it; closing from the UI calls `history.pop()`; Back (the entry's `onPop`) closes the overlay.
- `listBowls` drops entries that are not `{ code, name, savedAt }` and answers `[]` for invalid JSON or a non-array. It keeps entries whose code no longer decodes; My bowls (T39) greys them with `isCanonical`.
