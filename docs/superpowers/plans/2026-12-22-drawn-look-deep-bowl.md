# Drawn look and deep bowl Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every bowl is drawn as a deep bowl seen from slightly above, and every component is drawn in the same hand-inked style, on a clean page.

**Architecture:** One painted empty bowl, with separate food layers placed on a tilted ellipse, drawn back to front and clipped by the front lip. The pure geometry in `src/art` feeds the live bowl, cards, link images and video. Components get pre-drawn SVG frames through CSS `border-image`.

**Tech Stack:** React 19, Vite, TypeScript strict, CSS modules with tokens, GSAP, SVG, Vitest, Playwright, Node 26 art scripts.

**Spec:** [docs/superpowers/specs/2026-12-22-drawn-look-deep-bowl-design.md](../specs/2026-12-22-drawn-look-deep-bowl-design.md)

## Global Constraints

- Every PR targets the branch `drawn-look`, one task per PR, branch `t<NN>-<slug>`, title `<type>(T<NN>): <summary>`.
- `src/contracts`, `src/data`, `src/lib` and the pure files in `src/art` never import React, the DOM or `gsap`.
- Animate only `transform` and `opacity`, plus stroke draw-on. No SVG filter on anything that animates.
- Bowl: about 150 SVG nodes at most outside `<defs>`. Initial JS under 200 KB gzip. Lighthouse Performance and Accessibility at 0.9 or above.
- Contract tests: only the five named in the spec under "Retired contract tests" may be removed. Any other `it(` or `contractIt(` line in `tests/contract/` keeps its exact title, even when its values change.
- New tokens, exact: `--c-line` `#3d2614`, `--c-card-shade` `#eadcc2`, `--c-accent-shade` `#96300f`, `--c-selected` `#fff3e4`. No existing token value changes.
- No scenery, backdrop, paper texture or decorative props. No linen anywhere.
- Never name a studio, film, director or artist in code, prompts, sidecars, docs or copy. No em dashes. No emojis.
- Text, icons and food are never filtered or distorted. Frames never change an element's size.
- Zone heights, tap sizes, spacing, grid columns, breakpoints, `data-testid` values, copy and component props do not change.
- 375, 768 and 1280: `document.documentElement.scrollWidth === clientWidth` at 375, no console errors.
- Reduced motion, keyboard, screen reader text and forced colors keep working.
- Tests and dev runs are silent. Free tiers only. No new runtime dependency.
- Sauce look approved by the owner on 2026-12-23 (T73, T74). Nothing merges to `main` before both are in.

## Review Focus

1. **An item whose art is taller than it is wide** (kimchi, broccoli): it must not cross the canvas edge at Extra. Pinned in T62 (`portionBox` caps the height).
2. **Two bases with a topping resting on the seam:** the strip in front uses one base, not both and not neither. Pinned in T62 (`baseUnder`).
3. **Removing a topping while its popover has keyboard focus and the draw order changes:** focus lands on a real control, never on `body`. Pinned in T63.
4. **A list of 50 saved bowls on a phone:** only rows near the screen load bowl art. Pinned in T71.
5. **Windows high-contrast mode, or a frame file that fails to load:** every control still shows a border. Pinned in T66.

## File map

| Files | Responsibility | Task |
|---|---|---|
| `docs/brand/brand-guidelines.md`, `docs/factory/contracts.md`, master design spec and plan | the written rules | T61 |
| `src/art/{types,placement,geometry}.ts`, `layers.tsx`, `sauce.tsx`, `export/svg.ts` | camera, spots, layers; same bowl everywhere | T62 |
| `src/components/Bowl/*`, `src/components/Hero/*` | live editing, hit areas, focus | T63 |
| `src/motion/entrances/*`, `effects.ts`, `replay.ts`, `steam.ts` | entrances and effects at the new camera | T64 |
| `scripts/art/**`, `src/art/kits/**`, `src/art/placeholders/**`, `kit.schema.json` | pipeline, prompts, repaints, tilt | T65 |
| `scripts/frames/build.mjs`, `src/styles/{tokens,frames}.css`, `src/styles/frames/*.svg` | drawn frames | T66 |
| component CSS modules, group 1 | builder controls and cards | T67 |
| component CSS modules, group 2, and icons | sheets, panels, pages, icon set | T68 |
| `src/art/export/card.ts`, `scripts/render/*`, `src/share/video/draw.ts` | share cards, link images, video | T70 |
| `src/pages/*`, `BowlThumb.tsx`, `scripts/postbuild.d/12-bowl-pictures.mjs` | pictures on pages and in lists | T71 |
| `docs/superpowers/specs/2026-12-22-sauce-*` | sauce research and examples | T69 |
| baselines, reports | release checks | T72 |

Order: T61, T62, T63, T64 in sequence. T65 needs T62. T66 and T67 touch no file of theirs and may run alongside. T68 needs T63 (both own the Hero styles). T69 is research only and runs any time. T70 needs T62 and T65. T71 needs T62, T65, T67 and T68 (both own pages, My bowls and the feed). T72 is last.

---

### Task 61: Guide 2.0 and written rules

**Files:**
- Modify: `docs/brand/brand-guidelines.md` (principle; sections 3, 5, 6, 7, 8, 9, 12), `docs/factory/contracts.md` (C6, C7, C8), `docs/superpowers/specs/2026-11-30-slop-bowl-club-design.md` (Bowl composition, Animation choreography, Ingredient art, Sharing), `docs/superpowers/plans/2026-12-02-slop-bowl-club-implementation.md` (index and Owns rows T61 to T72)
- Create: the approved spec, its assets and this plan

**Interfaces:** Produces: the rule text later tasks cite. No code.

- [ ] **Step 1:** Replace each top-down, linen, wedge-fan and rim-following passage with the approved design's rule, linking the spec for numbers instead of copying tables. Bump the guide to 2.0, dated 2026-12-22.
- [ ] **Step 2:** In `contracts.md`, apply exactly the C6, C7 and C8 rows of the spec's "Contract changes" table and the signatures in this plan's T62 Produces block.
- [ ] **Step 3:** Add one row per task T61 to T72 to the master plan's index and an Owns table titled "Wave 8: drawn look", from this plan's Files blocks.
- [ ] **Step 4:** Run `bash -c "grep -niE 'top-down|from directly above|linen' docs/brand/brand-guidelines.md"`. Expected: only lines about the logo or that say the old rule ended. Run `npx prettier --check docs`. Expected: pass.
- [ ] **Step 5:** Commit `docs(T61): brand guide 2.0 and the drawn look rules`.

### Task 62: Camera, spots and layers

**Files:**
- Modify: `src/art/{types,placement,geometry}.ts`, `src/art/layers.tsx`, `src/art/sauce.tsx`, `src/art/export/svg.ts`, callers that stop compiling (smallest change only), `tests/contract/art.test.ts`
- Create: `src/dev/fixtures/b01.ts` (bowls with 1 to 6 toppings, both base counts, both sauce styles)
- Test: `tests/unit/{bowl-camera,placement,export-svg,export-svg-layers,contact-shadow,bowl-nodes}.test.ts(x)`

**Interfaces:**
- Produces, in `types.ts`:

```ts
export const CAMERA = { tilt: 0.54, jitterDeg: 2, maxAspect: 0.95 } as const;
export const BOWL = {
  size: 1000, cx: 500,
  rim: { cy: 420, rx: 400, ry: 215 },
  image: { x: 75, w: 850, foot: 900 },
  shadow: { cx: 525, cy: 868, rx: 293, ry: 52 },
} as const;
export const RING = {
  cx: 500, cy: 500,
  size: [430, 390, 355, 330, 320, 280],
  radius: [0, 200, 230, 225, 230, 230],
} as const;
export const SHARED_ART_IDS = ["bowl", "cup", "bottle"] as const;
export type Spot = { index: number; x: number; y: number; rot: number; size: number }; // x,y = resting point
```

- Produces, in `placement.ts` (signatures unchanged): `spotLayout(count)`, `placePortion({itemId, spot})`, `floorLayout`, `pileScale`; new `drawOrder(spots: readonly Spot[]): number[]` (indices sorted by `y`, ties by `index`).
- Produces, in `geometry.ts`: `portionBox(img: {w:number;h:number}, size: number): Box` (origin at the resting point, so `y = -h`), `restShadow(size: number): {cx:number;cy:number;rx:number;ry:number}`, `foodClipPath(): string`, `baseUnder(spot: Spot, baseCount: 1|2): "full"|"left"|"right"`, `frontStrip(size: number): string` (path, local to the spot), `projectY(y: number): number` (`500 + (y - 500) * 0.54`), `hitBox(img, size): Box`.
- Layer ids and `data-part` names stay: `wedge-<n>` by pick order, `spot`, `portion`, `pose`, `shadow`, `base`, `sauce-<n>`. New `data-part="front"` for the strip.

- [ ] **Step 1: Failing tests** in `tests/unit/bowl-camera.test.ts`, for n = 1 to 6:
  - "spots rest on the tilted ring": `deg = 180/n + i*360/n`; `x = 500 + r sin`, `y = 500 - 0.54 r cos`, `rot === 0`, to 1 decimal.
  - "an odd count puts one portion front and center": for 3 and 5, some spot has `x === 500` and the largest `y`.
  - "every shadow stays inside the rim at Extra with maximum jitter" (`size * 1.15 * 1.04`), measured against the rim ellipse.
  - "no portion crosses the canvas at Extra with maximum jitter", for images 400x300 and 300x600.
  - "every portion stays visible": sample a grid on the ellipse fitted to each 4:3 portion box, front ones covering back ones; at least 0.65 at Regular, at least 0.40 at Extra.
  - "the front lip hides no portion": every sampled point of every portion is inside `foodClipPath`'s region.
  - "a topping on the seam uses one base": `baseUnder` returns `"left"` for `x < 500` and `"right"` for `x >= 500` with two bases, `"full"` with one.
  - "a portion scales around its resting point": `portionBox(img, s)` has `y + h === 0` for s at 0.7, 1 and 1.15.
- [ ] **Step 2:** Run `npx vitest run --project unit tests/unit/bowl-camera.test.ts`. Expected: FAIL, missing exports.
- [ ] **Step 3:** Implement the constants and functions above. Ring values may be tuned only inside the limits; record any change in the PR.
- [ ] **Step 4:** Update `tests/contract/art.test.ts`: replace the five retired tests with "C6 camera" tests for `BOWL`, `RING`, the visibility limits, the shadow limit and `SHARED_ART_IDS`. Keep the `spotLayout` test's title line and change its expected values. Run `npm run test:contract`. Expected: PASS.
- [ ] **Step 5:** Failing render tests: drawing order equals `drawOrder` while ids stay in pick order; one shared food clip; table shadow instead of linen; each topping is shadow, portion, front strip; the live `Bowl` markup and `renderBowlSvg` agree on every transform; at most 150 nodes outside `<defs>` for 2 bases, 6 toppings and 2 sauces.
- [ ] **Step 6:** Draw the layers in the spec's order in `layers.tsx` and `export/svg.ts` from the same geometry functions. Shadows are flat `ellipse` fills with no blur. Sauce goes through `projectY`.
- [ ] **Step 7:** Run `npm test`, `npm run typecheck`, `npm run lint`. Expected: PASS. Commit `feat(T62): draw the bowl from slightly above`.

PR labels: `contract-change`, `visual-change`. The body lists the five removed tests by name.

### Task 63: Live bowl editing and hero

**Files:**
- Modify: `src/components/Bowl/{Bowl.tsx,Bowl.module.css,items.ts,reflow.ts,useBowlMotion.ts}`, `src/components/Hero/{Hero.tsx,Hero.module.css}`
- Test: `tests/unit/{bowl,bowl-reflow,bowl-hit}.test.tsx`, `tests/e2e/bowl-tap.spec.ts`

**Interfaces:** Consumes T62's `drawOrder`, `hitBox`, `portionBox`. Produces no new exports; component props are unchanged.

- [ ] **Step 1: Failing tests:**
  - "tab order follows drawing order, the summary stays in pick order".
  - "focus survives a reorder": focus topping 1, add a topping that reorders the drawing, `document.activeElement` is still topping 1's hit target.
  - "removing the focused topping moves focus to a control, never body".
  - "each hit area is at least 44 by 44 px at 375 wide" for 1 to 6 toppings in the open and picked zones.
  - e2e "tapping each of six portions opens its own popover", at a point nothing covers, and "each keeps 24 by 24 px uncovered at Regular".
- [ ] **Step 2:** Run them. Expected: FAIL.
- [ ] **Step 3:** Render in `drawOrder` with keyed nodes so React moves elements; restore focus in a layout effect if the move dropped it. Hit area and outline are a rounded rect from `hitBox`, keeping the outline colors and dashed filtered style. Reflow glides in straight lines with no rotation.
- [ ] **Step 4:** Run unit tests and `npx playwright test tests/e2e/bowl-tap.spec.ts`. Expected: PASS.
- [ ] **Step 5:** Commit `feat(T63): edit the deep bowl`.

### Task 64: Motion at the new camera

**Files:**
- Modify: `src/motion/entrances/{forms,sauce,shared}.ts`, `src/motion/{effects,replay,steam}.ts`
- Test: `tests/unit/{motion,effects,rebuild-replay}.test.ts`

**Interfaces:** Consumes T62's geometry. C7 signatures and the labels `land`, `settle`, `end` are unchanged.

- [ ] **Step 1: Failing tests**, one per row of the spec's Motion table: squash origin is the resting point (`svgOrigin "0 0"` on the spot group); the shadow does not move with the portion and appears at `land`; slice starts 8 u behind with 6 degrees; round tilts -10 to 0 from the nearer side (`x < 500` arrives from the left); base starts 14 u below at 0.94; reflow has no rotation; ticks sit along the front of the foot; full-bowl lines and sparkles lie on the rim ellipse; every end state equals the static bowl.
- [ ] **Step 2:** Run them. Expected: FAIL. Implement. Durations stay within 700 ms and 600 ms.
- [ ] **Step 3:** Run `npm test`. Expected: PASS. Commit `feat(T64): entrances for the deep bowl`.

PR label: `contract-change` if a `tests/contract/` value changes.

### Task 65: Art

**Files:**
- Modify: `scripts/art/pipeline/{kit,budgets,image,run}.mjs`, `scripts/art/prompts.json`, `docs/brand/tools/examples-art.json`, `src/art/kit.schema.json`, `scripts/art/{lint,build-manifest}.mjs`, `src/art/kits/**`, `src/art/placeholders/**`, `src/contracts/domain.ts` (`Img.src1x` and the `ArtEntry` comments only, contract C6), `src/art/types.ts` (the `KitPipeline` type only), new `scripts/art/pipeline/vessel.mjs` and `scripts/art/pipeline/vessels.json`
- Delete: `src/art/kits/linen`, the linen placeholder and its pipeline branch
- Test: `tests/unit/{art-pipeline,art-prompts}.test.ts`

**Interfaces:** Produces kits where `portion` is trimmed so its bottom edge is the resting line; `base` is the food surface alone at 800 by 430 proportions; `bowl` hero is the empty deep bowl; heroes are transparent; optional `src1x` on the image type. Pipeline option `tilt?: number` (vertical scale, default 0.8 for kept art, 1 for new-angle originals), recorded in the sidecar.

- [ ] **Step 1: Failing tests:** `tilt` scales height only and is recorded; the trimmed portion has opaque pixels in its last row; heroes have transparent corners; the bowl budget is 960 px and 80 KB; no id or kind named `linen`; prompts carry the new camera and shading words.
- [ ] **Step 2:** Run them. Expected: FAIL. Implement the pipeline changes.
- [ ] **Step 3:** Pick one seed per repainted item by the spec's pass list. Keep rejected seeds outside the repo.
- [ ] **Step 4:** Build all kits: 19 tilted, 3 from the mockup, 9 repainted, 4 bases cropped and squashed, 4 bases repainted, the bowl, and 39 sauce chips set into the new ramekin.
- [ ] **Step 5:** Run `npm run art:lint` and `npm test`. Expected: PASS. Review every kit at 72 px and in a six-topping bowl.
- [ ] **Step 6:** Commit `feat(T65): art for the deep bowl`.

PR labels: `contract-change`, `visual-change`.

### Task 66: Frames and tokens

**Files:**
- Create: `scripts/frames/build.mjs`, `src/styles/frames/<shape>-<state>-<1|2|3>.svg`, `src/styles/frames.css`
- Modify: `src/styles/{tokens.css,tokens.ts}`, `package.json` (script `frames:build`)
- Test: `tests/unit/frames.test.ts`

**Interfaces:** Produces `npm run frames:build` (`--check` exits 1 when a file is out of date) and CSS custom properties `--frame-card`, `--frame-card-selected`, `--frame-pill`, `--frame-pill-primary`, `--frame-pill-selected`, `--frame-sheet`, `--frame-circle`, `--frame-track`, `--frame-fill`, each with `-1`, `-2`, `-3`, plus the utility classes `.frame-card`, `.frame-pill`, `.frame-sheet`, `.frame-circle`, imported globally.

- [ ] **Step 1: Failing tests:** two runs are byte-identical; `--check` passes on the committed files and fails after one byte changes; colors in the SVGs come only from tokens; each SVG has a `viewBox`, no `filter`, `script`, `image` or text, and is under 3 KB; every `.frame-*` rule also sets a plain `border` and `background`; a `forced-colors: active` rule sets `border-image: none`.
- [ ] **Step 2:** Run them. Expected: FAIL. Implement with `mulberry32` from `src/lib/rng.ts` and a fixed seed. Outline wobble is at most 1.2 px at 2 px stroke; the shade sits at the lower right.
- [ ] **Step 3:** Variants are chosen by `:nth-child(3n+1|2|3)`. The frame sits behind content and adds no layout size.
- [ ] **Step 4:** Run tests. Expected: PASS. Commit `feat(T66): hand-drawn frames`.

PR labels: `contract-change` (C8 tokens).

### Task 67: Builder components

**Files:** Modify the CSS modules, and markup only where a frame needs an element, of: `IngredientCard`, `PortionControl`, `ServingsStepper`, `FilterBar`, `FiltersSheet`, `StepTabs`, `ProteinMeter`, `Legend`, `AllergenTags`, `SauceStation`, `SauceChip`, `SaucePad`, `SauceSummary`, `BuilderLayout`, and the shared button styles. Test: existing component tests, `tests/unit/ingredient-card.test.tsx`.

**Interfaces:** Consumes T66's classes and properties.

- [ ] **Step 1: Failing tests:** the card art area is 4:3 with `object-fit: contain` and no linen element; a selected card has the selected frame and a check badge; the disabled state has no shade; the focus ring is the existing 2 px blue outline.
- [ ] **Step 2:** Apply the spec's States and What changes where tables. Remove old borders, box-shadow rings and radii that the frame replaces.
- [ ] **Step 3:** Run `npm test`, typecheck and lint. Check `/dev/fixture/w02`, `w05`, `w07` and `w09` at 375, 768 and 1280. Commit `feat(T67): drawn builder components`.

PR label: `visual-change`.

### Task 68: Everything else, and icons

**Files:** Modify the CSS modules of `Sheet`, `Popover`, `BowlPopover` styles, `Toast`, `OfflineBanner`, `SystemStates`, `InstallCard`, `ShareSheet`, `VideoProgress`, `Reveal`, `MacroPanel`, `GroceryList`, `MyBowls`, `Feed`, `Header`, `Hero` buttons, and pages `Landing`, `Published`, `About`, `Archetype`, `Build`, `ShortcutList`; icon SVGs in `AllergenIcon.tsx`, `Spoons.tsx`, `Cup.tsx`, `MiniCup.tsx` and the header.

**Interfaces:** Consumes T66. Icon components keep their names and props.

- [ ] **Step 1:** Apply the same tables. Toast keeps its ink fill. The loading mark and logo do not change.
- [ ] **Step 2:** Redraw icons with a slightly uneven 2 px ink stroke in the same `viewBox`. Each stays recognizable at 16 px.
- [ ] **Step 3:** Run tests, axe (`npx playwright test --project a11y`) and a forced-colors check. Commit `feat(T68): drawn sheets, panels, pages and icons`.

PR label: `visual-change`.

### Task 69: Sauce research and examples

**Files:** Create `docs/superpowers/specs/2026-12-22-sauce-research.md` and `docs/superpowers/specs/2026-12-22-sauce-assets/`. No product code.

**Interfaces:** Produces, for the owner to approve: a viscosity level (thin, medium, thick) for each of the 39 sauce components, a rule for mixes, and one drawn example per level.

- [ ] **Step 1: Round 1, physics and food:** how viscosity, yield stress and surface tension show in how a sauce lands, spreads, drips and holds an edge; where common sauces fall. Cite sources.
- [ ] **Step 2: Round 2, drawing:** how hand-drawn animation shows liquid volume: outline weight, two-tone shade, highlight shape, edge, thickness at the rim, drips. Describe technique without naming a studio, film or artist.
- [ ] **Step 3: Round 3, fit:** test the findings against this bowl, live color mixing, the 150-node budget and motion without filters. Drop what cannot work.
- [ ] **Step 4:** Draw at least three concrete sauces, one per level, on the deep bowl in the real art, each alone and as a pair. Give two or three options where the look is open. Look at each render and redo weak ones.
- [ ] **Step 5:** Recommend one system, with what it costs to build. Commit `docs(T69): sauce research and examples`.

### Task 70: Sharing

**Files:** Modify `src/art/export/card.ts`, `scripts/render/{card,og,images}.mjs`, `src/share/video/draw.ts`. Test: `tests/unit/{export-card,render-og,video-frames}.test.ts`, `tests/e2e/export-render.spec.ts`.

**Interfaces:** Consumes T62's `foodClipPath` and `drawOrder`. Produces no new exports.

- [ ] **Step 1: Failing tests:** cards have no linen and have the table shadow on plain cream; the video drawer applies the food group's clip path; a video end frame matches the static bowl within the existing tolerance; `fadeFor` and `fadedImage` are gone.
- [ ] **Step 2:** Run them. Expected: FAIL. Implement. Layout, text and tags do not move.
- [ ] **Step 3:** Run unit and the export e2e. Expected: PASS. Commit `feat(T70): share the deep bowl`.

PR label: `visual-change`.

### Task 71: Pages and lists

**Files:** Create `scripts/postbuild.d/12-bowl-pictures.mjs`. Modify `src/pages/{Landing,Archetype,Published}.tsx` and their styles, `src/components/MyBowls/{BowlThumb.tsx,MyBowls.tsx}`, `src/components/Feed/FeedCard.tsx`. Test: `tests/unit/{landing,my-bowls-thumb,archetype-page,published-page}.test.tsx`, `tests/unit/bowl-pictures-postbuild.test.ts`.

**Interfaces:** `BowlThumb` keeps its props. Pictures are written to `dist/bowls/<archetype-id>.webp`.

- [ ] **Step 1: Failing tests:** the 12 popular bowls keep their name and link and gain an `img` with empty `alt`, `width`, `height` and `loading="lazy"`; the post-build step writes 12 files under 40 KB each; with 50 rows, only rows near the viewport mount bowl art and the rest show the vector bowl; empty states show the empty bowl.
- [ ] **Step 2:** Run them. Expected: FAIL. Implement with the existing Node renderer and one shared `IntersectionObserver`.
- [ ] **Step 3:** Run tests and `npm run build && npm run size`. Expected: PASS, under 200 KB. Commit `feat(T71): bowls on every page`.

PR label: `visual-change`.

### Task 72: Release check

**Files:** Modify `tests/visual/__screenshots__/**` through `npm run test:visual:update`; fix-only edits elsewhere, each named in the PR.

- [ ] **Step 1:** Regenerate baselines in CI. Look at every changed image and explain it in the PR.
- [ ] **Step 2:** Run `npm run verify`, `npm run test:e2e`, `npm run test:visual` and Lighthouse on `drawn-look`. Expected: all pass.
- [ ] **Step 3:** Capture every page at 375, 768 and 1280, plus bowls at 72 px, and grade them against the spec with the evaluator agent.
- [ ] **Step 4:** Open the PR from `drawn-look` to `main` as a draft. It stays a draft until sauce is approved and built.

### Task 73: Draw the approved sauces

**Approved by the owner, 2026-12-23** ([study](../specs/2026-12-22-sauce-research.md), "Choices for the owner", every recommended option): thick squeezed sauces zigzag and thick spooned ones mound; medium is a blanket over one topping; a mix's level is the average by weight. The two study pictures are the target. Where the study's recipes differ from its pictures, the pictures win.

**Files:** Create `src/data/sauceLevels.ts`, `src/lib/sauceLook.ts`, `src/art/{saucePlacement,sauceCover,sauceHit,saucePaint}.ts`, `src/art/sauceInks.ts`, `scripts/art/sauce-shapes.mjs`, `src/art/sauceShapes.ts` (generated, committed). Modify `src/art/{sauce.tsx,geometry.ts,export/svg.ts}`, `src/components/Bowl/Bowl.tsx`, `src/components/Hero/Hero.tsx`, `src/components/MyBowls/{PaintedBowl,BowlThumb}.tsx`, their CSS where a sauce rule dies. Test: `tests/unit/{sauce-look,sauce-placement,sauce-shapes}.test.ts`, and the sauce cases of `tests/unit/{bowl,bowl-nodes,export-svg,export-svg-layers,my-bowls-thumb,drawn-pages}.test.ts(x)`.

**Interfaces (produces):**

- `SAUCE_LEVEL: Readonly<Record<string, 1 | 2 | 3 | null>>` in `src/data/sauceLevels.ts`: thin 1, medium 2, thick 3, null for no vote. All 39 values from the study's component tables.
- `sauceLevel(sauce: Sauce): 1 | 2 | 3` and `sauceLook(sauce: Sauce): SauceLook` in `src/lib/sauceLook.ts`, with `type SauceLook = "zigzag" | "mound" | "blanket" | "glaze" | "wet"`. Level: average of the voting components weighted by `grams`, halves going up, compared in whole tenths of a gram (`sum of g*score*2 >= 5*sum of g` is thick, `>= 3*` is medium), nothing voting is medium. Look: 3 with `sauceStyle` dollop is `mound`, 3 otherwise `zigzag`, 2 is `glaze` when honey (`s-honey-base`, `s-honey`) is more than half the voting grams, else `blanket`, 1 is `wet`.
- `placeSauces(looks: readonly SauceLook[], toppings: readonly SauceTarget[]): SaucePlace[]` in `src/art/saucePlacement.ts`. `SauceTarget = { key: string; protein: boolean; spot: Spot; box: Box }` (box in the portion's own frame, at its Portion scale). `SaucePlace = { target: string | null; x: number; y: number; scale: number; pool: boolean }`.
- `sauceInks(color: string, look: SauceLook)`: every tone the look needs.
- `SAUCE_SHAPES`: path strings per look and part, in a local frame whose origin is the topping's resting point.

`src/contracts/**` does not change: every caller already holds the `Bowl`, so the look is derived from it, never added to `DerivedBowl`.

**Placement rules:**

1. Sauce 1 goes on the protein resting nearest the front. No protein: the front-most topping. Sauce 2 goes on the next protein, else the next front-most topping not yet used. Only one topping: sauce 2 sits on the rice beside its foot, on the side with more room.
2. No toppings: the sauce lies on the base, centered; two sit side by side. `blanket`, `glaze` and `wet` draw only their pool there; `zigzag` and `mound` draw whole.
3. It scales with the topping's drawn box, and stays inside the canvas and the food clip at every count, Portion size and pair.
4. Sauce is poured last, so it may spill onto nearer food, as in the approved six-topping picture. Size and centering come first: at least 0.85 of its full size, centered on the part of its topping that shows, and never more than 0.18 of the topping's width from there. Among those places, take the one that covers the least nearer food, at most a third of any one nearer topping where that is possible; size wins where it is not. The pool is optional: draw it only when it fits at that size and place, lies in the bowl, and at least 70% of it is off its own topping and at least half of it is off nearer food.
5. A `mound` sits on the front shoulder of its topping and does not hide more than half of it.

- [x] **Step 1: Failing tests, look:** the study's 20 presets give exactly its table (3 thick, 11 medium, 6 thin); lemon tahini is medium; hot honey is `glaze`; tzatziki, yogurt ranch and buffalo ranch are `mound`; component order and duplicates change nothing; a sauce of only garlic is medium; every id in `SAUCE_COMPONENTS` has a level and no other id does.
- [x] **Step 2: Failing tests, placement:** rules 1 to 5 over 0 to 6 toppings, both protein counts, all Portion sizes and all pairs of looks.
- [x] **Step 3: Failing tests, drawing:** each look has its own silhouette; no `filter` anywhere in a sauce layer; every sauce has one transparent `data-part="hit"` area at least 44 px on a 375 phone; ids stay unique per bowl; the worst bowl stays within 150 rendered nodes with each pair of looks; the export's sauce markup has the same paths, fills and transforms as the live bowl's; `sauceShapes.ts` matches a fresh run of its script.
- [x] **Step 4:** Run them. Expected: FAIL. Implement. Port the field and contour code of `/Users/ryankolean/slop-bowl-art/scenes/sauce3.mjs` into `scripts/art/sauce-shapes.mjs` (Node built-ins only) and emit the approved outlines: `squeezed`, `mound`, `blanket`, `clear`, `wet`, with pool and body as separate parts. No contour is calculated in the browser. Two decimals at most. Generated file under 60 KB raw.
- [x] **Step 5:** Delete the old wave, dollop, gloss, bottle and goo use that nothing needs any more. `VectorBowl` draws the look's plain silhouette at the same place. Entrances may fade until T74; nothing may throw and the replay must still find each sauce.
- [x] **Step 6:** Draw a contact sheet of real built bowls (real kits): each look on 1, 3 and 6 toppings, a pair, a bowl without toppings, a very pale sauce and soy, at full size and at 72 px. Compare it with the study pictures and redo what is weaker. Commit `feat(T73): thick, medium and thin sauces`.

### Task 74: Pour the sauces

**Files:** Modify `src/motion/entrances/{sauce,index}.ts`, `src/motion/{replay,registry,goo,types}.ts`, `src/components/Bowl/useBowlMotion.ts`, `src/share/video/draw.ts` if a part is not yet drawn, `docs/brand/brand-guidelines.md` (sauce sections and motion row), `docs/brand/examples/index.html` (sauce demo), `docs/factory/contracts.md` (C7 notes). Test: `tests/unit/{motion,rebuild-replay,video-frames}.test.ts`, `tests/e2e/{export-render,replay-end-state}.spec.ts`.

**Interfaces:** `SAUCE_ENTRANCE` keeps its contract keys and signature. The entrance reads the look from the layer's `data-look`.

- [ ] **Step 1: Failing tests:** each look's timeline settles within 700 ms (`zigzag` 640, `mound` 640, `blanket` and `glaze` 680, `wet` 600); only transform, opacity and mask strokes change; the end state equals the static bowl; reduced motion is one 150 ms fade; when a pick moves the target, the sauce glides with it in the same reflow; when the target is removed, the sauce settles on its next one; video frames match the live bowl.
- [ ] **Step 2:** Run them. Expected: FAIL. Implement: `zigzag` is squeezed along its line, `mound` lands layer by layer and settles, `blanket` and `glaze` spread over the brow then their drips run down and the pool grows, `wet` runs quickly then its pools spread.
- [ ] **Step 3:** Update the guide and its demo from "Being redesigned" to the shipped look. Run `docs/brand/tools/check-motion-demo.mjs`.
- [ ] **Step 4:** Commit `feat(T74): pour the sauces`.

PR label for both: `visual-change`.

### Task 75: Mix sauce colors like paint

The owner approved this on 2026-12-23, including the change to the C4 contract test and its text. Averaging in linear light lets pale parts win: teriyaki comes out tan and mayo with ketchup comes out dusty.

**Files:** Modify `src/lib/colormix.ts` (`mixColor` only), `src/data/sauces.ts` (`colorWeight` values only), `tests/contract/colormix.test.ts` (the `mixColor` color values and the averaging case's name, header and weight comments only), `docs/factory/contracts.md` (the C4 `mixColor` comment). Create `tests/unit/sauce-colors.test.ts`.

**Interfaces:** `mixColor(sauce: Sauce): string` keeps its signature, its order independence and `#000000` for an empty sauce. A lone component still returns exactly its own color.

**Rule:** per channel, the weighted geometric mean in linear light: `exp(sum(w * ln(max(linear, 0.004))) / sum(w))`, then back to sRGB. This is how layers of pigment darken each other.

**New `colorWeight` values** (all others stay): orange juice 7; peanut butter 6; gochujang 5; soy 6; honey (sweet) 1.5; lime, lemon, cider vinegar, pickle brine, mirin 0.3; rice vinegar, garlic, ginger, dill, scallion, cucumber, onion powder, sesame seeds 0.2; sesame oil 0.5; cilantro 2. Small flecks and thin acids tint a sauce less than pastes do. Orange juice, peanut butter and gochujang are weighted up so their own color shows.

**Target colors** (chosen from a side-by-side comparison, each channel within 2): spicy mayo `#e5835e`, gochujang mayo `#c95645`, yum yum `#da7661`, chipotle mayo `#bd8561`, garlic aioli `#f4ebc6`, chipotle crema `#c08a52`, tzatziki `#e8ebca`, yogurt ranch `#eaead0`, buffalo ranch `#e7a672`, lemon tahini `#dcbf8a`, peanut sauce `#c17136`, teriyaki `#65401c`, gochujang glaze `#7e351c`, honey garlic `#623d1b`, sesame ginger `#65401b`, orange glaze `#925a1d`, hot honey `#d68325`, chili crisp lime `#5d2d15`. Salsa verde and cilantro lime contain cilantro: they must read green (green the largest channel), with no fixed value.

- [x] **Step 1: Failing tests:** the targets above; `mayo + ketchup` is `#de7866` and `mayo + ketchup + gochujang` is `#c84639`; teriyaki is darker than half of its old lightness; every component alone returns its own color; order and duplicates change nothing. Update the contract test's three mixed values to the new rule's results, keeping every case and assertion.
- [x] **Step 2:** Run them. Expected: FAIL. Implement the rule and the weights.
- [x] **Step 3:** Draw before and after pictures of real built bowls for all 20 presets, plus the two mayo mixes, in the app's own painting code. If cilantro lime is still yellow, raise only cilantro's weight, to at most 2.
- [x] **Step 4:** Commit `feat(T75): mix sauce colors like paint`.

PR labels: `contract-change` and `visual-change`.
