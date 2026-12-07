# T49: Ratings API and Bayesian score (SUMMIT-503)

Branch `t49-m2-ratings`. Contracts: [C4](../../../factory/contracts.md) (`score.ts`), [C11](../../../factory/contracts.md#c11-http-api-worker-env-and-storage-task-t12) (`RateBody`, `ApiError`, `checkLimit`, `verifyTurnstile`). Spec: Community (M2) (Rate, Identity and abuse, Ranking), API (Worker), D1 schema (sketch), Security and abuse.

**Goal:** `POST /api/bowls/:id/rating` in `worker/m2/ratings.ts` and `bayesScore` in `src/lib/score.ts`.

**Done when:** one D1 batch per rating; Bayesian score per spec (stored in `bowls.score`); re-rate applies the delta (no double counting).

**Owns:** `worker/m2/ratings.ts`, `src/lib/score.ts`. Edit scope amended in this PR's first commit (Ownership rules, rule 5; owner T31 merged): `tests/worker/router.test.ts` (drop only `POST /api/bowls/abc123/rating` from the 501 list).

## Steps

- [x] **Step 1:** baseline `npm run verify` on the untouched branch (green).
- [x] **Step 2:** failing tests first:
  - `tests/unit/score.test.ts`: the prior with no votes, the exact formula, many votes converge to their mean, one 5-spoon vote ranks below forty 4.6 votes. The C4 contract test `tests/contract/score.test.ts` turns from expected-fail to pass.
  - `tests/worker/ratings.test.ts`:
    - a first rating answers 200 with `{ id, avg, count, score, mine }`, stores the `ratings` row under the HMAC voter hash, adds stars and one vote to `bowls`, stores `score = bayesScore(sum, count)` and adds to today's `rating_daily` row;
    - a re-rate replaces the vote: the bowl's sum moves by new minus old stars, the count is unchanged, and today's `rating_daily` row gets the same delta with count unchanged;
    - several voters accumulate, and the stored score always equals `bayesScore` of the stored sum and count;
    - exactly one `db.batch()` per rating, and no other D1 call besides the hourly `limits` check;
    - 400 `bad_request` for a body that is not `{ stars, turnstile }`, stars outside the integers 1 to 5, a missing or malformed `X-Anon-Id`, or a body over the cap;
    - 404 `not_found` for a malformed id or a bowl that does not exist (nothing written);
    - 429 `rate_limited` from the burst binding and after 60 ratings in an hour;
    - 403 `turnstile_failed`, with siteverify asked for action `rate` and cdata = bowl id;
    - a rating counts one `rating` event and its rows in today's `quota`;
    - `GET /api/bowls/:id` then shows the caller's stars.
  - `tests/worker/router.test.ts`: the rating route leaves the 501 list.
- [x] **Step 3:** `src/lib/score.ts` (stub flag deleted).
- [x] **Step 4:** `worker/m2/ratings.ts` (stub flag deleted).
- [x] **Step 5:** `npm run verify`, `npm run test:e2e`, PR with evidence.

## Decisions

- **Check order** (cheap first, as publish): body size and shape, stars, bowl id format, `X-Anon-Id` (a UUID, as `GET /api/bowls/:id` accepts), voter hash (fails closed with 503 when `HMAC_KEY` is unset), then the burst binding, the D1 `limits` row (`rating`), Turnstile (`rate`, cdata = bowl id), then one `db.batch()`.
- **One batch, delta computed in SQL:** the batch is a transaction, so its statements read the old stars with a subquery on `ratings` before the upsert. Order: update `bowls` (sum plus new minus old stars, count plus one only when there was no earlier vote, score recomputed from those same expressions), upsert today's `rating_daily` row with the same deltas, upsert `ratings`, count the `rating` event and the quota rows, read back the bowl's stats and the caller's stars. Every write is conditional on the bowl existing, so a rating for a missing bowl writes nothing and answers 404. Two racing ratings by one voter serialize: the second sees the first as its old vote.
- **Score in SQL** uses `BAYES.m` and `BAYES.C` bound as parameters, the same formula as `bayesScore`; the tests compare the stored value with `bayesScore`.
- **Response:** 200 `{ id, avg, count, score, mine }` (`RateRes`, exported from `ratings.ts` next to T48's `BowlRes`), so the page can update its spoons without a second request. No new contract type: the C11 route table does not fix this response.
- **Re-rate day:** the delta always goes to today's `rating_daily` row, even when the first vote was on an earlier day (spec, Ranking: approximate by design). A re-rate row can carry a sum with count 0.
- **Quota:** ratings are never dropped at the soft cap (spec, Global caps), but their six rows (ratings, bowls, rating_daily, events, limits, quota) are counted in today's `quota` row.
