# T16: diet, allergens, filters, rng, names, surprise, derive

Jira: SUMMIT-466. Contract: `docs/factory/contracts.md` section C4. Owns the bodies of `src/lib/{diet,filters,rng,name,surprise,derive}.ts` (handed off from T08), new `src/data/names.ts`, the `name` fields in `tests/contract/golden-archetypes.json` (`contract-change` label), new `tests/unit/*` files and this plan. The reviewed name combinations live in `T16-names-review.txt` next to this file.

## Steps

- [x] Orient: AGENTS.md, CLAUDE.md, `.claude/rules/{shared-logic,tests}.md`, the T16 row and Review Focus 4, C4, the spec's Diet and allergens, Reveal (naming) and Codec, T08 plan notes, `tests/contract/{diet,filters,rng,name,surprise,derive,golden}.test.ts`, `scripts/contract/golden.mjs`, `src/contracts`, `src/data`, `src/lib`.
- [x] Baseline: `npm run verify` green on the untouched branch.
- [x] Failing tests first: `tests/unit/surprise.test.ts` (Review Focus 4: sesame, soy and gluten free plus Vegan, every filter combination, conflicts with the bowl), `tests/unit/names.test.ts` (word coverage, name shape, order independence, the review file stays in sync), `tests/unit/diet-filters.test.ts` (edge cases the contract leaves open).
- [x] Implement the six modules and `src/data/names.ts`, delete `__STUB__` from each.
- [x] Fill the golden names from `bowlName`, regenerate with `node scripts/contract/golden.mjs`, then `--check`.
- [x] Generate every adjective and noun pair into `T16-names-review.txt`, review it, note removals.
- [x] `npm run verify` green; self-review; PR labeled `contract-change`.

## Decisions

- `seedFrom(code)` is FNV-1a 32-bit over the UTF-8 bytes. With a salt it hashes `code + ":" + salt`; `:` is outside the base64url alphabet, so no code and salt pair collides with a bare code.
- `itemAllowed`: an item passes when its diet rank fits the diet filter and it carries no `freeOf` allergen. Retired items are not special here; the pickers hide them.
- `filterConflicts`: walks base, protein, veg, then sauce components in order, each id once (a component in two sauces is listed once). Reasons are the filtered allergens the item carries; only when none apply (a diet-only exclusion) is it `["diet"]`. An item excluded by both lists its allergens, since that is the more specific warning ("Contains sesame, which you filtered out").
- `bowlDiet` and `bowlAllergens` skip unknown ids, so they work on partial bowls. `bowlFamily` throws when the bowl has no known first protein; every valid bowl has one.
- `bowlName` and `deriveBowl` need a valid bowl: they seed from `encode(bowl)`, which throws `CodecError` otherwise.
- Name: `[The ]<Adjective> <Noun>`. The seed is `seedFrom(encode(bowl), "name")`, so a share link always shows the same name and sauce component order does not matter. Adjective candidates follow the spec's keys: sauce 1's preset word (its "cuisine"; every component word when it is a custom sauce), the heat and sweet components of every sauce, and the first protein. A preset's garnish aromatics and acids stay out: a first draft that included them named the Hot honey archetype "Tangy" (cider vinegar) and two archetypes "Garlicky Medley". Nouns are one slop-flavored list. Each word is one token, so the review covers every adjective and noun pair.
- `surpriseBowl`: `rand() < 0.5` picks a fitting archetype (every part allowed, nothing retired). Otherwise, or when none fits, it builds a random bowl: 1 or 2 bases, 1 or 2 proteins, 0 to 4 veg, all Regular, then 1 or 2 sauces, each a random allowed preset (so it tastes like a real sauce) or, when no preset is allowed, a random component sauce within the slot limits. A unit test proves all 1,536 filter combinations (3 diets times 2^9 allergen sets) produce a valid bowl, so the "impossible" error branch is unreachable with today's catalog.

## Name list review

Rejected while drafting (each could read as a slur, an innuendo, a body joke or food shaming): Zesty, Fruity and Nutty (used to mock people), Limey (slur), Shrimpy and Porky (body jokes), Creamy, Juicy, Hot and Thicc (innuendo), Ginger (teases redheads), Seitan (reads as Satan), Banger (ambiguous slang), Fiesta (stereotype next to Chipotle), Supreme and Express (chain trademarks), Disaster, Mess, Regret, Guilt, Sin and Cheat (shame the eater). After generating every pair, the review removed nothing further; see `T16-names-review.txt`.
