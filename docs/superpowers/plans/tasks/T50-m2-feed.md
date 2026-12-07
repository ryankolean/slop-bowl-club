# T50: M2 feed and leaderboard API (SUMMIT-504)

Branch `t50-m2-feed`. Contracts: [C11](../../../factory/contracts.md#c11-http-api-worker-env-and-storage-task-t12) (`FeedQuery`, `FeedItem`, `FeedRes`). Spec: Community (M2) (Feed, Leaderboards, Ranking), API (Worker), D1 schema (sketch).

**Goal:** `GET /api/bowls` and `GET /api/leaderboard` in `worker/m2/feed.ts`.

**Done when:** keyset pagination; filters; 60 s isolate cache; leaderboard.

**Owns:** `worker/m2/feed.ts`; new `tests/worker/feed.test.ts`; this plan. Edit scope, amended in this PR's first commit (Ownership rules, rule 5; T31 merged): `tests/worker/router.test.ts` (drop only `GET /api/bowls` and `GET /api/leaderboard` from the 501 list).

## Steps

- [x] **Step 1:** baseline `npm run verify` on the untouched branch (green).
- [x] **Step 2:** failing tests first, `tests/worker/feed.test.ts`, seeding `bowls` and `rating_daily` rows directly (scores are T49's to maintain):
  - Top all time orders by stored `score` desc, then `id`; New by `created_at` desc, then `id`; Most protein by `protein_g` desc, ties by `score` desc, then `id`;
  - Top this week ranks by the Bayesian score over the last 7 days of `rating_daily` rows (older rows ignored, a bowl with no rows scores the prior 3.5);
  - keyset pages of 20: walking every page returns each bowl exactly once in order, including ties and fractional scores, and the last page answers `cursor: null`;
  - filters: family; diet `vegan` and `vegetarian` (vegan plus vegetarian); `freeOf` as an allergen bitmask; combined with AND;
  - 400 `bad_request` for an unknown sort, window, family, diet or allergen, and for a malformed cursor or one from another sort;
  - items carry the `FeedItem` shape (allergen names, macros, avg, count, score);
  - the response is cached in the isolate for 60 s per normalized query (a new row is hidden until the 60 s pass; parameter order shares an entry);
  - leaderboard: top 10 for a family, week by default and `window=all` by stored score, `cursor: null`, cached the same way.
- [x] **Step 3:** `worker/m2/feed.ts` (stub flag deleted): one D1 query per request.
- [x] **Step 4:** `tests/worker/router.test.ts` edit scope.
- [x] **Step 5:** `npm run verify`, `npm run test:e2e`, PR with evidence.

## Decisions

See the PR body; kept in sync there.
