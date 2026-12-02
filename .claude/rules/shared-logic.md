---
paths:
  - "src/contracts/**"
  - "src/data/**"
  - "src/lib/**"
---

# Shared logic

- Pure TypeScript that runs in three places: the browser, the Worker and Node scripts. No React, no DOM, no `gsap`, no `worker/` imports (ESLint enforces this).
- The ingredient registry is append-only: never reorder, remove or reuse an index.
- No `Date.now()` or `Math.random()`. Take time and randomness as arguments (the injected rng).
- `src/contracts/**` changes only in a `contract-change` PR the owner asked for.
