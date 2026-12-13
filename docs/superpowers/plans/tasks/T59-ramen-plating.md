# T59 Ramen plating in the bowl renderer Implementation Plan

> **For agentic workers:** REQUIRED SUB-SKILL: Use superpowers:executing-plans to implement this plan task-by-task. Steps use checkbox (`- [ ]`) syntax for tracking.

**Goal:** The live bowl, the export, the share card and the video plate toppings the way the approved T58 demo does: inside the floor, shingled, tucked in with a contact shadow, on linen that fades into the page.

**Architecture:** Geometry stays pure in `src/art/geometry.ts` and `src/art/types.ts` (C6); `layers.tsx` (live), `export/svg.ts` (export, share card, OG) and `share/video/draw.ts` (video) draw from it, so all four agree. No motion changes (T60).

**Tech Stack:** React 19 SVG, Vitest, Playwright visual baselines (CI image).

**Spec:** `docs/superpowers/specs/2026-12-11-anime-plating-motion-design.md` section 4, brand guide section 7 (Plating), v1.7. Owner approved the T58 demo on 2026-12-13.

## Global Constraints

- `RING.size` = `[76, 66, 59, 52, 49, 46]`, `RING.radius` unchanged `[36, 42, 46, 50, 52, 54]` (guide section 7).
- At Extra (1.15) with maximum jitter (1.04), every portion's bounding circle (half its long edge) stays within `BOWL.floor` + 8 viewBox units, for 1 to 6 toppings.
- Neighbors overlap by at most 10% of a portion's long edge at that same worst case.
- Contact shadow: an ellipse in bowl space (unturned), `rx = size/3`, `ry = size/4`, offset `(size/24, size/16)` to the lower right, fill `#5f5346`, times the Portion scale; Light faintest, Extra deepest. No blur filter.
- Linen fade: static radial mask, opaque to 55% of the radius, clear at the edge.
- C6 is a `contract-change`: the PR carries the label; the owner approved via the design doc.

## Review Focus

1. A bowl with 6 Extra toppings whose jitter lands at +4%: nothing reaches past the lip (Task 1 geometry test, worst case).
2. A thumbnail list (My Bowls) with many bowls on one page: mask and gradient ids must not collide (Task 3 uses the bowl's own id prefix; test asserts unique ids per bowl).
3. The video export: a frame must show the contact shadow and the faded linen, not the old drop shadow (Task 2 and 3 draw.ts tests).
4. A long bowl summary in the collapsed header: wraps, no ellipsis, no horizontal scroll at 375 (Task 4 screenshot check).
5. Placeholder art (round-cropped heroes, used by the baselines): the shadow and ring sizes apply the same way (Task 2 tests run on placeholder entries).

---

### Task 1: Ring sizes inside the floor

**Files:** Modify `src/art/types.ts` (RING.size), `docs/factory/contracts.md` (C6 ring line), `tests/contract/art.test.ts`.

- [ ] Update the C6 constant test to `[76, 66, 59, 52, 49, 46]`; add `"every portion stays inside the floor at Extra with maximum jitter"`: for n 1..6, `(RING.radius[n-1] + RING.size[n-1] * 1.15 * 1.04 / 2) * RING.unit <= BOWL.floor + 8`; add `"neighbors shingle by at most 10%"`: for n 2..6, `w - chord <= 0.1 * w` where `w = size * 1.15 * 1.04`, `chord = 2 * radius * sin(PI / n)`. Run, expect FAIL.
- [ ] Change `RING.size`, the C6 contract line and the comment. Run, expect PASS.

### Task 2: Contact shadow replaces the drop shadow

**Files:** Modify `src/art/geometry.ts`, `src/art/layers.tsx`, `src/art/export/svg.ts`, `src/share/video/draw.ts`, `src/components/Bowl/Bowl.tsx`, `src/components/Hero/Hero.tsx`; tests `tests/unit/bowl.test.tsx`, `tests/unit/export-dom.test.tsx`, a new `tests/unit/contact-shadow.test.ts`.

**Interfaces:** Produces `contactShadow(size: number, portion: Portion): { cx, cy, rx, ry, opacity }` and `CONTACT_SHADOW_FILL` in `geometry.ts`. Removes `PORTION_SHADOW`, `shadowId`, `PortionShadows`. The `lift` group stays (motion targets it), with no filter; the ellipse is its first child, `data-part="contact"`, before `portion`, so it does not turn with the pose and does not fall with the entrance.

- [ ] Tests: `contactShadow` scales with size and Portion (Light < Regular < Extra in rx and opacity; regular rx = size/3); the bowl test's `shadowOf` reads the contact ellipse instead of `feDropShadow`; export-dom part list becomes `["spot", "lift", "contact", "portion", "pose", "portion-image"]` order as drawn and the export copy matches live; no `feDropShadow` anywhere in the live or export bowl. Run, expect FAIL.
- [ ] Implement. Opacities: light 0.15, regular 0.2, extra 0.26. `draw.ts` walks `ellipse` (fill path) and drops the shadow-filter code. Run, expect PASS.

### Task 3: Linen fades into the page

**Files:** Modify `src/art/geometry.ts` (`LINEN_FADE = { opaque: 0.55 }`), `src/art/layers.tsx` (`Surface` takes `maskId`), `src/art/export/svg.ts`, `src/share/video/draw.ts`, `src/components/Bowl/Bowl.tsx`; tests in `tests/unit/bowl.test.tsx` and `tests/unit/export-dom.test.tsx`.

- [ ] Tests: the surface image carries `mask="url(#<prefix>-linen)"`; the mask holds a radial gradient with stops at 0.55 (white) and 1 (black); two bowls on one page have different mask ids; the export SVG has the same mask. Run, expect FAIL.
- [ ] Implement. `draw.ts` draws a masked image through a cached offscreen canvas with the same radial gradient (`destination-in`). Run, expect PASS.

### Task 4: The label wraps

**Files:** Modify `src/components/Shell/BuilderLayout.module.css` (`.summaryText`: no `nowrap`, no ellipsis, `overflow-wrap: anywhere`).

- [ ] Check in the preview at 375 with a six-topping bowl scrolled: the summary wraps and `scrollWidth === clientWidth`.

### Task 5: Verify and baselines

- [ ] `npm run verify`; `npx playwright test --project e2e` where it touches the bowl.
- [ ] Preview `/dev/fixture/*` bowls at 375, 768, 1280 with kits; screenshots to the owner.
- [ ] Push, run `npm run test:visual:update`, commit the new bowl baselines and list each changed one in the PR body with the reason (smaller portions, contact shadow, linen fade).
- [ ] PR with the `contract-change` label; merge when green; Jira SUMMIT-553 Done.
