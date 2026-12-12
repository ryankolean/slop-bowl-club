# T58: Anime set-down guide and demo page Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:subagent-driven-development (recommended) or superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The brand guide and its live demo page show the approved anime set-down motion and the ramen plating, so the owner can judge them before any site code changes.

**Architecture:** Docs only. The guide's sections 6 and 7 are rewritten from the design. The demo page (`docs/brand/examples/index.html`, plain WAAPI, no build) gets a stepped-timing helper, the six set-down recipes, the effects and the new plating, all on the shipped kit images. A committed Playwright check proves the timing caps, reduced motion and a clean console.

**Tech Stack:** HTML, CSS, Web Animations API, Node 26, Playwright (already a dev dependency), sharp (already a dev dependency).

**Spec:** `docs/superpowers/specs/2026-12-11-anime-plating-motion-design.md` (sections 1 to 5; section 6 sets the T58 scope).

**Jira:** SUMMIT-552 (T58). T59 is SUMMIT-553, T60 is SUMMIT-554.

## Global Constraints

- Docs only: no file under `src/`, `worker/`, `tests/`, `public/` or the visual baselines changes.
- Transform and opacity only, plus stroke draw-on for line effects. No SVG blur filter on any animated layer.
- Stepped timing: on 2s is one drawing per 83 ms, on 3s one per 125 ms. Steps change when the picture changes; the easing curve still sets where each drawing lands.
- A set-down's move (start to `settle`) is at most 700 ms; the tail (jiggle, still beat, glint) adds at most 600 ms.
- Squash never exceeds 8%. No screen shake, no confetti, no flash above 0.6 opacity, no lingering particles.
- Reduced motion: every entrance is a 150 ms fade, with no effects, steam or overshoot.
- Variation is seeded from the item and the spot: ±8% duration, ±4 degree start rotation. A replay looks the same.
- No em dashes. Copy is short and plain. Images are linked from `src/art/kits/`, never copied.

## Review Focus

1. **Rapid clicks on the demo pick buttons:** the running set-down jumps to its end (`finish()`), never stacks or leaves a half-scaled portion. Pinned by `check: rapid picks finish the earlier entrance` in Task 3.
2. **Reduced motion toggled mid-animation:** the page reboots into fades with no effects layer left on screen. Pinned by `check: reduced motion shows no effects` in Task 3.
3. **Six toppings at Extra:** no portion crosses the food edge plus the 1.6-unit overhang. Pinned by `check: plating stays inside the floor at Extra` in Task 3.
4. **Missing kit image** (a renamed kit): the check fails on any image with `naturalWidth === 0`. Pinned by `check: every image loads` in Task 3.
5. **Narrow phone width (375):** the demo grid and the new effects never cause horizontal scroll. Pinned by `check: no horizontal scroll at 375` in Task 3.

---

### Task 1: Plan rows, Owns rows and Jira (first commit)

**Files:**
- Modify: `docs/superpowers/plans/2026-12-02-slop-bowl-club-implementation.md` (task index after the T57 row; Wave 7 Owns table after the T57 row)

- [x] **Step 1:** Add index rows T58 (lane brand, depends on T57 and T44), T59 (lane art, depends on T58) and T60 (lane motion, depends on T58 and T59), each linking its Jira key.
- [x] **Step 2:** Add Owns rows. T58: `docs/brand/**`, new `docs/brand/tools/check-motion-demo.mjs`, this task plan, the design doc. T59 and T60: the Owns lists named in the design's Work split, with "step plan after the owner approves the T58 demo".
- [x] **Step 3:** Commit `docs: add T58 to T60 to the plan`.

### Task 2: Guide sections 6 and 7, version 1.7

**Files:**
- Modify: `docs/brand/brand-guidelines.md` (header line 3; section 6, lines 159 to 200; section 7 Plating, lines 218 to 226)
- Modify: `docs/brand/brand-hub.json`, `docs/brand/brand-hub/index.html` (version and motion summary only)
- Modify: `docs/brand/site/brand.json` (add the art line token)

**Interfaces:**
- Produces: token `--c-art-line` (value measured in Step 1), the glossy list and the soft list, all named in the guide so T60 copies them.

- [x] **Step 1:** Measure the kit outline color: with sharp, take the darkest 3% of opaque pixels in `portion@1x.webp` for chicken-thigh, broccoli and avocado, report the median as hex. Record it as `--c-art-line`.
- [x] **Step 2:** Rewrite section 6's lead paragraph: "set down like a cook plating ramen, timed like hand-drawn animation". Replace "Nothing is thrown" and the overshoot whitelist with the design's rules (drawings not curves, contact squash at most 8% for one drawing, still beat 150 ms, skip-to-end on any input, seeded variation).
- [x] **Step 3:** In the Durations and easing table, replace the six set-down rows with the design's section 2 recipes (chunk, slice, shred, round, floret, base scoop), add rows for Soft jiggle, Still beat, Contact ticks, Glint, Base puff, Bowl full, and change the Reveal row to the 450 ms opening plus the existing beats. Mark them `G`. Add a "Rapid input" row: jump to `end`, replacing the spec's 90% rule (T60 amends the spec).
- [x] **Step 4:** Section 7 Plating: replace the ring bullet with the design's section 4 rules (contact shadow in bowl space, inside `BOWL.floor` with at most 8 viewBox units of overhang, shingled at most 10% clockwise, long edge to the center, linen radial fade, label wraps). Say the numbers below are proposed and T59 finalizes them on its preview. Put the demo's proposed size table here (from Task 3 Step 3).
- [x] **Step 5:** Header to version 1.7, 2026-12-12, "anime set-down and ramen plating added to 1.6". Same version in the hub files.
- [x] **Step 6:** Commit `docs(T58): rewrite motion and plating for the anime set-down`.

### Task 3: Demo page and its check

**Files:**
- Create: `docs/brand/tools/check-motion-demo.mjs`
- Modify: `docs/brand/examples/index.html` (part two intro, the "Picks" demo, the Portion demo, the Reveal demo, the limit demo, the script)

**Interfaces:**
- Consumes: Task 2's `--c-art-line` value, glossy and soft lists.
- Produces (inside the page script, for the check): `window.__demo.place(id)`, `window.__demo.fillBowl(n, scale)`, `window.__demo.spots(n)` returning `{x, y, rot, size}[]`, and every set-down animation tagged with `id` `"move"` or `"tail"`.

- [x] **Step 1: Write the failing check.** `node docs/brand/tools/check-motion-demo.mjs` opens the page from `file://` in Chromium (`--mute-audio`) and asserts, exiting nonzero on any failure:
  - `check: every image loads`: every `<img>` and SVG `<image>` has loaded (no `naturalWidth === 0`, no `error` event).
  - `check: no console errors`.
  - `check: move and tail caps`: for each of grain, chicken-thigh, tofu, eggs, avocado, cabbage-red, beans-black, broccoli, after `place(id)` the `move` animations end at most 700 ms after start and the `tail` animations at most 600 ms after the move. Each `move` animation's timing easing starts with `steps(`.
  - `check: rapid picks finish the earlier entrance`: `place('tofu')` then `place('broccoli')` 50 ms later; the tofu portion's animations are all `finished` and its transform equals its rest transform.
  - `check: reduced motion shows no effects`: tick the `#rm` box, `place('eggs')`; the only animation is a 150 ms opacity fade, and `#layer-fx` has no children.
  - `check: plating stays inside the floor at Extra`: for n from 1 to 6, every spot satisfies `hypot(x-100, y-100) + size/2 * 1.15 * 1.04 <= 81.6` (floor 80 plus 1.6 overhang; 1.04 covers the jitter scale).
  - `check: no horizontal scroll at 375`: at width 375, `scrollWidth === clientWidth`.
- [x] **Step 2:** Run it. Expected: FAIL (no `window.__demo`, old images).
- [x] **Step 3: Plating.** Point the Picks demo at `../../../src/art/kits/<id>/portion@1x.webp` and the base at `../../../src/art/kits/rice-jasmine/base@1x.webp`. Keep `RING` radius 36, 42, 46, 50, 52, 54; set size per count to `floor(2 * (81.6 - r) / (1.15 * 1.04))`, capped at today's 96, 90, 82, 76, 70, 66. Keep the first spot where it is (60 degrees above three o'clock) and draw spots clockwise, so each sits over the previous one. Replace the soft `#portion-shadow` filter with a static contact-shadow ellipse per portion (warm ink, about 0.25 opacity, offset to the lower right in bowl space, not rotated with the portion). Give the linen a radial-gradient mask fading at its edges. Add an `Extra` toggle next to the pick buttons that applies scale 1.15.
- [x] **Step 4: Stepped helper.** `stepped(node, keyframes, {duration, rate})` where `rate` is 83 or 125 ms per drawing: returns `node.animate(keyframes, {duration, easing: 'steps(' + Math.max(1, Math.round(duration / rate)) + ', end)', fill: 'both'})`, with the eased curve on the keyframes' own `easing`. One stepped animation per phase. Phases are chained by `delay`, not by `setTimeout`.
- [x] **Step 5: Recipes.** Implement the six set-downs from the design's section 2 table in demo units: 1 u is `RING.unit` (470/98 on the 1000 bowl), which is 0.96 on the demo's 200 viewBox. Chunk, slice, shred, round, floret, base scoop, exactly as tabled, with the contact drawing as its own one-drawing phase. Soft jiggle on eggs, tofu, paneer. Seeded variation from `rng(hash(id) + spotIndex)`. Tag the move phases `id = 'move'` and the jiggle, still beat and glint `id = 'tail'`. Add eggs and salmon to the pick buttons.
- [x] **Step 6: Effects layer.** A `#layer-fx` group above `#layer-top`, inside each portion's spot transform. Contact ticks: 4 strokes of `--c-art-line`, stroke width 1.2, from the outer edge, drawn on (stroke-dashoffset) in 80 ms at the contact drawing, faded over 120 ms, then removed. Glint on the glossy list after the still beat: a four-point white star with a 0.8 brown outline, scale 0, 1, 0 over 200 ms on 3s. Base puff: 3 cream curls at the rim, rise 6 u, fade over 300 ms on 3s. All effect nodes are removed when their animation finishes.
- [x] **Step 7: Input.** Any pick button first calls `finish()` on every running set-down and removes live effect nodes. Replace the "A rapid tap jumps the earlier entrance to 90%" copy with the skip-to-end rule.
- [x] **Step 8: Bowl full and Reveal.** The limit demo: adding the fourth veg plays a ring of 6 focus lines of `--c-art-line` around the rim, drawn on and faded over 160 ms, then 2 steam wisps rise, then the existing toast. The Reveal demo: 150 ms hold, bowl scales 1, 1.04, 1 with a ±3 degree wobble over 300 ms on 2s, 6 four-point sparkles pop at a 40 ms stagger, then the existing typing, slam and card rise. Update both spec tables.
- [x] **Step 9:** Rewrite the part two intro and the Picks spec table from the guide's new section 6 text.
- [x] **Step 10:** Run the check. Expected: every line PASS, exit 0.
- [x] **Step 11:** Commit `docs(T58): show the anime set-down and ramen plating on the demo page`.

### Task 4: Catalog rebuild and verify

**Files:**
- Modify: `docs/brand/examples/index.html` (between the `catalog:gallery` markers only, regenerated)

- [x] **Step 1:** Run `node docs/brand/tools/catalog.mjs`. Expected: 80 kits, 0 placeholders.
- [x] **Step 2:** Run the check again, then `npm run verify`. Expected: check exit 0; verify green with initial JS unchanged at 115.3 KB.
- [x] **Step 3:** Screenshots of the Picks demo mid-set-down and at rest, the limit demo and the Reveal, at 375, 768 and 1280, into the PR body.
- [x] **Step 4:** Commit `docs(T58): rebuild the art catalog`, push `t58-anime-motion-guide`, open the PR `docs(T58): anime set-down guide and demo` naming SUMMIT-552. Gate: the owner approves the demo page; T59 and T60 step plans follow.

## Notes from the build

- The kit outlines are colored per food (measured range #423b0e to #d16733, median #8e5f1d), so `--c-art-line` is #7a4f1e, a step darker than the median so ticks read on white rice.
- Sizes with the 1.04 jitter factor: 76, 66, 59, 52, 49, 46.
- To keep the 700 ms move cap at +8% variation, the shred lowers over 420 ms and the round arrives over 380 ms (the design says "about 500" and "about 420"). Variation scales the move only, so the tail cap holds.
- The soft jiggle's third drawing is the rest pose, so the still beat starts 250 ms into the jiggle; the glint is 2 drawings 100 ms apart. Eggs, the longest tail, end exactly at 600 ms.
- The rapid-picks check ignores `reflow` animations (smooth layout glides are expected to keep running); the reduced-motion check counts drawn effect paths, since each portion keeps an empty effects group.
- `npm run verify` flaked on lazy-route unit tests (a different one each run) with the machine at load average 55 to 76; `vitest run --maxWorkers=4` passed 1264 of 1264, and every other verify step passed on its own.
