# T07: Contract C3, codec and selection rules

Jira: SUMMIT-457. Contract: `docs/factory/contracts.md` section C3. Implemented later by T13.

## Owns

- Safe-fake stubs (pass to T13): `src/lib/codec.ts`, `src/lib/rules.ts`
- `tests/contract/codec.test.ts`, `tests/contract/rules.test.ts`
- `tests/contract/codec-vectors.json`, `tests/contract/registry.retired.json`
- This plan

## Steps

- [x] Orient: read AGENTS.md, CLAUDE.md, the Wave 1 intro and the T07 row, C2, C3 and "Stubs and hand-off", the spec's Steps and selection rules, Sauce station, Sharing and Codec sections, `src/contracts/*`, `src/data/*`, `tests/contract/helpers.ts`.
- [x] Baseline: `npm run verify` green on the untouched branch.
- [x] Vectors from an independent calculation: a standalone Node script (outside the repo, never importing `src/lib`) writes the pinned wire format bit by bit from `REGISTRY` and the catalog, and emits `codec-vectors.json`: 19 valid (12 archetypes, the 256-bit worst case, every portion, a retired item, two sauces in both orders, two bases in both orders) and 28 invalid (all 8 `DecodeError`s, including every case the contract lists).
- [x] `registry.retired.json`: the production registry with `retired: true` on `steak` and `s-ketchup`.
- [x] Failing tests first: `codec.test.ts` (encode, decode, isCanonical per vector, sorting, `CodecError`, unsorted components and base64url leftover bits, retired items) and `rules.test.ts` (archetypes, presets, every count and slot limit at and past the boundary, duplicates, unknown ids). Logic cases use `contractIt`; each pairs an accept with a reject so no safe fake can pass it.
- [x] Fixture integrity tests (plain `it`, passing now): an in-test reference reader and writer re-derive every valid vector from the wire format; coverage of every `DecodeError`, all 12 archetypes and every portion; the retired override equals `registry.lock.json` apart from the flags.
- [x] Stubs: safe fakes exporting `__STUB__ = true`; none throw. `decode` returns an empty bowl, `isCanonical` is false, so consumers treat every code as invalid until T13.
- [x] Proof the suite is sound: with a throwaway reference implementation (not committed) in place of the stubs, all 142 tests pass.
- [x] `npm run verify` green; self-review; PR labeled `contract-change`.

## Notes for T13

- Clarifications the contract leaves open, pinned by the tests:
  - In `validateBowl`, a slot violation's `sauce` is the 0-based index into `bowl.sauces`. `validateSauce` tests leave `sauce` open.
  - Decode error precedence follows the spec's order: length, alphabet, then field by field (`truncated` when a field runs past the end, `bad_version`, `unknown_code`, `bad_portion`), then `trailing_bits`, then `rules`. No vector mixes two errors.
  - The empty string is `truncated`; `=` padding is `bad_alphabet`; version 0 is `bad_version`.
  - A code with unsorted sauce components, or non-zero unused bits in its last base64url character, is not canonical. Whether `decode` accepts it is left open.
- Left open on purpose (no test): violation order, whether an unknown or duplicate entry also counts toward a step or slot total, and `{ kind: "duplicate", step: "sauce" }`.
- The retired test uses `vi.doMock` on `src/data/registry.ts` with `registry.retired.json`, and also on `src/data/ingredients.ts` and `src/data/sauces.ts`, because the `retired` flag lives on the catalog item (C2), not the registry entry. Retired items must pass `validateBowl`, encode, decode and stay canonical.
- The spec's API section says the server rejects retired codes, while the Codec section says retired items still decode. This contract follows the Codec section; any server-side rejection belongs to the Worker task, not the codec.
