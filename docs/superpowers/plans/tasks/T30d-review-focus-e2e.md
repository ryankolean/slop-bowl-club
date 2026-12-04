# T30d: Review Focus 1 and 4 e2e (SUMMIT-523)

The pinning e2e tests for Review Focus 1 (rapid or interrupting input during motion) and Review Focus 4 (filters that empty a step or conflict with the bowl). Spec: Animation choreography (rapid taps, Replay); Interruptibility; Data model > Diet and allergens. Contracts: C5 (store, draft), C7 (motion registry, `finishAll()`).

Owns: see the T30d row in the plan. New `tests/e2e/{rapid-taps,filters-edge}.spec.ts`; app fixes only inside the edit scopes, each starting from a failing e2e.

## Steps

- [x] Baseline `npm run verify` on the untouched branch (green; the first run hit a 1 s `findBy` timeout in `tests/unit/build-interactions.test.tsx` under machine load, passed alone and on the rerun).
- [x] `tests/e2e/rapid-taps.spec.ts`, full motion for real: `/build` and `/s/:code` (never the fixture route, which forces reduced motion), reduced motion off, Playwright's clock installed and paused before load and stepped by `runFor`, image decodes on the fake clock. Each case first proves the motion was mid-flight, then checks one layer per pick, no leaving layer, the same piece count as the bowl drawn without motion (no orphans), every layer, pile and piece at opacity 1 and in the place a motionless `/build` draws it, and nothing still moving after 6 s.
  - pick, unpick and repick before the entrance starts;
  - unpick mid-entrance, repick mid-exit, twice;
  - four quick picks on one step, one unpicked and repicked mid-entrance;
  - Next, or a tab, mid-entrance: finished one frame after the tap;
  - mid-replay on a shared link: Remix from the keyboard (no pointer-down) then a tab; Remix by tap then Next; the legend opened from the keyboard (the Reveal stays mounted, so only the navigation `finishAll()` can finish it); a tap on the Reveal.
- [x] Mutation check: with `watchNavigation(finishAll)` removed, the Next, tab and legend cases fail in both browsers. The Remix cases pin the outcome only: leaving the Reveal unmounts it and its cleanup finishes the replay either way.
- [x] `tests/e2e/filters-edge.spec.ts` on `/build`:
  - Vegan plus "Free of" sesame, soy and gluten through the sheet: each card step shows exactly its allowed cards and no empty state; Clear all brings the cards back;
  - chicken thigh and tofu in the bowl, then the strict filters: both wedges stay, flagged `data-filtered`, "filtered out" in their label and the warning badge; the sheet's allergen row warns with the reason; the one-tap remove takes the wedge and its warning out;
  - Surprise me on the Reveal with no archetype fitting (checked against `surpriseBowl` first): five surprises, each a bowl that passes `validateBowl`, holds nothing the filters exclude, shows no warning badge, and not all the same.
- [x] No app fix: no new spec failed on the current app, so none of the edit scopes was touched.
- [x] Each new spec `--repeat-each=10` on chromium and webkit.
- [x] `npm run verify`, `npm run test:e2e`.

## Findings for the owner

- The catalog never empties a step. No diet with any set of "Free of" chips (Vegan with all nine leaves 7 bases, 3 proteins, 12 veggies and 2 sauce bases) reaches "Nothing fits your filters" on `/build`, so Review Focus 4's expectation for sesame plus soy plus gluten with Vegan does not hold for the current data. The empty state and its Clear stay covered by the FilterBar unit test and the primitives e2e. `filters-edge.spec.ts` pins the real behavior instead (every step keeps its allowed cards).
- The sauce step on `/build` renders the SaucePad with no empty-state branch, though the spec's own example of an empty step is "no sauce base". Unreachable with today's catalog, so there is no failing e2e to start a fix from; it needs a decision if the catalog changes.
