# T60 Anime set-down motion and effects layer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** Every pick is set down the way the approved T58 demo sets it down: held drawings, one contact drawing, a still beat, small effects in the art's line, and never slower to build.

**Architecture:** A stepping helper in `src/motion/stepped.ts` scrubs a paused, eased timeline with `steps(n)`. The six C7 entrances are rebuilt from it with the labels `land`, `settle` and `end`, plus a tail (jiggle, still beat, glint). Effects (`src/motion/effects.ts`) are transient SVG nodes, made only when the bowl's svg has a `data-layer="fx"` host. Only the live Bowl and the Hero render that host, so the export, the share card, the OG image and the video (draw.ts, untouched) never get effects. They are removed when their beat ends, so the 150-node bowl budget holds at rest.

**Tech Stack:** GSAP core (`steps(n)` ease, no new plugin), React 19, Vitest (jsdom), Playwright e2e and visual.

**Spec:** `docs/superpowers/specs/2026-12-11-anime-plating-motion-design.md` sections 1 to 3; brand guide section 6 (Durations and easing). The owner approved the T58 demo on 2026-12-13. T59 (ring geometry) merged as 4a5fcad.

## Global Constraints

- One drawing: on 2s `1/12` s (83 ms), on 3s `1/8` s (125 ms). Never `gsap.ticker.fps()`.
- Move cap: `settle` at most 0.7 s with +8% variation. Tail (`end - settle`) at most 0.6 s.
- Recipes (guide table): chunk lower 250 ms `power2.in` on 2s from scale 1.12, 8 u up, then contact scaleX 1.04 / scaleY 0.96 for one drawing, then settle 160 ms `back.out(1.4)` smooth. Slice 375 ms on 3s from 8 u back along the fan axis at -6 degrees to a 1 degree overshoot, then 2 drawings to flat, no squash. Shred lower 420 ms on 2s with a sway -6, 4, 0 on 3s, then 2% squash for one drawing. Round 380 ms on 2s from 20 u on the rim side with a quarter turn, then x jitter ±1 u for 2 drawings. Floret 0.01 to 1.08 to 1, 380 ms on 2s. Grain base from 0.94 with a 3% squash, 450 ms on 3s.
- Tail: soft (eggs, tofu, paneer) jiggle scaleY 1.03, 0.99, 1 on 3s; the still beat 150 ms; glint (eggs, salmon, tuna, chicken thigh, steak, avocado, cherry tomatoes) 200 ms on 3s. The still beat starts at the jiggle's last drawing, as in the demo, so soft plus glossy is exactly 600 ms.
- Variation: seeded from `seedFrom(itemId, "motion:" + spot.index)`: ±8% on the move durations, ±4 degrees start rotation.
- Effects: `--c-art-line` `#7a4f1e`, ticks 80 ms draw then 120 ms fade, puff 3 cream curls rise 6 u over 300 ms on 3s, bowl full 6 focus lines draw and fade over 160 ms then 2 wisps. Never under reduced motion, never in an export.
- Reveal opening 450 ms: 150 ms hold, then scale 1, 1.04, 1 with a ±3 degree wobble over 300 ms on 2s, 6 sparkles at a 40 ms stagger inside those 300 ms. The existing type-in and card rise follow it.
- Skip-to-end replaces the 90% rule: a new pick, a removal, a Portion change or a step change jumps running set-downs to `end`.
- Reduced motion unchanged: one 150 ms fade, no effects. Transform and opacity only, plus stroke draw-on. C7 is a `contract-change`.

## Review Focus

1. A rapid run of taps (six picks in under a second): every earlier set-down is at rest, and no effect nodes are left in the bowl (Task 4 registry test; Task 3 cleanup test).
2. A pick removed mid-tail (during the glint): the exit plays the move back from `settle`, not the tail, and leaves no effect nodes (Task 4 exit test).
3. The video and share card of a just-built bowl: no tick, glint or puff paths in the export copy (Task 3 test: no fx host, no effect nodes).
4. Replay of a six-topping bowl with the longer tails: still capped at 4 s (contract test unchanged, Task 2 check).
5. Reduced motion with a bowl reaching 4 veg: no focus lines, no wisps, no Reveal wobble or sparkles (Task 3 and Task 5 reduced tests).

---

### Task 1: Stepping helper and variation

**Files:** Create `src/motion/stepped.ts`, `tests/unit/stepped.test.ts`.

**Produces:** `DRAWING = { on2: 1/12, on3: 1/8 }`; `stepped(inner: Timeline, rate: number): Tween` (pauses `inner`, returns a tween of its playhead over `inner.duration()` with `ease: steps(round(d / rate))`); `variation(itemId: string, index: number): { k: number; rot: number }` with `k` in [0.92, 1.08] and `rot` in [-4, 4].

- [ ] Tests: a 0.25 s inner tween stepped on 2s holds its start value until the first drawing, changes only at 83 ms boundaries (sample 0.05 and 0.08 equal, 0.09 differs), ends exactly at 1. `variation` is deterministic per (item, index), within range, and differs across indexes. Run, expect FAIL.
- [ ] Implement. Run, expect PASS.

### Task 2: Per-form set-downs with labels and tail

**Files:** Modify `src/motion/entrances/forms.ts`, `src/motion/entrances/shared.ts`, `src/motion/types.ts` (comments only), `tests/unit/motion.test.ts`, `tests/contract/motion.test.ts` (add caps; nothing weakened).

**Consumes:** Task 1. **Produces:** entrances with `land` (contact drawing), `settle` (<= 0.7), `end` (= settle + tail, tail <= 0.6). `SOFT` and `GLOSSY` id lists in `src/motion/entrances/lists.ts`.

- [ ] Contract test: for every form, item and index sample (soft and glossy ids, 8 indexes), `settle <= 0.7` and `end - settle <= 0.6`. Unit tests: each form hidden at the start and at rest at the end (existing); chunk scaleY is 0.96 at `land` + half a drawing; slice never scales; tofu has a jiggle and no glint, chicken-thigh a glint, eggs both with tail exactly 0.6; the shadow is hidden until `land`. Run, expect FAIL.
- [ ] Rebuild the six entrances on `stepped`, add the tail, seal the labels. Run, expect PASS.

### Task 3: Effects layer

**Files:** Create `src/motion/effects.ts`, `tests/unit/effects.test.ts`; modify `src/motion/entrances/forms.ts` (ticks, glint, puff calls), `src/styles/tokens.css` (`--c-art-line`), `src/components/Bowl/Bowl.tsx` and `src/components/Hero/Hero.tsx` (the `<g data-layer="fx" />` host only), `src/components/Bowl/useBowlMotion.ts` (bowl full).

**Produces:** `fxHost(layer: Element): SVGGElement | null`; `ticks(tl, ctx, at)`, `glint(tl, ctx, at)`, `puff(tl, layer, at)`, `bowlFull(root: SVGSVGElement, reduced: boolean): Timeline | null`. Each effect group is removed when its tween completes or is interrupted.

- [ ] Tests: with a host, a chunk entrance adds 3 to 5 tick paths in a `data-part="fx"` group inside `spot` and none remain after `progress(1)`; without a host (export copy), none at any progress; never under reduced motion; never on a `data-leaving` copy; the base adds 3 puff curls; `bowlFull` adds 6 lines and 2 wisps, gone at the end, null under reduced. Stroke uses `var(--c-art-line)`. Run, expect FAIL.
- [ ] Implement; Bowl calls `bowlFull` when a new veg pick makes veg reach `SELECTION.veg.max`. Run, expect PASS.

### Task 4: Skip-to-end and the exit

**Files:** Modify `src/motion/registry.ts`, `src/components/Bowl/useBowlMotion.ts` (Portion change), `src/pages/build/CardGrid.tsx` (step change: one effect), `docs/factory/contracts.md` (C7 `play` line), `docs/superpowers/specs/2026-11-30-slop-bowl-club-design.md` (the rapid-taps line), `tests/unit/motion.test.ts`.

**Produces:** `finishEntrances(except?: string): void`; `play` calls it for picks and sauces; `exit` calls it and reverses from `min(progress time, labels.settle)`.

- [ ] Tests: replace "jumps to 90%" with "jumps to its end"; a removal finishes other running set-downs; the exit takes `settle / 1.5 + 0.15`; card motion is still not jumped. Run, expect FAIL.
- [ ] Implement, amend the spec line and C7 `play`. Run, expect PASS.

### Task 5: Reveal opening

**Files:** Modify `src/components/Reveal/Reveal.tsx`, `src/components/Reveal/Reveal.module.css` (sparkle overlay only), `tests/unit/reveal.test.tsx`.

- [ ] Tests: the timeline holds the art still for 0.15 s, the art reaches scale 1.04 inside 0.15 to 0.45 and ends at 1 and 0 degrees; 6 sparkles end at scale 0; the type-in starts at 0.45; reduced motion is the fade only with sparkles hidden. Run, expect FAIL.
- [ ] Implement. Run, expect PASS.

### Task 6: Verify and ship

- [ ] `npm run verify`; `npm run test:e2e` locally for motion, rapid-taps and export specs; preview `/build` at 375, 768, 1280 (picks to 4 veg, a Reveal), no console errors, scrollWidth at 375.
- [ ] Regenerate visual baselines in CI if any changed; explain each.
- [ ] PR with `contract-change`; merge when green; Jira SUMMIT-554 Done.
