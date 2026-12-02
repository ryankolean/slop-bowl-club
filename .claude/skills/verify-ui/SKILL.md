---
name: verify-ui
description: Verify a UI fixture screen at 375, 768 and 1280 against the spec and its wireframe, and collect PR evidence. Use after building or changing any screen.
argument-hint: <fixture-id>
---

# Verify UI

Input: a fixture id (a file in `src/dev/fixtures/<id>.ts`).

1. Start the full app: `preview_start` with config `sbc-worker` (or `npm run dev:worker`). Open `/dev/fixture/<id>`.
2. At 375x812, 768x1024 and 1280x800:
   - check `document.documentElement.scrollWidth === document.documentElement.clientWidth`;
   - read the console: no errors;
   - run axe (`@axe-core/playwright`): no serious or critical violations.
3. Screenshot each size to `test-results/verify-ui/<id>-<width>.png`.
4. Hand the screenshots, the fixture's `wireframe` PNG (`docs/wireframes/png/<wireframe>.png`) and its `spec` section to the `evaluator` subagent. Do not grade your own screen.
5. Write the evidence list for the PR: screenshot paths, scroll and console results, axe summary, evaluator scores.

Any evaluator score under 4, any horizontal scroll or any console error means the screen is not done.
