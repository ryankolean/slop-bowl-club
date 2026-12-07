# T02b: e2e Worker on migrated local D1, real publish, rate and feed e2e

Jira: [SUMMIT-545](https://ryan-kolean.atlassian.net/browse/SUMMIT-545).

## Problem

The e2e Worker (`npm run dev:worker`, started by Playwright's `webServer`) runs on a local D1 with no tables: nothing applies `migrations/` or `migrations-images/` before it starts, in CI or locally. So `tests/e2e/published.spec.ts` (T51) and `tests/e2e/feed.spec.ts` (T52) stub `POST /api/bowls`, `GET /api/bowls/:id`, the rating route, the feed and the leaderboard, and no browser test ever reaches the real M2 Worker code.

## Decisions

- Migrations run twice over, both idempotent: an explicit CI step (so the log shows them) and Playwright's `webServer` command (so local runs get the tables).
- Each test is its own client: a fixture gives every test a random `CF-Connecting-IP` on its `/api/*` requests and its API calls. Locally `wrangler dev` keeps a client-sent `CF-Connecting-IP`; in production Cloudflare sets it. So the per-IP publish (10 an hour) and rating limits, and the burst binding, stay exactly as they are, while a test never shares a bucket with another test or an earlier run on the same database.
- Unique bowls: a random archetype with random portions and a random ordered set of four veg, so no test re-publishes a code an earlier run stored (`existed: true` would skip the code path under test).
- Cleanup: the fixture deletes every bowl its test published, through the admin route with the `.dev.vars.example` key, so the persistent `.wrangler/state` D1 does not fill with high-ranked test bowls. No test relies on an empty table.
- The feed and leaderboard answers are kept 60 s per query in the Worker isolate (T50). A test that looks for a bowl it just published reloads until it shows, within a bound longer than that cache.
- The one stub kept: the feed's "next page and clean end" test needs exactly 25 bowls over two pages, which a shared, persistent database cannot produce without publishing 21 or more bowls per run.

## Steps

- [ ] Red: a new real-API spec (`tests/e2e/community.spec.ts`) publishes from the Reveal, rates on `/b/<id>`, and looks for the bowl in its family's feed and leaderboard; it fails on main (no tables: the publish never lands on `/b/`).
- [ ] `playwright.config.ts` `webServer`: `npm run db:migrate:local && npm run dev:worker`.
- [ ] `.github/workflows/ci.yml` `e2e` job: a "Apply local D1 migrations" step before `npm run test:e2e`.
- [ ] `tests/e2e/support/community.ts`: unique bowls, the per-test client fixture, API publish and cleanup.
- [ ] `published.spec.ts` and `feed.spec.ts` move to the real API; the pagination test keeps its stub.
- [ ] `tests/e2e/share/server.ts`: the header comment no longer says the tables are missing.
- [ ] Green: the new spec passes `--repeat-each=10` on Chromium and WebKit; `npm run test:e2e` passes twice in a row on the same local database.

## Verify

- [ ] `npm run verify`, `npm run test:e2e` (twice), `npm run test:visual`; CI e2e, visual and contract-guard green, with the migration lines in the e2e log.
