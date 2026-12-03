# T13: Codec and rules implementation

Jira: SUMMIT-463. Contract: `docs/factory/contracts.md` section C3 (stubs and tests from T07).

## Owns

- `src/lib/codec.ts`, `src/lib/rules.ts` (bodies; `__STUB__` removed)
- `tests/unit/codec.prop.test.ts`
- This plan
- New dev dependency: `fast-check` 4.10.2 (MIT, property testing)

## Steps

- [x] Orient: AGENTS.md, CLAUDE.md, `.claude/rules/{shared-logic,tests}.md`, the T13 row, C3, the spec's Codec section, the T07 plan notes, both contract test files, `src/contracts/*`, `src/data/*`.
- [x] Baseline: `npm run verify` green on the untouched branch.
- [x] Failing test first: `tests/unit/codec.prop.test.ts`, 10k generated valid bowls: they validate, `decode(encode(b))` equals `b` (components sorted by code), and for any decodable string (mutated valid codes and random base64url) `encode(decode(c))` is canonical and decode never throws.
- [x] `rules.ts`: `validateBowl` and `validateSauce` per the spec's selection rules and `SELECTION`/`SLOT_LIMITS`; slot violations carry the 0-based sauce index; a wrong-step or unknown id is `unknown`; repeats are `duplicate`.
- [x] `codec.ts`: MSB-first bit writer into a fixed 32-byte buffer, base64url without padding; decode reads bits straight from the string through a char lookup table, with error order length, alphabet, field by field, trailing bits, rules.
- [x] Remove `__STUB__` from both files; the contract suite passes as plain `it`.
- [x] `npm run verify` green; self-review; PR.

## Decisions on points C3 leaves open

- Decode returns sauce components in the order they were read. A code with unsorted components decodes, but is not canonical because `encode` sorts.
- A code that ends before the byte padding its fields need is `truncated`; one longer than its fields need is `trailing_bits`.
- Unknown and duplicate entries still count toward the step total; a repeated sauce component is counted once toward its slot.
- `validateSauce` reports slot violations with `sauce: 0`.
- Violation order: steps base, protein, veg (count, then per-pick entries), then the sauce count, then each sauce (entries, then slots in `SLOT_LIMITS` order).
- `__STUB__` is exported as `false` instead of deleted: `tests/contract/helpers.ts` types the module as `MaybeStub` (only an optional `__STUB__`), and TypeScript weak-type detection (TS2559) rejects a module with no overlapping export. `contractIt` checks `=== true`, so `false` runs every test as plain `it`. The clean fix is `mod: object` in the helper, a `contract-change`.
- `tests/unit/codec.prop.test.ts` also checks `encode` of each archetype against the independent codes in `tests/contract/golden-archetypes.json` (T08): all 12 match.
