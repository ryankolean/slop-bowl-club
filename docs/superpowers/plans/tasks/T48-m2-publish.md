# T48: M2 schema and publish API (SUMMIT-502)

Branch `t48-m2-publish`. Contracts: [C11](../../../factory/contracts.md#c11-http-api-worker-env-and-storage-task-t12). Spec: Community (M2) (Publish, Identity and abuse), API (Worker), D1 schema (sketch), Security and abuse.

**Goal:** the M2 tables in `migrations/0002_m2.sql`, and `POST /api/bowls`, `GET /api/bowls/:id` and admin `DELETE /api/bowls/:id` in `worker/m2/bowls.ts`.

**Done when:** publish is idempotent on the canonical code; the server derives every field.

## Steps

- [x] **Step 1:** baseline `npm run verify` on the untouched branch (green).
- [x] **Step 2:** failing tests first:
  - `tests/worker/migrations-m2.test.ts`: `0002_m2.sql` is additive only and creates `bowls` (with `score REAL NOT NULL DEFAULT 3.5`), `ratings` and `rating_daily` with every column, key and index from the spec sketch; `code` is unique; `stars` outside 1 to 5 is refused; it applies in the preview layout next to the image migrations.
  - `tests/worker/bowls.test.ts`:
    - publish answers 201 `{ id, existed: false }` and stores name, family, diet, allergen mask and rounded macros from `deriveBowl`, with `score` 3.5 and no ratings;
    - re-publishing the same canonical code answers 200 with the same id and `existed: true`, writes nothing, and skips the rate limit and Turnstile;
    - client-sent derived fields (name, kcal, diet, family, allergens, score, id) are ignored;
    - 400 `bad_request` for a body that is not `{ code, turnstile }` strings or is too large; 400 `invalid_code` for a code that does not decode or holds a retired item; 400 `not_canonical`;
    - 429 `rate_limited` from the burst binding and after 10 publishes in an hour; 403 `turnstile_failed`, with siteverify asked for action `publish` and cdata = code;
    - a publish counts one `publish` event and its rows in today's `quota`;
    - `GET /api/bowls/:id` answers the bowl with rating stats and the caller's stars, 404 for an unknown id;
    - admin `DELETE /api/bowls/:id`: 503 unset, 401 wrong key, 204 removes the bowl, its ratings and `rating_daily` rows, 404 when absent.
- [x] **Step 3:** `migrations/0002_m2.sql`.
- [x] **Step 4:** `worker/m2/bowls.ts` (stub flag deleted).
- [x] **Step 5:** `npm run verify`, `npm run test:e2e`, PR with evidence.

## Decisions

- **Check order** (cheap first, as the image PUT): body shape, decode and retired items, canonical form, then the existing-code lookup (a re-publish returns the post without spending the client's hourly allowance or a Turnstile token), then the burst binding, the D1 `limits` row, Turnstile (`publish`, cdata = code), then one `db.batch()`.
- **Idempotency under a race:** the insert is `ON CONFLICT (code) DO NOTHING` and the same batch reads the row back by code, so two concurrent publishes of one code both answer with the single stored id. The `events` and `quota` writes in that batch only apply when this request's new id is the stored one.
- **Derived fields:** only `code` is read from the body. Name, family, diet, allergen mask and macros (kcal and grams rounded with `roundMacros`) come from `deriveBowl(decode(code))`.
- **Ids:** 8 random bytes as base64url (11 characters). `GET` and `DELETE` answer 404 for anything else without a query.
- **Quota:** publishes are never dropped (spec: past the soft cap events go first, then images, keeping headroom for ratings and publishes), but their rows are still counted in today's `quota` row so `/api/stats` and the event and image caps see them.
- **X-Anon-Id on publish:** the `bowls` table has no publisher column, so publish does not need or store it. `GET /api/bowls/:id` uses it to return the caller's stars through the HMAC voter hash, exported as `voterHash` for T49.
- **`created_at`** is unix seconds, as in `images`.
