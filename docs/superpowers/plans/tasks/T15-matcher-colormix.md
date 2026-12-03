# T15: sauce matcher, color mix, sauce style

Jira: SUMMIT-465. Contract: `docs/factory/contracts.md` section C4. Owns the bodies of `src/lib/{matcher,colormix}.ts` (handed off from T08), new `tests/unit/*` files and this plan.

## Steps

- [x] Orient: AGENTS.md, CLAUDE.md, `.claude/rules/{shared-logic,tests}.md`, the T15 row and stub hand-off table, C4, the spec's Sauce station (name recognition), T08 plan notes, `tests/contract/{matcher,colormix,derive}.test.ts`, `src/contracts`, `src/data`.
- [x] Baseline: `npm run verify` green on the untouched branch.
- [x] Failing tests first: `tests/unit/matcher-presets.test.ts` (every preset matches itself in any order, and itself plus any one extra component, with the spec's tie-break exceptions pinned explicitly) and `tests/unit/sauce-name.test.ts` (generated names). Both fail against the stub.
- [x] Implement `matcher.ts` and `colormix.ts`, delete `__STUB__` from both.
- [x] Contract tests for matcher and colormix run as normal tests and pass.
- [x] `npm run verify` green; self-review; PR.

## Decisions

- A sauce is treated as a set of known component ids: duplicates and unknown ids are ignored, so every function is independent of component order (the codec sorts components by code).
- Generated name: `<Flavor>-<flavor> <base> sauce`. The two dominant flavors are the non-base components with the most default grams (a sauce is scaled as a whole to 40 g, so default grams are its proportions), ties by catalog order. One flavor gives `<Flavor> <base> sauce`, none gives `<Base> sauce`. Flavor and base words are short kitchen words (`Greek yogurt` reads `yogurt`, `Soy sauce` reads `soy`), so `Peanut butter` stays `peanut butter` to avoid colliding with the `Peanut sauce` preset.
- A sauce with no base (mid-build) is named from its flavors alone (`Lime sauce`); an empty sauce is `Mystery sauce`. With two bases (not a valid sauce), the first in catalog order counts.
- `mixColor` of an empty sauce is `#000000`; `sauceStyle` without a base is `drizzle`.
