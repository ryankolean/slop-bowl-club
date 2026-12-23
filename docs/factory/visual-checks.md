# Visual checks (task T46, extended by every UI task)

Goal: every screen an agent builds gets compared against the design automatically, so the owner does not have to check each PR by eye.

**Constraint:** the wireframes in `docs/wireframes/png/` are low fidelity. A pixel diff against them would always fail and prove nothing. So the checks come in layers:
- **Machine checks** pin what the spec states exactly: zones, sizes, order, targets and states.
- **An AI evaluator** judges whether a screen matches the wireframe's intent.
- **Pixel baselines** catch regressions once a screen is accepted.

## How a screen gets into a known state

The fixture route `/dev/fixture/:id` (contract C9) renders the real app with a seeded RNG, motion finished, reduced motion forced and fonts loaded. Each fixture file `src/dev/fixtures/<id>.ts` also declares what to check:

```ts
export default {
  route: "/build", state: …, viewport: { w: 375, h: 812 },
  expect: {
    visible: ["header", "bowl", "meter", "tab-base", "steprow", "card-rice-jasmine", "actionbar-next"],
    order: ["header", "bowl", "meter", "tabs", "steprow", "grid", "actionbar"],   // top-to-bottom
    zones: { header: 44, meter: 40, tabs: 40, steprow: 40, actionbar: 60 },        // px, ±1
    bowlZone: { pctOfViewport: 40 },
  },
  wireframe: "w02", spec: "Experience > Layout; Interaction details > Mobile layout (375)",
} satisfies Fixture;
```

## Layer 1: layout conformance (`tests/visual/layout.spec.ts`, CI-blocking)

One spec iterates over every fixture file at its viewport(s) and asserts:

- **Zones:** each zone height matches the spec's numbers (F01 to F03) within 1 px. The bowl zone is 40% / 28% / 112 px by state, and 36% / 24% / 96 px on short phones. Desktop panes are 45% (1024 to 1279) and 50% (1280 and up), with content capped at 1440.
- **Order and presence:** the `expect.visible` test ids are visible, and `expect.order` holds top to bottom (or left to right on desktop).
- **No horizontal scroll:** `document.documentElement.scrollWidth === clientWidth` at every width.
- **Targets:** every `button`, `[role=tab]`, `[role=radio]` and link is at least 44x44 CSS px (24 px for compact tags), with at least 8 px between a card body and its portion control.
- **Overlap:** toasts sit 12 px above the action bar, nothing covers the action bar, and the safe-area padding is present (emulated insets).
- **Stability:**
  - Selecting a card does not change its height: compare bounding boxes before and after a click.
  - The bowl's `data-layer` set matches the bowl state.
  - The rendered SVG node count (nodes outside `<defs>`) is at most 150 on the worst-case fixture.
- **Grid columns:** 2 at 375, 3 at 600 to 1023 and on desktop, 4 at 1600 and up.

## Layer 2: AI design review against the wireframe (advisory, on UI PRs)

- **Where it runs:**
  - Locally, the `/verify-ui` skill and the `evaluator` subagent ([scaffold.md](scaffold.md#agent-configuration-the-additional-options)).
  - In CI, a `visual-review` job in `claude-review.yml`. It runs only when a PR touches `src/components/**`, `src/pages/**` or `src/styles/**`.
- **Inputs per fixture:** the screenshots at the widths the fixture names, the wireframe PNG, and the spec sections named in `fixture.spec`.
- **Rubric:** a 1 to 5 score per criterion, with a pass threshold of 4. This follows Anthropic's evaluator pattern: hard thresholds, and the evaluator never wrote the code.
  1. **Structure:** the same regions, in the same order, with the same priority as the wireframe.
  2. **Content:** every element the spec lists for the screen is present, and nothing invented has been added.
  3. **States:** the variant the fixture names (empty, full, limit, filtered, offline) shows the right affordances.
  4. **Craft:** spacing on the 4 / 8 / 12 / 16 / 24 / 32 scale, tokens only, the drawn table look (flat cream page, one flat shadow under the bowl), no clipped text.
  5. **Accessibility affordances:** focus rings visible in focus fixtures, labels present, and color never the only signal.
- **Output:** one PR comment with a table of fixture, score, failing criteria and a cropped screenshot path.
- **Calibration:** the evaluator prompt carries 3 scored examples, one pass, one fail and one borderline, taken from the first accepted screens. Anthropic's harness post found an uncalibrated evaluator "talked itself out of" real issues.

## Layer 3: pixel regression baselines (`tests/visual/screens.spec.ts`, CI-blocking)

- Every fixture is captured at its widths with `toHaveScreenshot`, using `maxDiffPixelRatio: 0.002`, `animations: "disabled"` and `caret: "hide"`.
- Baselines live at `tests/visual/__screenshots__/<fixtureId>-<width>.png`.
- **Determinism:**
  - Always the pinned `mcr.microsoft.com/playwright:v1.66.0-noble` container. Baselines are rendered in CI by the manual `visual-baselines.yml` workflow; `npm run test:visual:update` dispatches it on the pushed branch and downloads the images. No local Docker.
  - Self-hosted fonts, a seeded RNG and a fixed clock (`page.clock.setFixedTime`).
  - Images decoded before capture.
  - Masks only for genuinely dynamic regions; none are expected.
- **Who may change baselines:**
  - A PR that adds or changes images under `__screenshots__/` must carry the `visual-change` label and list each changed image with a reason. `contract-guard` checks for the label.
  - The owner approves through CODEOWNERS on that folder.
- **Diff artifacts:** on failure, CI uploads the expected, actual and diff images, and the PR comment links them.

## Layer 4: motion storyboards (`tests/visual/motion.spec.ts`)

The spec's W22 storyboards become seekable checks:

- **Labeled frames:** each entrance timeline (C7) is paused and seeked to its labels, `land`, `settle` and `end`. Each is screenshotted against a baseline, per form: grain, chunk, slice, shred, round, floret, drizzle and dollop.
- **Timing assertions:**
  - Replay is 4 s or less.
  - Signature beats are under 600 ms.
  - Press is 80 ms; toast-in is 200 ms.
  - The rapid-tap rule holds: the earlier entrance's progress is at least 0.9 when the next starts.
- **Reduced motion:** with `reducedMotion: "reduce"`, no element gets a transform tween. A `gsap.globalTimeline` spy sees only opacity tweens of 150 ms or less.
- **Transform-only rule:** a CSS and GSAP property spy fails if anything animates `width`, `height`, `top`, `left` or `filter` (the goo filter is static, applied after the draw).

## Layer 5: share and export outputs (`tests/visual/export.spec.ts`)

- Story (1080x1920), square (1080x1080) and preview (1200x630) images for 3 archetypes are rendered in the browser and compared as PNG snapshots.
- The preview JPEG is 200 KB or less and exactly 1200x630, read from its frame header.
- The Node renders (T37, `renderBowlSvg` through resvg) are compared with the browser export for the same archetype, within a small tolerance. This proves "motion is never defined twice".
- The video end card frame is captured from the export timeline at its last frame (T45).

## Layer 6: accessibility (`tests/a11y/*.spec.ts`, CI-blocking)

- **axe-core:** `@axe-core/playwright` on every fixture, tags `wcag2a`, `wcag2aa`, `wcag21aa` and `wcag22aa`, with zero violations.
- **Contrast:** allergen tag text at least 4.5:1 and icons at least 3:1, on the card, Reveal and share-image backgrounds. Share images are checked by sampling pixels.
- **Keyboard flows** (script per spec section):
  - The tablist works with arrow keys.
  - The grid uses a roving tabindex.
  - The sauce dialog traps focus and returns it.
  - The Reveal focuses the bowl name.
  - Shortcuts 1 to 4, N, R, Esc, M and ? work and are ignored while typing.
- **Live regions:** the expected announcement strings appear after the 400 ms debounce, and rapid taps collapse into one.

## Layer 7: performance (CI-blocking from T46)

- **Lighthouse CI** on `/`, `/build` and one `/s/` code, mobile preset, 3 runs, median. Performance and Accessibility must each be 0.9 or higher. Results are uploaded to temporary public storage (free) and linked in the PR.
- **Bundle size:** `scripts/check-size.mjs` fails if the initial JS is over 200 KB gzipped, and reports the change against `main`.
- **Frame budget smoke:** Chromium with a 4x CPU slowdown records a trace during a 6-wedge Extra entrance and fails if more than 5% of frames exceed 16.7 ms. The same run repeats under the emulated `Pixel 7` and `iPhone 13` profiles in T19 and T47 and is recorded in `docs/launch.md`.

## Layer 8: art asset lint (`npm run art:lint`, CI-blocking for `src/art/kits/**`)

- Dimensions and byte budgets per the spec: hero 320 by 240 px (a sauce chip 320 px square) and 25 KB or less, portion 384 px and 45 KB or less, base 640 px and 60 KB or less, bowl 960 px and 80 KB or less, sauce cup and squeeze bottle 384 px and 45 KB or less.
- Records: `tilt` on a portion, `rim` on the bowl, `vessel` on a base and a sauce chip.
- A portion ends on a solid row, the line it rests on; every cutout has clear corners.
- The original is painted at 768 px square and stays outside the repo. The kit's `generation` records its model, quantization, steps, size, seed, prompt, date and source (`<id>/seed-<seed>.png`), and the credit's prompt matches it.
- **Not automatable** (`art:lint` does not measure these; look at them):
  - Clean cutout edges: no halo on cream, ink and gochujang.
  - Color and exposure that sit with the rest of the set.
  - "Three-quarter view from slightly above, about 35 degrees", light from the upper left, "fresh, appetizing" and "no hands, utensils, packaging" go to the Layer 2 evaluator with the brand guide's pass list (section 7).
  - The owner gives final approval per kit in the PR.

## Screen matrix

| Fixture | Widths | Notes |
|---|---|---|
| w01, w02, w03, w04, w05, w06, w07, w08, w10, w11, w12, w17, w18, w19, w20, w21 | 375 (+768, +1280 where the screen exists there) | W frames are drawn at 375 |
| f01, f02, f03 | 375x812, 375x667, 430x932, 320x568 | phone sizes and thumb reach |
| f04 | 1280 | art layers and portions |
| t01 | 768x1024 | tablet portrait |
| d01, d02, d03, d04, w14 | 1280x800 (+1600) | desktop |
| w09, w13 | 375, 1280 | share outputs, archetype page |
| n01 | 375, standalone display mode emulated | header back arrow |
| w15, w16 | 375, 1280 | M2 |
| w22 | n/a | covered by Layer 4 |
