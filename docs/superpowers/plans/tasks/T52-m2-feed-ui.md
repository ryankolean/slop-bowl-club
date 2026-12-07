# T52: M2 Slop Feed UI and leaderboards (SUMMIT-506)

Branch `t52-m2-feed-ui`. Contracts: [C11](../../../factory/contracts.md#c11-http-api-worker-env-and-storage-task-t12) (`FeedQuery`, `FeedItem`, `FeedRes`), C9 (fixtures, routes). Spec: Community (M2) (Experience: Feed, Leaderboards; Ranking), API (Worker), Empty, loading and error states. Wireframe: [W15](../../../wireframes/png/w15.png). API: `worker/m2/feed.ts` (T50).

**Goal:** the `/feed` page: sorts, the Top window, filters, keyset paging and the per-family leaderboard, built on `GET /api/bowls` and `GET /api/leaderboard`.

**Done when:** fixture w15 matches the spec and wireframe.

**Owns:** `src/pages/Feed.tsx`, `src/components/Feed/`; new tests (`tests/unit/feed-*.test.ts(x)`, `tests/e2e/feed.spec.ts`); new fixtures `src/dev/fixtures/w15*.ts` and their baselines `tests/visual/__screenshots__/w15*-*.png`; this plan. No edit scope needed: the router already maps `/feed` to `src/pages/Feed.tsx`, and fixtures are collected by glob.

## Steps

- [ ] **Step 1:** baseline `npm run verify` on the untouched branch.
- [ ] **Step 2:** failing unit tests first:
  - `feed-api`: query strings (defaults, window only for Top, family, diet, freeOf in allergen order, cursor) and the response guard (rejects a malformed `FeedRes`).
  - `feed-page`: Top this week loads first; switching sort, window, family and filters refetches with the right query; "Load more" appends the next page with the cursor and hides at `cursor: null`; a family shows its leaderboard ("Top Soy & Seitan bowls this week", top 10); cards link to `/b/<id>`; empty, loading and error (Retry) states; copy never shames.
- [ ] **Step 3:** `src/components/Feed/` (api client, cards, controls, leaderboard, states, motion) and `src/pages/Feed.tsx`.
- [ ] **Step 4:** fixtures `w15` (375), `w15-tablet` (768), `w15-desktop` (1280), with in-memory sample data used only on those fixture routes in dev and fixtures builds.
- [ ] **Step 5:** e2e `tests/e2e/feed.spec.ts` against the real local API (published bowls through `POST /api/bowls` with the Turnstile test token): sorts, window, filters, paging and opening `/b/<id>`.
- [ ] **Step 6:** `npm run verify`, e2e, visual baselines via `npm run test:visual:update`, UI check at 375 / 768 / 1280, PR with evidence.

## Decisions

- **Data access:** `src/components/Feed/api.ts` builds the query from the C11 `FeedQuery` type and validates every response at the boundary; nothing imports `worker/`.
- **Filters:** diet and "Free of" use the app's shared filters (C5 `useFilters`), so the builder and the feed agree; the sheet reuses `FilterChips`.
- **Family:** single select; tapping the selected chip clears it. A family shows its leaderboard banner, which expands to the top 10.
- **Paging:** an observer on a sentinel loads the next page near the end, and a "Load more" button is always there as the fallback.
- **Card image:** the cached image at `/img/v<ART_VERSION>/<code>.jpg` over a browser render (`BowlThumb`), which stays if the image fails.
- **Rating:** cards show the average and count; rating itself lives on the bowl page (T51) this task links to.
- **Fixture data:** fixtures cannot carry API data (C9), so the feed reads sample items in memory on the `w15*` fixture routes only, in dev and fixtures builds; production never includes them.
