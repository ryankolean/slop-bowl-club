# T24: Bowl stage (SUMMIT-476)

Branch `t24-bowl-stage`. Contracts: [C6 placement and layer ids, C7 motion, C9 `BowlProps` and fixtures](../../../factory/contracts.md). Spec: Bowl composition (top-down), Animation choreography (node budget, sauce), Cards and portions, Screen readers, Reduced motion, Ingredient art. Wireframes W18, F04. Spike findings: [docs/spikes/motion.md](../../../spikes/motion.md).

**Owns:** `src/components/Bowl/`, `src/art/{placement.ts body,sauce.tsx,layers.tsx}`, this plan, new tests, fixtures `src/dev/fixtures/{w18,f04}*.ts`.

**Done when:** the layer ids from C6; Light / Regular / Extra tell apart in w18 and f04; at most 150 nodes at the worst case; popover per W18.

## Steps

- [x] **Step 1:** baseline `npm run verify` on the untouched branch (green).
- [x] **Step 2:** placement: delete `__STUB__` so the C6 placement contract tests in `tests/contract/art.test.ts` run as real tests (they fail against the stub), then implement `wedgeLayout`, `floorLayout`, `pieceCount`, `placePieces`, `pileScale`. Extra unit tests in `tests/unit/placement.test.ts`: every piece of every form and portion stays inside its wedge or floor half, and frames cycle.
- [x] **Step 3:** failing component tests first, `tests/unit/bowl.test.tsx` (jsdom, reduced motion forced):
  - C6 layer ids: `surface`, `bowl`, `floor-0`, `floor-1`, `wedge-<n>` with `data-item` (proteins first, then veg, in pick order), `sauce-0`, `sauce-1`, `steam`;
  - Light / Regular / Extra differ in pile scale, shadow depth and piece count;
  - the worst case (2 bases, 6 wedges at Extra with a 6-frame atlas, 2 sauces) renders at most 150 nodes outside `<defs>`; the total is reported;
  - the bowl group's label lists the contents; each wedge, base and sauce line is a button named after its item;
  - tapping a wedge outlines it and opens the W18 popover (name, grams, macros, portion control, Swap, Remove); portion changes dispatch; Remove dispatches and shows the Undo toast; Swap calls `onWedge`; Esc closes and focus returns to the wedge;
  - a filtered item gets the dashed outline and the "!" badge;
  - `highlight` outlines a wedge; `onHover` reports keys; a collapsed bowl (`zone: "scrolled"`) opens nothing;
  - drizzle sauces sit on opposite diagonals with edge, color and highlight strokes; a dollop pools in the center.
- [x] **Step 4:** pure reflow plan `src/components/Bowl/reflow.ts` with tests: for each wedge that stays, the old and new pile angle and the old and new piece placements from `placePieces`.
- [x] **Step 5:** `src/art/layers.tsx` (surface, bowl, floor, wedge, piece symbols, steam), `src/art/sauce.tsx` (drizzle and dollop geometry and the glossy strokes), `src/components/Bowl/` (stage, interaction, popover, motion wiring).
- [x] **Step 6:** harness `Bowl.harness.tsx` plus fixtures `w18`, `w18-filtered` and `f04` (`harness: "primitives"`).
- [x] **Step 7:** `npm run verify`; headless Playwright layout check at 375 / 768 / 1280 (no horizontal scroll at 375, no console errors), screenshots under `test-results/`.
- [x] **Step 8:** commit, PR with evidence, watch CI.

## Decisions

- **Pieces are `<use>` elements** pointing at one `<symbol>` (holding one `<image>`) per atlas frame in `<defs>` (spike adjustment 2). The node budget is counted on rendered nodes, outside `<defs>`.
- **No pieces without an atlas.** Placeholders have no pile and no pieces atlas, so per C6 they draw the hero as the pile and no pieces. Light / Regular / Extra still read from the bowl: pile scale 0.7 / 1 / 1.15 (the clip scales with it, so Light shows the base around it and Extra heaps past the wedge edge) and a deeper shadow on Extra. Pieces appear as soon as a kit has an atlas; the worst-case test uses a fake 6-frame atlas.
- **Reflow without Flip** (spike adjustment 1): when a wedge is added or removed, each remaining pile rotates from its old mid-angle to its new one around the bowl center, and each piece tweens from its old placement to its new one. Both come from the pure `wedgeLayout` and `placePieces`, so nothing reads the DOM. Under reduced motion it snaps.
- **Transforms GSAP may touch** are written so GSAP's `svgOrigin` matrix equals the React attribute: pieces are `translate(x y) rotate(r)` around `svgOrigin "0 0"`, piles scale around their centroid.
- **Goo:** no layer that a goo filter may be put on is animated by T24; the sauce layers only play the C7 `SAUCE_ENTRANCE` when a sauce is added. Goo itself is T25's.
- **Steam:** T24 draws the static `steam` layer; the idle loop is T25's (`src/motion/steam.ts`).
- **Accessibility:** the spec asks for `role="img"`, but that would hide the wedge buttons from screen readers, so the bowl is `role="group"` with the same rebuilt label ("Bowl: jasmine rice, chicken breast extra, broccoli, spicy mayo"). Wedges, bases and sauce lines are focusable buttons (Enter or Space opens the popover).
- **Store access:** `BowlProps` has no portion or remove callbacks, so the Bowl dispatches `portion`, `toggle`, `sauceRemove` and `undo` through `useBowl()`, like `useRemoveFiltered` (T23). Swap calls `onWedge(step, id)`.
- **Popover visibility** goes through `useOverlay` ("popover"), so Back closes it. The Bowl also takes an optional controlled `selection` so the gallery fixtures can open it without opening every other "popover" demo on the page.
- **Exit:** a removed wedge stays drawn at its old place (hidden from screen readers) until the C7 `exit(key)` resolves; the stub resolves at once.
- **Visual baselines:** after merging T46's harness from main, CI rendered new baselines for w18, w18-filtered and f04. The empty "Bowl" gallery section shifts the other gallery fixtures a few pixels, so their baselines were regenerated too (no product change).
- **Node budget check:** T46's `checkBowlSvgBudget` counts `<defs>` as well; the T19 spike counts rendered nodes only (145 at the worst case, 272 with defs). Reported to the owner; T46's file is not T24's.
