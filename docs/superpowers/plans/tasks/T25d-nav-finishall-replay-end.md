# T25d: finishAll only on real navigations; the replay ends at the static bowl

Jira: SUMMIT-537. Wave 4, lane motion, depends on T25b, T39a and T45. Owns: the plan's T25d row.

## Steps

- [x] First commit: the T25d index, wave and Owns rows, and this plan.
- [x] Red: `tests/unit/navigation-finish.test.ts` drives `watchNavigation` with a stub Navigation
      API and finds a replace that keeps the URL and the recorded step still finishes motion (3 of
      8 cases red on main). With T39a's hold removed from `src/pages/Build.tsx`,
      `tests/e2e/my-bowls-rebuild.spec.ts` "Rebuild plays the replay on the Reveal, once" is red too.
- [x] Green, navigation: `src/motion/navigation.ts` listens to `currententrychange` (after the entry
      changes, so the new step is readable) and finishes motion on a push, a traverse, or a replace
      that changes the URL or the recorded builder step. A replace that records a step on an entry
      that had none (BuilderLayout's mount) or the same step again (a reload) finishes nothing.
- [x] T39a's Reveal hold, its `armed` layout effect and the lint disable are gone;
      `my-bowls-rebuild.spec.ts`, `rapid-taps.spec.ts` and `reveal.spec.ts` pass unedited.
- [x] Red: `tests/e2e/replay-end-state.spec.ts` compares every pick, pile photo, piece and sauce
      stroke after a natural end, a tap and `finishAll()` on a navigation with the reduced-motion
      render; the two archetypes with a dollop fail (sauce strokes at y 0.165 vs 0.425).
- [x] Green, end state: the dollop scales around a per-stroke `transformOrigin` instead of an
      `svgOrigin`, which GSAP re-maps through the raised from-state when the tween starts and so
      left the dollop 260 units high.
- [x] The pile difference T39a saw (0.406 vs 0.400) is not motion: the pile box includes the
      shadow, which the photo fallback (Review Focus 5) un-offsets when a photo has not loaded in
      300 ms. Under a paused fake clock that races the network, in either motion mode. With a real
      clock every pile matches; the new spec compares the pile photo, not the shadow.
- [x] Verify: `npm run verify`, `npm run test:e2e`, visual with no baseline changes.
