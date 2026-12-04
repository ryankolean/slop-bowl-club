# T26: protein meter

Jira: SUMMIT-478. Contracts: `docs/factory/contracts.md` C8 (tokens), C9 (`ProteinMeterProps = { macros: Macros }`, test id `meter-value`, renamed to `protein-meter-value` in T30a), C12 (test layout). Owns `src/components/ProteinMeter/`, new `tests/unit/*` files and this plan.

## Steps

- [x] Orient: AGENTS.md, CLAUDE.md, `.claude/rules/{motion,tests}.md`, the T26 rows in the plan, the spec's live protein meter (feature 12), Motion vocabulary (signature beats), Screen readers and Reduced motion, C7, C8, C9, C12, `src/lib/macros.ts`, `src/motion/registry.ts`, the primitives harness. No ProteinMeter stub or contract test exists.
- [x] Baseline: `npm run verify` green on the untouched branch.
- [x] Failing tests first: `tests/unit/protein-meter.test.tsx` (meter role and values, valuetext wording, ticks at 20 / 30 / 40 g, `aria-hidden` count-up with stable final text, count-up tween, reduced motion jumps, pop on crossing a tick, styles use tokens only).
- [x] Implement `ProteinMeter.tsx`, `ProteinMeter.module.css`, `index.ts`, and a `ProteinMeter.harness.tsx` so `/dev/fixture/primitives` shows it.
- [x] `npm run verify` green; screenshots at 375 / 768 / 1280 from `/dev/fixture/primitives`; PR.

## Decisions

- Values come from `roundMacros` in `src/lib/macros.ts`, so the meter shows the same integers as cards and the Reveal.
- Scale: 0 to 50 g, so the 40 g tick sits at 80% with room past it. A bowl above 50 g fills the bar; `aria-valuemax` grows to the value so `aria-valuenow` never exceeds it.
- `aria-valuetext`: "32 grams protein, past the 30 gram mark" (spec wording); "past" counts from reaching the tick; below 20 g it is just "12 grams protein".
- The count-up numbers (protein, kcal, carbs, fat) are `aria-hidden` and written straight to the DOM from the tween, so React does not re-render per frame. Each sits beside visually hidden text with the final value.
- Motion: one GSAP timeline per change through `useGSAP` with the meter as scope; the bar fill animates `scaleX` (transform) and a crossed tick pops with `scale` (under 600 ms, the spec's signature beat) and plays the `pop` sound through T40's `createFeedback(getPlatform()).beat("pop")`, so the sound toggle mutes it. The timeline is handed to the motion registry (`play("meter", tl)`) so `finishAll()` (navigation, fixtures) jumps it to the end. First render and reduced motion set the final values with no tween and no pop scale; the sound still plays on a crossing.
- Layout follows W03: a full-width bar, then "46 g protein" on the left and "575 kcal / C 42 / F 22" on the right. Ticks carry no number labels (a first draft with labels overlapped at 375 and W03 has none).
- Reduced motion is the media query or the fixture route's `data-reduced-motion` flag on `<html>`.
