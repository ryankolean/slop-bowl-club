# T06: Contract C2, catalog freeze and registry

Jira: SUMMIT-456. Contract: `docs/factory/contracts.md` section C2. Source of truth: the spec's Catalog and Ingredient list (tagged) sections.

## Owns

- `src/data/{registry,ingredients,sauces,presets,archetypes,sources,index}.ts`
- `tests/contract/{catalog,catalog-spec}.test.ts`
- `tests/contract/registry.lock.json`
- this plan

## Decisions

- Codes come from `REGISTRY` only. Each catalog module looks its code up by id, so a code is written once.
- The lock file lives in `tests/contract/` (C2 names that path), so CODEOWNERS and contract-guard cover it.
- `validateBowl` (C3) does not exist until T07. The archetype check here applies the same rules from C1 constants (`SELECTION`, `SLOT_LIMITS`, `MAX_SAUCE_COMPONENTS`, known ids); T07's rules tests can add the call to `validateBowl` once it lands.
- Macros: per 100 g for ingredients and per default amount for sauce components, from USDA FoodData Central (cooked weights where cooked); `sources.ts` holds the FDC id for each item. The full SR Legacy download waits on the owner, so `CHECKED` lists the ids confirmed against the FDC API (DEMO_KEY, 10 calls an hour); the rest, and the proxies, are approximate until re-sourced.
- The kcal typo check counts fiber at 2 kcal/g (USDA's own factor): with 4C, real USDA corn misses the 15% band. The band never narrows below 5 kcal.
- Archetype macro sanity (450 to 800 kcal) stays with T08's golden test. With these values Mediterranean (439) and Buffalo (419) fall short; the spec's remedy is a category-totals change, which is the owner's call.

## Steps

- [x] Baseline: `npm run verify` on the untouched branch (green).
- [x] Write `tests/contract/catalog.test.ts` and `catalog-spec.test.ts`; run them red (modules missing).
- [x] Write `registry.ts` and `registry.lock.json`.
- [x] Write `ingredients.ts`, `sauces.ts`, `presets.ts`, `archetypes.ts`, `sources.ts`, `index.ts`.
- [x] Contract tests green.
- [x] `npm run verify` green.
- [x] `/code-review`, then PR `feat(T06): freeze the catalog and registry (contract C2)` with label `contract-change`.
- [ ] CI green; report the PR link (the owner merges).
