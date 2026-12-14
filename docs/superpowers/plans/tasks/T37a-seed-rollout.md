# T37a Seed survives version rollout

**Goal:** the deploy's Seed images step stops failing when a PUT reaches the old Worker version during rollout.

**Cause:** run 49333713433 attempt 1. `/api/health` reported the new `ART_VERSION`, then a PUT reached the old version, whose seed keys use the previous `ART_VERSION`, and got 403. The seed treated every 4xx as final.

- [x] Failing tests in `tests/unit/seed.test.ts`: a 403 is retried 5 s apart until a 2xx; a 403 that outlasts `rolloutTries` fails, naming the key but not the admin key; the fail-fast case moves to a 401.
- [x] `scripts/render/seed.mjs`: a 403 retries on its own budget (`rolloutTries`, default 24, two minutes); other 4xx fail fast; 5xx and network retries unchanged.
- [x] `npm run verify` green.
- [ ] PR, merge, the next production deploy seeds cleanly, SUMMIT-555 Done.
