# Shared contracts

Status: outline, 2026-12-02. Source of truth for behavior is the [design spec](../superpowers/specs/2026-11-30-slop-bowl-club-design.md); this file fixes the **interfaces** that parallel tasks build against. Where this file and the spec disagree, the spec wins and this file gets fixed in a `contract-change` PR. The exceptions are items marked **supersedes spec**: the wire format (C3), the placeholder-based ids (C2), the generated `ART_VERSION` and per-item placement seed (C6), and the `jpg` blob column (C11). The spec has been amended to match each of them.

## Why contracts come first

Parallel agents in separate worktrees cannot see each other's code. They can only agree on what they were handed. Every module that more than one task touches gets a contract that lands in Wave 1 (plan tasks T05 to T12), before any consumer starts.

The practices below follow Anthropic's published guidance on agent harnesses and Claude Code:

1. **Tests are the contract.** Each contract ships types, signatures and JSON golden fixtures plus a test suite under `tests/contract/`. Logic contracts land with that suite failing, while CI stays green:
   - Each stub module exports `export const __STUB__ = true`.
   - Contract tests use the helper `contractIt` (from `tests/contract/helpers.ts`), which runs as `it.fails` while the imported module still has `__STUB__`, and as `it` once it does not.
   - The implementer deletes `__STUB__` from their own file and never touches the tests. Implementers may not edit or delete contract tests or fixtures ([effective harnesses for long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents): "It is unacceptable to remove or edit tests"). Enforced by CODEOWNERS on `tests/contract/**` and `src/contracts/**`, plus the `contract-guard` CI job.
2. **Agree on "done" before building.** Each Jira task's "Done when" list is its sprint contract ([harness design for long-running apps](https://www.anthropic.com/engineering/harness-design-long-running-apps)). The PR template repeats it as a checklist, and each item carries evidence: command output, a test name or a screenshot path.
3. **Machine-readable state is JSON**, not prose: codec vectors, golden macros, the registry lock and fixture states.
4. **Rules that must always hold are code, not prose:** TypeScript `strict`, ESLint import boundaries, CI jobs and hooks. CLAUDE.md only points at them.
5. **One owner per file.** Every file has exactly one owning task in the plan. Shared registries are generated from per-item files, so two tasks never edit the same list (see C6).

## Stubs and hand-off

A contract task creates stub files for modules that later tasks implement. Every stub is a **safe fake**, not a throw:
- In-memory storage, no-op analytics, haptics and audio, and a history adapter that only calls `onPop`.
- Logic stubs return a typed placeholder (an empty list, a zero `Macros` value, or `"Untitled slop"`) and export `__STUB__ = true`. Their contract tests expect failure until the implementer removes the flag.

Consumers therefore never crash on an unimplemented dependency. **Ownership of a stub passes to the implementer named in its contract's header** (for example C3: T07 to T13). From then on, the contract task never touches it again.

## Contract-change protocol

- A contract changes only in a PR labeled `contract-change` that touches only `src/contracts/**`, the contract's own module signature and `tests/contract/**`.
- That PR needs the owner's approval.
- After it merges, every open PR that consumes the contract rebases, and CI re-runs.
- Additive changes (a new optional field or a new export) are fine. Renames or removals need a deprecation in the same PR and must update every caller.

## Import boundaries (ESLint `no-restricted-imports`, CI-enforced)

| Layer | May import | Must not import |
|---|---|---|
| `src/contracts`, `src/data`, `src/lib` | each other | React, DOM globals, `gsap`, `worker/`, `src/components` |
| `src/state` | contracts, data, lib, platform, `react` | DOM globals directly (go through platform), `gsap`, components |
| `src/art`, `src/motion` | contracts, data, lib, `gsap` | components, `worker/` |
| `src/platform` | contracts | components, state |
| `src/audio`, `src/share` | contracts, data, lib, art, motion, platform, state | components (except `src/share` may import `src/components/Toast` `toast()`), `worker/` |
| `src/styles` | nothing (CSS and the token constants) | everything |
| `src/dev` | everything in `src/` | `worker/`; never imported by production code paths |
| `src/components`, `src/pages` | everything in `src/` | `worker/` |
| `worker/` | contracts, data, lib, `src/art/version.ts` | React, components, state, motion, platform |
| `scripts/` | anything | nothing is restricted |

`src/lib` and `src/data` run in three places: the browser, the Worker and Node scripts. That makes the pure-code rule load-bearing: the Worker has a 10 ms CPU budget and no DOM.

---

## C1. Domain types and constants (task T05)

**Files:** `src/contracts/domain.ts`, `src/contracts/constants.ts`. **Tests:** `tests/contract/constants.test.ts`.

`domain.ts` carries the spec's Data model types verbatim (`Allergen`, `Diet`, `Macros`, `Form`, `ProteinFamily`, `FoodType`, `Ingredient`, `SauceComponent`, `SaucePreset`, `Img`, `ArtEntry`, `Portion`, `Pick`, `Sauce`, `Bowl`), plus:

```ts
export type Step = "base" | "protein" | "veg";
export type BuilderStep = Step | "sauce";
export type Slot = SauceComponent["slot"];
export type Unit = SauceComponent["unit"];
export type GrocerySection = "produce" | "protein" | "pantry";
export type Archetype = { slug: string; name: string; blurb: string; bowl: Bowl };
export type Filters = { diet: "all" | "vegan" | "vegetarian"; freeOf: Allergen[] };
export type DerivedBowl = {
  name: string; diet: Diet; allergens: Allergen[]; allergenMask: number;
  family: ProteinFamily; macros: Macros;          // one bowl, unrounded
  grams: Record<Step, number[]>;                  // per pick, in pick order, rounded
  sauces: { name: string; presetId: string | null; color: string; style: "drizzle" | "dollop" }[];
};
```

`constants.ts` holds the values copied from the spec:

| Constant | Value |
|---|---|
| `PORTION_MULT` | `{ light: 0.5, regular: 1, extra: 1.5 }` |
| `CATEGORY_GRAMS` | `{ base: 150, protein: 160, veg: 120, sauce: 40 }` |
| `SELECTION` | `{ base: {min:1,max:2}, protein: {min:1,max:2}, veg: {min:0,max:4}, sauce: {min:1,max:2} }` |
| `SLOT_LIMITS` | `{ base: {min:1,max:1}, heat: {min:0,max:2}, acid: {min:0,max:2}, sweet: {min:0,max:1}, aromatic: {min:0,max:3} }` |
| `MAX_SAUCE_COMPONENTS` | `9` |
| `ALLERGENS` | `["peanut","treenut","sesame","soy","gluten","dairy","egg","fish","shellfish"]`. Array index = bitmask bit. Append-only. |
| `DIET_RANK` | `{ vegan: 0, vegetarian: 1, omni: 2 }`. A bowl's diet is its highest rank. |
| `PROTEIN_FAMILIES` | 7 families in spec order |
| `SERVINGS` | `{ min: 1, max: 7 }` |
| `ROUTES` | `/`, `/build`, `/s/:code`, `/bowls/:slug`, `/about`, `/my`, (M2) `/feed`, `/b/:id`. The dev-only `/dev/fixture/:id` lives in `src/dev/routes.ts`, never in production code |
| `STORAGE_KEYS` | `local`: `sbc:v1:myBowls`, `sbc:v1:filters`, `sbc:v1:anonId`, `sbc:v1:uploaded`, `sbc:v1:sound`, `sbc:v1:shortcuts`, `sbc:v1:installSnoozeUntil`. `session`: `sbc:v1:draft` |
| `EVENT_NAMES` | `{ client: ["build_completed","share_image","share_link","image_saved","video_saved"], server: ["publish","rating"] }` as const; `export type EventName = (typeof EVENT_NAMES.client)[number]; export type ServerEventName = (typeof EVENT_NAMES.server)[number]` |
| `HEADERS` | `X-Anon-Id`, `X-Admin-Key`, `X-Turnstile-Token` |
| `TURNSTILE_ACTIONS` | `img`, `publish`, `rate` |
| `TURNSTILE_SITE_KEY` | `import.meta.env.VITE_TURNSTILE_SITE_KEY` (test key `1x00000000000000000000BB` invisible, locally and in CI). The widget loads lazily on the first `execute(action, cdata)` |
| `RATE_LIMITS` | images 30/h and 100/day, publishes 10/h, ratings 60/h, event batches 10/h, burst about 10 writes/min |
| `CAPS` | `{ imageObjects: 30000, imageBytes: { d1: 450_000_000, r2: 4_000_000_000 }, d1RowsWrittenSoft: 60000 }` |
| `PREVIEW` | `{ w: 1200, h: 630, maxBytes: 204800, quality: 0.8 }`; cards `story 1080x1920`, `square 1080x1080` |
| `BAYES` | `{ m: 3.5, C: 5 }` (M2) |
| `SITE_ORIGIN` | read from `import.meta.env.VITE_SITE_ORIGIN` (SPA, scripts) or `env.SITE_ORIGIN` (Worker); never hard-coded. Printed on share images, the video end card and the sitemap |
| `FORM_SOUND` | `{ grain: "rustle", chunk: "thud", slice: "plop", shred: "rustle", round: "plop", floret: "plop" }`; sauce `drizzle` plays `drizzle` and `dollop` plays `squelch` (a proposal; the values may change, but there is one table) |

Stored value shapes (`domain.ts`):

```ts
export type SavedBowl = { code: string; name: string; savedAt: number };   // My bowls entry
export type SoundName = "plop" | "thud" | "rustle" | "squelch" | "drizzle" | "pop" | "stamp" | "slam" | "error";
// sbc:v1:myBowls -> SavedBowl[] (newest first); sbc:v1:filters -> Filters; sbc:v1:sound -> boolean (true = sound and haptics on; default true)
// sbc:v1:uploaded -> string[] of imageKey(ver, code), so an ART_VERSION bump re-uploads
// sbc:v1:anonId -> string (UUID); sbc:v1:shortcuts -> boolean; sbc:v1:installSnoozeUntil -> number (ms)
// session sbc:v1:draft -> Bowl
```

Tests snapshot every constant, so a change shows up as a contract diff.

## C2. Catalog and registry (task T06)

**Files:** `src/data/registry.ts`, `src/data/ingredients.ts`, `src/data/sauces.ts`, `src/data/presets.ts`, `src/data/archetypes.ts`, `src/data/index.ts`. **Tests:** `tests/contract/catalog.test.ts`, lock file `tests/contract/registry.lock.json`.

```ts
export const REGISTRY: readonly { code: number; id: string; kind: "ingredient" | "sauce" }[];  // append-only
export const INGREDIENTS: readonly Ingredient[];        // UI order
export const SAUCE_COMPONENTS: readonly SauceComponent[];
export const PRESETS: readonly SaucePreset[];           // catalog order = matcher tie-break order
export const ARCHETYPES: readonly Archetype[];
export function ingredientById(id: string): Ingredient | undefined;
export function componentById(id: string): SauceComponent | undefined;
export function itemByCode(code: number): Ingredient | SauceComponent | undefined;
```

Invariants (tests):
- Counts: 8 bases, 17 proteins, 14 veg, 39 components, 20 presets, 12 archetypes.
- Codes are contiguous from 0 in the order of the spec's Ingredient list table: ingredients 0 to 38 (bases, proteins, veg), sauce components 39 to 77. 78 to 255 are unassigned.
- `SaucePreset.components` holds full component ids (`s-kewpie`, not `kewpie`).
- `registry.lock.json` matches `REGISTRY` for every existing entry. New entries may only be appended.
- Ids are unique across ingredients and components and are kebab-case.
- Every ingredient has all tags (category, group, foodType, prep, form, diet, allergens, aisle) and matches its row in the spec's Ingredient list.
- Every component with `slot: "base"` has a `style`.
- Every preset references existing components and obeys `SLOT_LIMITS`.
- Every archetype bowl passes `validateBowl` (C3).
- Extra check (not from the spec): `|kcal - (4P + 4C + 9F)| <= 15%` of kcal for every per-100 g entry, which catches typos in the data.
- `src/data/sources.ts: Record<string, number>` maps every ingredient and component id to its USDA FoodData Central id. A completeness test checks it.
- `tests/contract/catalog-spec.test.ts` parses the spec's Ingredient list tables and compares every tag with the data.
- Retired items (none at freeze) stay decodable. The codec's retired-item vector uses a test-only registry override (`tests/contract/registry.retired.json`); the production registry is untouched.

Ids must match the art placeholder file names already in `src/art/placeholders/` (`rice-jasmine`, `chicken-thigh`, `s-gochujang`, ...). The spec's example id `"rice-jas"` is superseded by the placeholder ids.

## C3. Codec and selection rules (task T07, implemented by T13)

**Files:** `src/lib/codec.ts`, `src/lib/rules.ts`. **Tests:** `tests/contract/codec.test.ts`, `tests/contract/rules.test.ts`, vectors `tests/contract/codec-vectors.json`, `tests/contract/registry.retired.json`.

```ts
export const CODEC_VERSION = 1;
export const MAX_CODE_LEN = 96;
export type RuleViolation =
  | { kind: "count"; step: BuilderStep; min: number; max: number; actual: number }
  | { kind: "slot"; sauce: number; slot: Slot; min: number; max: number; actual: number }
  | { kind: "duplicate"; step: BuilderStep | "component"; id: string }
  | { kind: "unknown"; id: string };
export function validateBowl(bowl: Bowl): RuleViolation[];             // [] = valid
export function validateSauce(sauce: Sauce): RuleViolation[];
export type DecodeError =
  | "too_long" | "bad_alphabet" | "truncated" | "bad_version"
  | "unknown_code" | "bad_portion" | "trailing_bits" | "rules";
export function encode(bowl: Bowl): string;                            // throws CodecError if validateBowl fails
export function decode(code: string): { ok: true; bowl: Bowl } | { ok: false; error: DecodeError };
export function isCanonical(code: string): boolean;                    // decode ok && encode(decoded) === code
export class CodecError extends Error { violations: RuleViolation[] }
```

**Wire format (pinned here; the spec leaves the bit layout open):**
- The stream is an MSB-first bit stream, and the output is base64url with no padding.
- Fields in order:
  - `version`: 8 bits.
  - For `base`, `protein` and `veg` in that order: `count` (4 bits), then `count` picks, each `code` (8 bits) and `portion` (2 bits: 00 light, 01 regular, 10 extra).
  - `sauceCount` (4 bits), then for each sauce `componentCount` (4 bits) and the component codes (8 bits each), sorted ascending.
- The stream is padded with zero bits to a byte boundary. Non-zero padding fails decode with `trailing_bits`.
- The worst case (2 bases, 2 proteins, 4 veg, 2 sauces of 9) is 256 bits, so 32 bytes or 43 characters, within `MAX_CODE_LEN`.
- Pick order and sauce order are preserved. Components within a sauce are sorted by code.
- Both the Worker meta and `Build.tsx` treat a code that decodes but is not canonical (`!isCanonical`) as invalid.

**Edge rules:**
- An id that exists but belongs to another step (or a component used as a pick) is `{ kind: "unknown" }`, and decode returns `unknown_code`.
- Any bits after the last field beyond byte padding, including whole extra bytes, are `trailing_bits`.
- The retired-item vector runs with `vi.mock("src/data/registry")` loading `tests/contract/registry.retired.json`.

**Vectors** (`codec-vectors.json`): `{ valid: [{ name, bowl, code }], invalid: [{ name, code, error }] }`. The valid set covers all 12 archetypes, the worst case, every portion value, a retired item and two sauces in both orders (two codes). The invalid set covers every `DecodeError`, including a 97-character string, `+` and `/` characters, version 2, code 255 unassigned, portion `11`, a 5th veg and a sauce with 2 bases.

## C4. Derivations: pure logic (task T08, implemented by T14 to T16)

**Files** (safe-fake stubs with signatures): `src/lib/grams.ts`, `fractions.ts`, `macros.ts`, `matcher.ts`, `colormix.ts`, `diet.ts`, `filters.ts`, `rng.ts`, `name.ts`, `grocery.ts`, `surprise.ts`, `derive.ts`, `score.ts` (M2; passes to T49). Also `src/lib/live.ts` (passes to T14): `liveBowl(bowl: Bowl): { macros: Macros; grams: Record<Step, number[]>; sauces: DerivedBowl["sauces"] }`, which works on partial bowls (no encode). **Tests:** `tests/contract/derive.test.ts` with `tests/contract/golden-archetypes.json`, plus one contract test file per module.

```ts
// grams.ts: category total split equally, then x PORTION_MULT, Math.round (0.5 rounds up)
export function pickGrams(bowl: Bowl): Record<Step, number[]>;          // 2 bases, one extra -> [113, 75]
// fractions.ts: steps: tsp 1/4, tbsp 1/2, cup 1/4, clove 1/2, piece 1/2; never below one step
export function roundAmount(amount: number, unit: Unit): number;
export function formatAmount(amount: number, unit: Unit): string;       // 1.5, "tbsp" -> "1 1/2 tbsp"
export type RecipeLine = { id: string; name: string; amount: number; unit: Unit; display: string; grams: number };
export function sauceRecipe(sauce: Sauce, servings?: number): RecipeLine[];  // scaled so grams total 40 per serving
// macros.ts: per bowl, unrounded; display rounds kcal and grams to integers, fiber to 1 decimal
export function bowlMacros(bowl: Bowl): Macros;
export function roundMacros(m: Macros): Macros;
// matcher.ts: all preset components present with at most 1 extra; tie: most matched, fewest extras, catalog order
export function matchPreset(sauce: Sauce): SaucePreset | null;
export function sauceName(sauce: Sauce): string;                        // preset name or "<Flavor>-<flavor> <base> sauce"
// colormix.ts: geometric mean in linear light weighted by colorWeight, like paint; returns "#rrggbb"
export function mixColor(sauce: Sauce): string;
export function sauceStyle(sauce: Sauce): "drizzle" | "dollop";         // from the base component
// diet.ts
export function bowlDiet(bowl: Bowl): Diet;
export function bowlAllergens(bowl: Bowl): Allergen[];                  // ALLERGENS order, unique
export function allergenMask(list: Allergen[]): number;
export function bowlFamily(bowl: Bowl): ProteinFamily;                  // first protein's family
// filters.ts
export function itemAllowed(item: Ingredient | SauceComponent, f: Filters): boolean;
export function presetAllowed(p: SaucePreset, f: Filters): boolean;
export function filterConflicts(bowl: Bowl, f: Filters): { id: string; reasons: Allergen[] | ["diet"] }[];
// rng.ts
export function seedFrom(code: string, salt?: string): number;         // FNV-1a 32-bit
export function mulberry32(seed: number): () => number;
// name.ts: deterministic from encode(bowl); word lists in src/data/names.ts (owned by T16)
export function bowlName(bowl: Bowl): string;
// grocery.ts
export type GroceryLine = { section: GrocerySection; id: string; name: string; qty: string };
export function groceryList(bowl: Bowl, servings: number): GroceryLine[]; // grouped Produce, Protein, Pantry
// surprise.ts: respects filters; with probability 0.5 (rand() < 0.5) a fitting archetype, otherwise (or when none fits) a random valid bowl from the filtered catalog
export function surpriseBowl(f: Filters, rand: () => number): { bowl: Bowl; archetype: string | null };
// score.ts (M2, T49; declared now)
export function bayesScore(sum: number, count: number): number;          // (BAYES.C * BAYES.m + sum) / (BAYES.C + count)
// derive.ts: the one call the Reveal, the Worker and the scripts use
export function deriveBowl(bowl: Bowl): DerivedBowl;
```

**Macro sanity (spec):** every archetype at Regular, 1 serving, has 450 <= kcal <= 800. If one fails, the category totals get adjusted (a contract change) before any UI work.

**Filter semantics:** diet `vegan` allows vegan items only; `vegetarian` allows vegan and vegetarian items; `all` allows everything. `freeOf` excludes any item carrying one of the listed allergens. A preset is allowed only if all its components are.

**Golden file:** for each archetype, `golden-archetypes.json` holds code, name, diet, allergens, mask, family, rounded macros, grams and sauce names, so all three runtimes can be compared against one file. It is generated by T08 with `scripts/contract/golden.mjs`, an independent calculation from the spec's formulas that does not import `src/lib`. T16 later adds only the generated names, in a PR labeled `contract-change`. The values are frozen from then on, so the implementation is checked against a second, independent computation.

## C5. Bowl state (task T09, implemented by T17)

**Files:** `src/state/types.ts`, plus safe-fake stubs that pass to T17: `reducer.ts`, `selectors.ts`, `store.tsx`, `filters.ts`, `ui.ts`, `myBowls.ts`. **Tests:** `tests/contract/reducer.test.ts`.

```ts
export type Rejection = { target: { kind: "step"; step: BuilderStep } | { kind: "slot"; slot: Slot }; reason: "full" | "filtered"; at: number };  // at = seq when rejected
export type UndoEntry = { label: string; prev: BowlState };
export type BowlState = {
  bowl: Bowl; step: BuilderStep; servings: number;
  draft: { components: string[]; editing: number | null } | null;   // sauce station draft, kept on scrim close
  source: "new" | "shared" | "archetype" | "surprise" | "saved";
  edited: boolean; saved: boolean; revealed: boolean;
  rejection: Rejection | null; undo: UndoEntry | null; seq: number;
};
export type BowlAction =
  | { type: "toggle"; step: Step; id: string }
  | { type: "portion"; step: Step; id: string; portion: Portion }
  | { type: "step"; step: BuilderStep }
  | { type: "draftOpen"; index: number | null }
  | { type: "draftToggle"; componentId: string }
  | { type: "draftPreset"; presetId: string }
  | { type: "draftCommit" }
  | { type: "sauceAdd"; presetId: string }            // quick-pick preset from the Sauce step panel, no station
  | { type: "sauceRemove"; index: number }
  | { type: "load"; bowl: Bowl; source: BowlState["source"]; reveal?: boolean }   // /s/ uses reveal: true (lands on the Reveal after the replay)
  | { type: "reveal" } | { type: "edit" } | { type: "startOver" } | { type: "undo" }
  | { type: "servings"; n: number }
  | { type: "saved" };
export function reducer(s: BowlState, a: BowlAction): BowlState;      // pure; never throws
export const initialState: BowlState;
export function canNext(s: BowlState): boolean;
export function canReveal(s: BowlState): boolean;
export function canCommitDraft(s: BowlState): boolean;               // validateSauce(draft) is empty
export function liveSummary(prev: BowlState, next: BowlState): string | null;  // live-region text
```

React surface (T17, `src/state/*`):

```ts
export function BowlProvider(p: { initial?: BowlState; children: React.ReactNode }): JSX.Element;
export function useBowl(): { state: BowlState; dispatch: (a: BowlAction) => void; derived: DerivedBowl | null; live: ReturnType<typeof liveBowl> };  // derived is null until the bowl is valid; live is always set (meter, bowl colors)
export function useFilters(): [Filters, (f: Filters) => void];                     // src/state/filters.ts, persisted
// Overlay is defined in src/state/types.ts
export function useOverlay(): [Overlay, (o: Overlay) => void];                      // src/state/ui.ts, pushes history via platform
export function listBowls(): SavedBowl[]; export function saveBowl(code: string, name: string): void; export function removeBowl(code: string): void;  // src/state/myBowls.ts
```

Sauce rules: `draftToggle` on a full slot with max 1 (base, sweet) replaces the current pick; on a full slot with max over 1 it is a rejection. `draftOpen(i)` keeps the existing draft when `draft.editing === i`, otherwise it starts from sauce `i` (or empty for `null`).

Rules: going over a limit returns a state with `rejection` set and the bowl unchanged; cards are never disabled silently. `startOver`, `sauceRemove`, deselect-from-bowl and `load` (from Surprise me on a Reveal) set `undo`. Any change after a shared load sets `edited: true`; `saved` is set by the `saved` action. The Reveal shows "Someone's slop bowl" while `source === "shared" && !edited && !saved`. The store wrapper (T17) mirrors `bowl` to `sbc:v1:draft` in sessionStorage.

## C6. Art manifest, placement and export (task T10; implemented by T18, T24, T35, T44a to T44d)

**Files:** `src/art/types.ts`, `src/art/version.ts`, `src/art/manifest.ts` (generated), `src/art/placement.ts` (stub), `scripts/art/build-manifest.mjs`, the sidecar JSON schema `src/art/kit.schema.json`. **Tests:** `tests/contract/art.test.ts`.

- **One sidecar per item:** `src/art/kits/<id>/kit.json`, holding `ArtEntry` minus `src` paths, plus `placeholder: boolean` and, for generated art (the only kind the brand guide allows), a `generation` record: `model`, `baseModel`, `quantize`, `steps`, `width`, `height`, `seed`, the full `prompt` (equal to `credit.prompt`), the generation `date` (YYYY-MM-DD), the original's `source` (`<id>/seed-<n>.png`, relative to the run folder; originals never enter the repo) and the `pipeline` choices (`kind`, and as the item needs them `crop`, `drop`, `open`, `gaps`, `tilt`, `area`, `rim`, `empty`, `round` and `vessel`), so `npm run art:pipeline -- --rerun --run <folder with the originals>` rebuilds the same bytes from the record (T55, T65). `tilt` is required on a portion, `rim` on the bowl, and `vessel` (which empty bowl or ramekin, by id and seed, from `scripts/art/pipeline/vessels.json`) on a base and a sauce chip; a rerun stops when that file has moved to another seed. The choices are described at the top of `scripts/art/pipeline/run.mjs`. `npm run art:lint` requires the record on every generated kit; the manifest build validates it when present. `src/art/manifest.ts` and `src/art/credits.json` are **generated at build time** by `npm run art:manifest`, which runs from `predev`, `prebuild`, `pretypecheck`, `prelint`, `pretest` and `preverify`. Both files are gitignored, so parallel art tasks never conflict on them. The About page and `dist/credits.txt` render the per-asset credits from `credits.json`. `docs/credits.md` keeps only the hand-written sections.
- **Placeholder fallback:** an id with no kit gets `placeholder: true` and a hero from `placeholders/<id>.webp` (ingredients) or `placeholders/sauces/<id>.svg` (components). `SHARED_ART_IDS = ["bowl", "cup", "bottle"]`; `cup` and `bottle` fall back to a vector stub until T44d. Placeholders have no portion or base, so the bowl draws their hero: cropped round in a topping's spot, or into the food surface for a base, with the same geometry as real kits.
- **A kit is one image per item, plus its hero (T55, brand guide section 7, Plating):** a topping kit holds one arranged `portion` cutout, trimmed so its bottom edge is the resting line; a base kit holds one `base` image, the food surface alone, without a bowl. There are no piles, no pieces and no atlas. `ArtEntry` is `{ id, hero, portion?, base?, dominant, credit }`. The art image type takes an optional 1x `src`, `src1x`, for list rows.
- **Kit files:** `src/art/kits/<id>/` holds `kit.json` and, each at 2x and as an `@1x` twin at half size: `hero.webp` always; `portion.webp` (a topping) or `base.webp` (a base). Heroes are composited, not generated, and transparent: cards supply the background. A topping's hero is its portion; a base's hero is a small deep bowl filled with that base, composited from the bowl asset; a sauce chip is its sauce surface set into the empty ramekin. Shared ids hold only `hero.webp`: the empty deep bowl and the sauce cup and bottle, as cutouts. **Tilt:** the pipeline records `pipeline.tilt` (vertical scale, default 0.8 for art drawn at the old camera, 1 for originals drawn at the new one, except `kimchi` and `beef-ground`, squashed further because at 1 they read as a ball); it is baked into the file, never applied in the browser. Budgets (2x WebP, `npm run art:lint`, part of `verify`): hero 320 by 240 px 25 KB (a sauce chip 320 px square); portion 384 px 45 KB; base 640 px 60 KB; bowl 960 px 80 KB; cup and bottle 384 px 45 KB. Cutouts and heroes have clear corners.
- **`ManifestEntry` is `ArtEntry & { placeholder }` (T56):** the bowl, motion and export code read `portion` and `base` directly; there is no renderer bridge.
- **`version.ts` is generated, not hand-edited:** `npm run art:manifest` also writes `src/art/version.ts` (gitignored) with `export const ART_VERSION: string`. The value is the first 8 hex characters of a SHA-256 over every input to a rendered preview: `src/art/**` (excluding generated files), `src/data/**`, `src/lib/{colormix,name,placement}.ts`, `src/styles/tokens.ts` and the font files. Any art change, including placement or export code, gives a new version automatically. The SPA and the Worker come from the same build, so they always agree. Nothing to bump, no merge conflicts, and deploys never block. URLs carry it as `/img/v<ART_VERSION>/<code>.jpg`.
- **Bowl coordinate system:** SVG `viewBox="0 0 1000 1000"`. The camera is fixed, slightly above the bowl, with no perspective: a circle on the food is an ellipse `CAMERA.tilt` (0.54) as tall as it is wide ([design](../superpowers/specs/2026-12-22-drawn-look-deep-bowl-design.md#camera-and-geometry)).
  - Toppings sit in spots on a tilted ring, clockwise from the back, proteins first, then veg, each in pick order. For `n` toppings the first spot is at `180 / n` degrees and the rest share the ring evenly. Angles are in degrees, 0 at the back, increasing clockwise: `x = 500 + r * sin(θ)`, `y = RING.cy - 0.54 * r * cos(θ)`, with `r = RING.radius[n - 1]`. Portion width at Regular is `RING.size[n - 1]`.
  - `Spot.x` and `y` are the portion's **resting point** in viewBox units, `rot` a small tilt in degrees (0 before jitter; portions do not turn to follow the rim) and `size` the portion's width at Regular. Portion scale and jitter apply around the resting point.
  - **Drawing order** is back to front: `drawOrder` sorts spot indices by `y`, ties by `index`. Layer ids stay in pick order.
  - **Layers, back to front:** `surface` (the table shadow, one flat ellipse), `bowl` (the empty deep bowl), the bases, the toppings (each a contact shadow, the portion, then a strip of the base under it), sauce, steam, effects. The food layers share one clip (`foodClipPath`): open above the rim's widest line, following the inner rim ellipse below it. Shadows are flat ellipses with no blur.
  - **Visibility limits**, for 1 to 6 toppings at Extra with maximum jitter: each contact shadow stays inside the inner rim ellipse; no portion's image crosses the canvas edge; the front lip hides none of a portion; every portion stays at least 65% visible with all at Regular and at least 40% with all at Extra, measured on an ellipse fitted to the portion's image box. These replace any limit on how much neighbors overlap. `RING` values may be tuned only inside these limits.
  - **Sauce** geometry is drawn in the sauce's own frame (`src/art/sauceShapes.ts`, generated) and placed on a topping by `src/art/saucePlacement.ts`.

```ts
export const CAMERA = { tilt: 0.54, jitterDeg: 2, maxAspect: 0.95 } as const;
export const BOWL = {
  size: 1000, cx: 500,
  rim: { cy: 420, rx: 400, ry: 215 },
  image: { x: 75, w: 850, foot: 900 },
  shadow: { cx: 525, cy: 868, rx: 293, ry: 52 },
} as const;
export const RING = {
  cx: 500, cy: 470,
  size: [400, 396, 360, 330, 295, 280],
  radius: [0, 164, 190, 203, 213, 230],
} as const;
export const SHARED_ART_IDS = ["bowl", "cup", "bottle"] as const;
export type Spot = { index: number; x: number; y: number; rot: number; size: number }; // x,y = resting point
export function spotLayout(count: number): Spot[];                     // count 0..6
export function floorLayout(baseCount: 1 | 2): { half: "full" | "left" | "right" }[];
export function placePortion(a: { itemId: string; spot: Spot }): Spot;  // seed = seedFrom(itemId, String(spot.index)) picks only rot +-2 degrees (CAMERA.jitterDeg) and size +-4%: stable while picking, identical in live bowl, replay and export
export function pileScale(portion: Portion): number;                   // a topping's Portion scale: light 0.7, regular 1, extra 1.15; bases fill the bowl at every portion
export function drawOrder(spots: readonly Spot[]): number[];           // indices sorted by y, ties by index
// src/art/geometry.ts: pure, shared by the live bowl, replay, cards, link images and video
export function portionBox(img: { w: number; h: number }, size: number): Box;  // origin at the resting point, so y = -h
export function restShadow(size: number): { cx: number; cy: number; rx: number; ry: number };
export function foodClipPath(): string;
export function baseUnder(spot: Spot, baseCount: 1 | 2): "full" | "left" | "right";
export function frontStrip(size: number): string;                      // path, local to the spot
export function projectY(y: number): number;                           // RING.cy + (y - RING.cy) * 0.54
export function hitBox(img: { w: number; h: number }, size: number): Box;
export function getArt(id: string): ArtEntry & { placeholder: boolean };
// src/art/export/card.ts (T35): browser only; T36 and T45 consume
export function renderCard(kind: "story" | "square" | "preview", bowl: Bowl, derived: DerivedBowl): Promise<Blob>;  // PNG for story/square, JPEG for preview
// Video (T45) seeks masterReplay on the hidden DOM export copy; it does not use the SVG string.
// src/art/export/svg.ts (T35): pure, no DOM; used by Node renders (T37) and tests. imageData is keyed by Img.src
export function renderBowlSvg(bowl: Bowl, derived: DerivedBowl, opts: { size: number; images: "href" | "data-uri"; imageData?: Record<string, string> }): string;  // end state of the bowl as one SVG string
```

**Layer ids:** the DOM contract between the bowl, motion, export and tests. They are `data-layer` attributes: `surface`, `bowl`, `floor-0`, `floor-1`, `wedge-<n>`, `sauce-0`, `sauce-1` and `steam`. `wedge-<n>` keeps its name but is topping spot `n` (T56), numbered in pick order whatever the drawing order. `surface` is the table shadow. Inside a topping layer the `data-part` names are `spot`, `portion`, `pose`, `shadow` and `front` (the base strip); bases are `base`. Inside a sauce layer one group carries `data-look` (`zigzag`, `mound`, `blanket`, `glaze` or `wet`), `data-color` and, when it has one, `data-pool` (`left`, `right` or `puddle`: a sauce on the base alone), and in the live bowl `data-target`, the key of the topping it lies on; its `data-part` names are `shade`, `body`, `drips`, `pool` and `highlight`. Each floor and wedge layer has `data-item` and `data-portion` attributes.

## C7. Motion (task T10; implemented by T25; T19 is a throwaway spike)

**Files:** `src/motion/types.ts`, `src/motion/registry.ts` (stub). **Tests:** `tests/contract/motion.test.ts` (jsdom; labels and durations only).

```ts
export type EntranceCtx = { layer: SVGGElement; itemId: string; form: Form; portion: Portion; spot: Spot | null; reduced: boolean };  // spot: null for a base
export type EntranceFn = (ctx: EntranceCtx) => gsap.core.Timeline;    // labels "land" and "settle"; ends at "end"
// T60: "land" is the contact drawing, "settle" ends the move (<= 0.7 s), "end" ends the tail (<= 0.6 s after settle)
export const ENTRANCES: Record<Form, EntranceFn>;
export const SAUCE_ENTRANCE: Record<"drizzle" | "dollop", (layer: SVGGElement, color: string, reduced: boolean) => gsap.core.Timeline>;
export function play(key: string, tl: gsap.core.Timeline): void;      // running pick and sauce entrances jump to their end first (T60)
export function exit(key: string): Promise<void>;                     // reverse at 1.5x, then fade; kills if mid-entrance
export function masterReplay(root: SVGSVGElement, bowl: Bowl, opts: { maxSeconds: 4; reduced: boolean }): gsap.core.Timeline;
export function finishAll(): void;                                    // interruptibility: everything to progress 1
```

Every squash, scale and grow has its origin at the portion's resting point, and the contact shadow stays on the food, appearing at `land`. The base rises into place, a slice slides in from behind its spot, and a round tilts in from the nearer side of the bowl ([design](../superpowers/specs/2026-12-22-drawn-look-deep-bowl-design.md#motion), brand guide section 6). Sauce entrances read the look from the layer's `data-look`, so both keys of `SAUCE_ENTRANCE` pour the same way: `zigzag` and `mound` settle in 640 ms, `blanket` and `glaze` in 680 ms, `wet` in 600 ms. A pour may add masks, copies and a falling stream marked `data-pour`; they exist only while it runs, and at its end the layer is exactly the static drawing. A sauce whose topping moves glides in the same `bowl:reflow` and is not poured again. When the topping it goes to is new, it waits for that entrance's `land` and then moves under `bowl:sauce-<index>`; a new sauce waits for its `settle`. New sauces of one change play in one timeline, under the first one's `sauce:<index>`. A copy of an old sauce is marked `data-under` while it is covered.

Keys are `<step>:<id>` and `sauce:<index>`. Under `reduced`, every entrance is a single 150 ms opacity fade. `finishEntrances()` jumps running pick and sauce entrances to their end (a removal, Portion change or step change calls it). Effects (`src/motion/effects.ts`) play only where the svg has a `data-fx-host` group, so exports never get them.

## C8. Design tokens (task T11)

**Files:** `src/styles/tokens.css`, `src/styles/tokens.ts` (the same values for canvas and export code). Names are frozen in Wave 1; values may change when the brand is decided, and only `tokens.css` and `tokens.ts` change when they do.

| Group | Names (values from the spec where it gives them) |
|---|---|
| Color | `--c-surface`, `--c-card`, `--c-ink`, `--c-ink-2`, `--c-accent`, `--c-accent-ink`, `--c-focus`, `--c-danger`, `--c-allergen-<allergen>` x9, `--c-diet-<diet>` x3, `--c-line` `#3d2614` (drawn outline), `--c-card-shade` `#eadcc2`, `--c-accent-shade` `#96300f`, `--c-selected` `#fff3e4` |
| Space | `--s-1..--s-6` = 4 / 8 / 12 / 16 / 24 / 32 px; `--gutter` 16 px |
| Zones | `--z-header` 44, `--z-meter` 40, `--z-tabs` 40, `--z-steprow` 40, `--z-actionbar` 60; bowl zone 40% / 28% / 112 px (short phones 36% / 24% / 96 px; caps 360 / 260 at 430 to 599 wide) |
| Breakpoints | `bp.xs` 360, `bp.phoneL` 430, `bp.tablet` 600, `bp.desktop` 1024, `bp.wide` 1280, `bp.xl` 1600, `bp.shortH` 700 (height); content max 1440 |
| Targets | `--tap-min` 44 px, `--tag-min` 24 px, card body to portion gap 8 px |
| Type | `--f-display`, `--f-body`, `--f-mono`; sizes `--t-1..--t-6` |
| Shape | `--r-card`, `--r-pill`, `--shadow-table` (the one shared soft shadow, light from the upper left) |
| Motion (`tokens.ts` `MOTION`) | press 80 ms at scale 0.96; swap out 100 ms and stagger 30 ms (max 8); flip 250 ms; toast in 200 ms, hold 2000 / 5000 ms; reduced fade 150 ms; replay max 4000 ms; signature beats under 600 ms; live-region debounce 400 ms; undo 5000 ms; first-visit wiggle at 4000 ms |
| Z-index | `--zi-sheet`, `--zi-popover`, `--zi-toast`, `--zi-scrim` |

## C9. UI component props and fixtures (task T11)

**Files:** `src/contracts/ui.ts` (the prop types for every component in the spec's Repo layout, plus `Overlay`, `FixtureFlags`, `FixtureId`), `src/dev/fixtures/*.ts`, `src/dev/FixtureRoute.tsx`. Visual baselines: `tests/visual/__screenshots__/<fixtureId>-<width>.png`. A single spec file (T46) iterates over every fixture, so UI tasks add a fixture file and baselines without touching T46's specs. **Tests:** `tests/contract/fixtures.test.ts`.

- **Props:** each component's props type lives in `ui.ts`, so cards, the bowl, the meter and so on can be built in parallel and composed in T30a without guessing. Event props are verbs (`onToggle`, `onPortion`, `onRemove`), and data props are domain types (`Ingredient`, `Pick`, `DerivedBowl`), never pre-formatted strings.
- **Routes:** each route maps to one lazy page module with an `export default` component:

  | Route | Module | Final owner |
  |---|---|---|
  | `/` | `src/pages/Landing.tsx` | T38 |
  | `/build`, `/s/:code` | `src/pages/Build.tsx` (also the shared-code load and the "This bowl hit the floor" screen) | T30a (T30b, T30d, T36, T45 and T51 within their edit scopes) |
  | `/bowls/:slug` | `src/pages/Archetype.tsx` | T41 |
  | `/about` | `src/pages/About.tsx` | T42 |
  | `/my` | `src/pages/My.tsx` | T39 |
  | `/feed` | `src/pages/Feed.tsx` | T52 |
  | `/b/:id` | `src/pages/Published.tsx` | T51 |

  T21 creates every page as a stub, wires all routes once in `src/router.ts`, and hands each stub to its final owner. No page task edits the router.
- **Shared UI types** (`ui.ts`): re-exports `Overlay` from `src/state/types.ts` (defined there by T09: `"filters" | "legend" | "sauce" | "popover" | "share" | null`); `export type FixtureId = string` (a wireframe id plus an optional `-<variant>`); `export type FixtureFlags = { offline?: boolean; noWebShare?: boolean; firstVisit?: boolean; standalone?: boolean; art?: "placeholder" | "kits" }`. Screen and export baselines force `art: "placeholder"`, so art kits never change UI baselines. Each kit task owns its own baselines `tests/visual/__screenshots__/kit-<id>-*.png` (hero and portion or base rendered alone, plus one bowl with that item).
- **App entry:** `App(props: { initialPath?: string; initialState?: BowlState; filters?: Filters; overlay?: Overlay; flags?: FixtureFlags })`. Fixtures and tests mount the real app through it.
- **Toast API** (T29, `src/components/Toast/index.ts`): `toast(o: { text: string; undo?: () => void; hold?: "short" | "long" }): void`. `ToastHost` and `OfflineBanner` are mounted by T30a, so the shell (T21) never depends on T29.
- **Shared primitives** (T21a): `Sheet`, `Popover` and `Scrim` with focus trap, drag-to-close and history push via `useOverlay`. Every sheet and popover in the app uses them.
- **Share entry points** (stubs created by T11, passed to T36): `src/share/index.ts` exports `schedulePreviewUpload(code: string, bowl: Bowl, derived: DerivedBowl): void` (called by the Reveal on mount) and `getTurnstileToken(action: string, cdata: string): Promise<string | null>`; `src/components/ShareSheet/` exports `ShareSheet(props: ShareSheetProps)`. T30a and T28 call these from day one; the stubs do nothing.
- **Extension points:** `RevealProps.onPublish?` (M2, T51). `ShareSheetProps.onSaveVideo?`, backed by `exportVideo(bowl: Bowl, opts: { onProgress(p: number): void; signal: AbortSignal }): Promise<Blob>` in `src/share/video/index.ts`. T36 creates it as a stub; T45 owns it.
- **Test ids:** `data-testid="<component>-<part>[-<id>]"`, for example `card-rice-jasmine`, `card-portion-extra`, `protein-meter-value`, `tab-protein`, `sheet-filters`, `toast`.
- **Zone ids vs component ids:** BuilderLayout's zone ids (`header`, `bowl`, `meter`, `tabs`, `steprow`, `grid`, `actionbar` and the other zone wrappers) belong to the layout. A component mounted in a zone never reuses its zone's id. Every id a component renders starts with the component's own name in kebab case: `ProteinMeter` renders `protein-meter`, `protein-meter-value`, `protein-meter-fill`, `protein-meter-tick-<g>`, `protein-meter-count` and `protein-meter-<macro>[-count]` (renamed from `meter-*` in T30a). A new component whose name would equal a zone id adds a qualifier the same way.
- **Fixtures:** one file per fixture, `src/dev/fixtures/<id>.ts`, default-exporting a `Fixture`. They are collected with `import.meta.glob`, so there is no index file to edit. The owner is the task that builds the screen; T11 creates entries for the screens that exist in Wave 1. `Fixture = { id: FixtureId; route: string; state: BowlState; filters?: Filters; overlay?: Exclude<Overlay, null>; viewport?: { w: number; h: number }; scroll?: number; flags?: FixtureFlags; expect?: { visible?: string[]; order?: string[]; zones?: Record<string, number>; bowlZone?: { pctOfViewport: number } }; wireframe?: string; spec?: string; harness?: "app" | "primitives" }`. `harness: "primitives"` renders a component gallery instead of the app, for T21a and other pieces built before the shell.
- **Fixture route:** `/dev/fixture/:id` renders the real app in that state with motion finished (`finishAll()`, reduced motion forced), fonts awaited and the RNG seeded. It is built only when `import.meta.env.DEV` or `vite build --mode fixtures`, and is never in the production bundle (a CI check greps `dist/` for it).

## C10. Platform adapters (task T12)

**Files:** `src/platform/types.ts`, `src/platform/index.ts`, `src/platform/web.ts` (wiring only), and one stub per adapter (`storage.ts`, `share.ts`, `download.ts`, `audio.ts`, `haptics.ts`, `history.ts`, `analytics.ts`), implemented later by T17 (storage), T36 (share, download), T40 (audio, haptics), T21a (history) and T34 (analytics). **Tests:** `tests/contract/platform.test.ts` (in-memory fake).

```ts
export interface StorageAdapter { get<T>(area: "local" | "session", key: string): T | null; set(area: "local" | "session", key: string, v: unknown): boolean; remove(area: "local" | "session", key: string): void }  // memory fallback on throw
export interface ShareAdapter { canShareFiles(files: File[]): boolean; shareFiles(o: { files: File[]; title: string; text: string }): Promise<"shared" | "cancelled" | "failed">; shareLink(o: { title: string; url: string }): Promise<"shared" | "copied" | "cancelled" | "failed"> }
export interface DownloadAdapter { save(blob: Blob, filename: string): Promise<"saved" | "failed"> }
export interface HapticsAdapter { tap(): void }
export interface AudioAdapter { unlock(): Promise<void>; play(name: SoundName): void; muted(): boolean; setMuted(m: boolean): void }
export interface HistoryAdapter { push(kind: "sheet" | "reveal", onPop: () => void): void; pop(): void /* history.back() only if the top entry is ours (scrim, Esc, swipe close) */; replaceStep(step: BuilderStep): void; standalone(): boolean }
export interface AnalyticsAdapter { track(name: EventName): void }        // dedupes per page view; one sendBeacon("/api/events") on pagehide, max 20 names; failures silent
export interface Platform { storage: StorageAdapter; share: ShareAdapter; download: DownloadAdapter; haptics: HapticsAdapter; audio: AudioAdapter; history: HistoryAdapter; analytics: AnalyticsAdapter }
export function getPlatform(): Platform;                               // a Capacitor build swaps this one module
```

## C11. HTTP API, Worker env and storage (task T12)

**Files:** `src/contracts/api.ts`, `worker/env.ts`, `worker/store/types.ts`, `migrations/0001_m1.sql`, `migrations-images/0001_images.sql`. **Tests:** `tests/contract/api.test.ts`, `tests/worker/migrations.test.ts` (applies the migrations to local D1).

```ts
export type ApiErrorCode = "unauthorized" | "bad_request" | "invalid_code" | "not_canonical" | "stale_version" | "turnstile_failed"
  | "rate_limited" | "quota_exceeded" | "too_large" | "bad_image" | "exists" | "forbidden" | "not_found" | "internal";
export type ApiError = { error: { code: ApiErrorCode; message: string } };   // every non-2xx JSON body
export type Health = { ok: boolean; storage: "ok" | "error"; turnstile: "production" | "test"; quota: "ok" | "near" | "full"; artVersion: string; env: "production" | "preview" | "local" };
export type EventsBody = { names: EventName[] };                            // 1..20 -> 204
export type Stats = { day: string; events: Record<EventName, number>; rowsWritten: number; images: { count: number; bytes: number }; caps: typeof CAPS };
// M2 (declared now, built later)
export type PublishBody = { code: string; turnstile: string }; export type PublishRes = { id: string; existed: boolean };
export type FeedQuery = { sort: "top" | "new" | "protein"; window: "week" | "all"; family?: ProteinFamily; diet?: "vegan" | "vegetarian"; freeOf?: Allergen[]; cursor?: string };
export type FeedItem = { id: string; code: string; name: string; family: ProteinFamily; diet: Diet; allergens: Allergen[]; macros: Omit<Macros, "fiber">; avg: number; count: number; score: number };
export type FeedRes = { items: FeedItem[]; cursor: string | null };
export type RateBody = { stars: 1 | 2 | 3 | 4 | 5; turnstile: string };
```

| Route | Success | Errors |
|---|---|---|
| `HEAD /img/v:ver/:code.jpg` | 200 when stored, 404 when not (never the fallback) | none |
| `GET /img/v:ver/:code.jpg` | 200 stored, `immutable`; otherwise 200 with the family fallback (generic for an invalid code or stale version), `max-age=300` | 404 `no-store` only if no fallback is seeded yet |
| admin `PUT /api/admin/img/:key` | 201 upsert; seeding only: `key` must be in `DENY_KEYS(ver)` or a `fallbackKey`; used by `npm run seed` in the deploy job (wrangler cannot write blobs over 100 KB statements) | 401, 403, 413 |
| `PUT /api/img/v:ver/:code` | 201 | 400 `bad_image` / `invalid_code` / `not_canonical`, 409 `stale_version` / `exists`, 403 `turnstile_failed` / `forbidden` (deny-listed archetype key), 413 `too_large`, 429 `rate_limited`, 507 `quota_exceeded` |
| `POST /api/events` | 204 | 400, 429 |
| `GET /api/health` | 200, or 503 with `ok: false` when storage errors or when `ENVIRONMENT=production` and Turnstile is `test`. `quota` is `near` above 80% of any cap and `full` at the cap (site-health fails on `full`) | none |
| `GET /s/:code` | always 200: `index.html` via `env.ASSETS`, HTMLRewriter sets `meta[property=og:title]`, `og:description`, `og:image` (absolute: `${SITE_ORIGIN}/img/v<ART_VERSION>/<code>.jpg`) and `meta[name=robots]` `noindex`. `index.html` ships those tags with default values. Invalid code: the default tags, plus noindex | none |
| `GET /bowls/<slug>/og.jpg` | static asset written by the prerender | none |
| admin `GET /api/stats`, `DELETE /api/img/...` | 200 / 204, `no-store` | 401 `unauthorized` (missing or wrong key), 503 (secret unset, fails closed) |

**PUT check order** (cheap and CPU-free checks first):
1. Version equals `ART_VERSION`, else `stale_version`.
2. Decode the code.
3. Canonical form.
4. Deny list.
5. `Content-Length` at most 200 KB.
6. JPEG magic bytes and 1200x630 from the frame header.
7. `RATE_LIMITER` (per-minute burst).
8. D1 `limits` (hourly and daily).
9. Turnstile siteverify.
10. The `quota` row (the cap check; `ImageStore.usage()` is for stats only).
11. `putIfAbsent`.

**Worker helpers** (`worker/{limits,quota,turnstile}.ts`; created as safe stubs by T31, passed to T33):
- `checkLimit(env, ip: string, action: "img" | "events" | "publish" | "rating"): Promise<boolean>`
- `chargeQuota(env, rows: number, image?: { bytes: number }): Promise<"ok" | "drop">`
- `verifyTurnstile(env, token: string, action: string, cdata: string): Promise<boolean>`

T34 imports the first two.

```ts
export interface Env {
  ASSETS: Fetcher; DB: D1Database;
  IMAGES_DB?: D1Database; IMAGES?: R2Bucket;   // exactly one is bound, per the owner's storage decision (zero-cost default: IMAGES_DB)
  RATE_LIMITER: RateLimit; ENVIRONMENT: "production" | "preview" | "local"; SITE_ORIGIN: string;
  TURNSTILE_HOSTS: string;                     // comma list; siteverify hostname must equal one entry exactly
  TURNSTILE_SECRET: string; ADMIN_KEY: string; HMAC_KEY: string;
}
export interface ImageStore {                       // D1 now, R2 later: only worker/store/* changes
  has(key: string): Promise<boolean>;
  get(key: string): Promise<ArrayBuffer | null>;
  putIfAbsent(key: string, jpeg: ArrayBuffer): Promise<"stored" | "exists">;
  delete(key: string): Promise<void>;
  usage(): Promise<{ count: number; bytes: number }>;
}
// In src/contracts/api.ts (browser, Worker and scripts all import these):
export const imageKey: (ver: string, code: string) => string;   // "v<ver>/<code>.jpg"
export const fallbackKey: (ver: string, family: ProteinFamily | "generic") => string;  // "v<ver>/fallback/<family>.jpg"
export const DENY_KEYS: (ver: string) => Set<string>;          // imageKey(ver, encode(a.bowl)) for every archetype; PUT returns 403
export const SECURITY_HEADERS: Record<string, string>;         // CSP verbatim from the spec, nosniff, Referrer-Policy; read by the Worker and by the script that writes public/_headers
```

Migrations match the spec's D1 schema sketch. The images database holds one table, `images(key TEXT PRIMARY KEY, jpg BLOB NOT NULL, bytes INTEGER NOT NULL, created_at INTEGER NOT NULL)`. Previews are JPEG, so the spec's `png` column becomes `jpg`. `CAPS.imageBytes = { d1: 450_000_000, r2: 4_000_000_000 }`, picked by which binding exists.

## C12. Evidence and test layout (tasks T02, T11)

- **Test layout:**
  - `tests/contract` is frozen; changes need the `contract-change` label.
  - `tests/unit`: Vitest in jsdom.
  - `tests/worker`: `@cloudflare/vitest-pool-workers`.
  - `tests/e2e`: Playwright flows.
  - `tests/visual`: Playwright screenshots, see [visual-checks.md](visual-checks.md).
- **Commands every task can rely on:**
  - `npm run verify`: typecheck, lint, unit, contract and worker tests, build and size budget.
  - `npm run test:e2e`.
  - `npm run test:visual`.
  - `npm run art:manifest`.
- **Test-integrity guard:** `contract-guard` also fails on `.skip`, `.only`, `.todo`, `.fixme`, `.fails`, `skipIf` and `runIf` added anywhere in `tests/` outside `tests/contract/helpers.ts`.
- **PR evidence:** the PR body's Contract section lists each "Done when" item with its proof: a test name, a command and the tail of its output, or a screenshot path under `test-results/`. A reviewer (human or the Claude review workflow) rejects an item that has no evidence.
