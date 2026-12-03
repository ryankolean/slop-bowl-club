---
paths:
  - "tests/**"
---

# Tests

- Never edit `tests/contract/**` outside a `contract-change` PR. Never weaken, skip or delete a contract test to get green.
- No `.skip`, `.only`, `.todo`, `.fixme`, `.fails`, `skipIf` or `runIf` (contract-guard fails on them).
- Visual baselines come only from CI's pinned Playwright image via `npm run test:visual:update` (it dispatches `visual-baselines.yml` on the pushed branch and downloads the result); a PR that changes one explains every changed image.
- Name tests after the behavior, not the function.
- Every bug fix starts with a failing test.
