# T25: Motion entrances, registry and replay (SUMMIT-477)

**Owns:** `src/motion/{entrances/*,registry.ts body,replay.ts,steam.ts,gsap.ts}`, plus `src/motion/{goo,reduced,navigation}.ts` (new motion helpers), this plan and new tests.

**Done when:** each form's entrance per W22; rapid-tap rule; reduced-motion fades; replay at 4 s or less; the steam idle loop (off under reduced motion); `finishAll()` on navigation.

**Inputs:** spec, Animation choreography and Reduced motion; W22; contracts C6 (layer ids, `data-part` names) and C7; `docs/spikes/motion.md` (Proposed adjustments 1 and 3); the T24 hooks in `src/components/Bowl/` (`useBowlMotion` plays entrances, `useLeaving` awaits `exit`).

**Coordinator guidance (T19):** goo is set in one step on the static sauce layer right after its draw, never faded in; the apply frame is measured and goo is dropped for the session past 25 ms; `hardwareConcurrency <= 4` skips it; a filtered layer is never animated (the filter comes off before a redraw, an exit, the replay or an ancestor tween, and goes back after).

## Steps

- [x] Baseline: `npm ci`, `npm run verify` green on `main` (6df817d).
- [x] Failing tests first, `tests/unit/motion-*.test.ts` (jsdom):
  - entrances: every form animates its pieces and pile, sets `land <= settle <= end`, hides pieces at the start and shows them at the end; reduced is one 150 ms layer fade.
  - sauce: drizzle draws edge, color and highlight with DrawSVG (falls back to a fade without `getTotalLength`); dollop drops and spreads; both clear goo first.
  - registry: rapid taps jump another running entrance to 0.9 (non-entrance keys are left alone); same key finishes the old one; `exit` rebuilds the entrance on the `<key>:out` layer, reverses it at 1.5x, then fades, and resolves; `exit` of an item never played rebuilds from the DOM; `finishAll` finishes exits too.
  - replay: bases, then wedges, then sauces, in order; compressed to `maxSeconds`; reduced jumps to the end; goo comes off and returns after.
  - steam: loops forever, off under reduced motion.
  - goo: gate (reduced, `hardwareConcurrency <= 4`), one-step apply, session drop past 25 ms, suspended under an animated ancestor.
  - navigation: `popstate` and the Navigation API `navigate` event call `finishAll`.
- [x] Implement `gsap.ts` (plugins), `entrances/*`, `registry.ts` body (delete `__STUB__`), `replay.ts`, `steam.ts`, `goo.ts`, `navigation.ts`.
- [x] Wire the steam loop into the bowl (one `useGSAP` call in `useBowlMotion.ts`, T24's file: the bowl is the only place that holds the steam layer).
- [x] `npm run verify`; e2e and visual in CI; UI check at 375, 768, 1280 on `/dev/fixture/w18` and the Build page; measure the goo apply frame.
