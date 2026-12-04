# T25d: finishAll only on real navigations; the replay ends at the static bowl

Jira: SUMMIT-537. Wave 4, lane motion, depends on T25b, T39a and T45. Owns: the plan's T25d row.

## Steps

- [ ] First commit: the T25d index, wave and Owns rows, and this plan.
- [ ] Red: `tests/unit/navigation-finish.test.ts` drives `watchNavigation` with a stub Navigation
      API and finds a replace that keeps the URL and the recorded step still finishes motion.
- [ ] Red: `tests/e2e/replay-end-state.spec.ts` compares every pick, pile, piece and sauce part's
      box after a finished replay with the reduced-motion render of the same bowl.
- [ ] Green, navigation: `src/motion/navigation.ts` finishes motion on a push, a traverse, or a
      replace that changes the URL or the recorded builder step.
- [ ] Remove T39a's Reveal hold and its lint disable from `src/pages/Build.tsx`;
      `tests/e2e/my-bowls-rebuild.spec.ts` stays green unedited.
- [ ] Green, end state: fix the replay so its end state equals the static render.
- [ ] Verify: `npm run verify`, `npm run test:e2e`, visual with no baseline changes.
