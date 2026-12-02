# T05: Contract C1, domain types and constants

Jira: SUMMIT-455. Contract: [C1](../../../factory/contracts.md#c1-domain-types-and-constants-task-t05). Branch: `claude/t05-contract-c1-80cf2d`.

Owns: `src/contracts/domain.ts`, `src/contracts/constants.ts`, `tests/contract/constants.test.ts` (plus `tests/contract/__snapshots__/constants.test.ts.snap`).

## Shape decisions

C1 lists some constants as prose. The shapes chosen here are the contract from now on:

- `ROUTES`: object keyed by page (`home`, `build`, `share`, `archetype`, `about`, `myBowls`, M2 `feed`, `published`).
- `STORAGE_KEYS`: `{ local: { myBowls, filters, anonId, uploaded, sound, shortcuts, installSnoozeUntil }, session: { draft } }`.
- `HEADERS`: `{ anonId, adminKey, turnstileToken }`.
- `TURNSTILE_ACTIONS`: tuple `["img", "publish", "rate"]` plus `TurnstileAction`.
- `RATE_LIMITS`: `{ images: { perHour: 30, perDay: 100 }, publishes: { perHour: 10 }, ratings: { perHour: 60 }, eventBatches: { perHour: 10 }, burstPerMinute: 10 }`.
- `PREVIEW`: `{ w, h, maxBytes, quality, cards: { story: { w, h }, square: { w, h } } }`.
- `SITE_ORIGIN` and `TURNSTILE_SITE_KEY`: `string | undefined`, read from `import.meta.env` when Vite provides it. The Worker and Node have no `import.meta.env`, so the read is guarded; the Worker uses `env.SITE_ORIGIN` (C11). They are env-dependent, so they are asserted by type and source, not snapshotted.

## Steps

- [x] Baseline `npm run verify` on the untouched branch.
- [x] Write `tests/contract/constants.test.ts`: one assertion per constant against the spec value, citing the spec section; snapshot of every constant. Run: fails (modules missing).
- [x] Write `src/contracts/domain.ts` (spec Data model types verbatim, plus the C1 additions).
- [x] Write `src/contracts/constants.ts`. Run the contract tests: green, snapshot written.
- [x] `npm run verify` green.
