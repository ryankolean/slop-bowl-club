# T31: Worker core: router, assets, headers, health, cron, image store (SUMMIT-488)

Branch `t31-worker-core`. Contract: [C11](../../../factory/contracts.md#c11-http-api-worker-env-and-storage-task-t12).

**Done when:** the spec's CSP and headers are on both route types (static assets and Worker routes); `/api/health` answers per C11 (`turnstile: "production"` in production, `"test"` elsewhere); the daily cron cleans `limits`; the Worker bundle is under 3 MB; nothing heavy runs per request (10 ms CPU).

## Owns

- `worker/{index,router,headers}.ts`, `worker/api/admin-img.ts`, `worker/store/d1.ts`, `worker/cron.ts`
- stubs `worker/m2/{bowls,ratings,feed,published-meta}.ts` (pass to T48 to T51) and `worker/{limits,quota,turnstile}.ts` (pass to T33)
- `public/_headers`, new `tests/worker/*` files, this plan

## Steps

- [x] **Step 1:** orient (AGENTS.md, CLAUDE.md, worker and tests rules, plan Wave 4 and hand-offs, C11, the spec's Sharing, API, D1 schema, Tech stack, Operations, Security and abuse sections, `docs/factory/cloudflare.md`, `wrangler.jsonc`, `worker/*`, the T12 notes). Baseline `npm run verify` green.
- [x] **Step 2:** failing tests first, in `tests/worker/`:
  - `headers.test.ts`: every Worker response (health, unknown API route, a 501 stub, `/s/:code`, the asset fallthrough) carries `SECURITY_HEADERS`; `public/_headers` applies exactly `SECURITY_HEADERS` to `/*`.
  - `health.test.ts` (T01 file, updated for the C11 `Health` shape): ok, storage, Turnstile mode per environment, quota levels, 503 when storage fails or production runs test keys.
  - `router.test.ts`: every spec API route is registered; M2 routes answer 501 `ApiError`; wrong method 405; unknown 404; `/s/:code` serves the SPA shell.
  - `admin-img.test.ts`: 503 without a secret, 401 on a wrong key, 403 for a key outside the seed set, 413 over the size cap, 201 upsert for deny and fallback keys.
  - `d1-store.test.ts`: `ImageStore` on D1: has, get, first write wins, delete, usage.
  - `cron.test.ts`: the scheduled handler deletes `limits` rows older than 48 h and keeps the rest.
- [x] **Step 3:** `worker/headers.ts`, `worker/store/d1.ts`, `worker/{limits,quota,turnstile}.ts` stubs plus the health helpers, `worker/api/admin-img.ts`, `worker/m2/*`, `worker/router.ts`, `worker/cron.ts`, `worker/index.ts`, `public/_headers`.
- [x] **Step 4:** `npm run verify`; `wrangler deploy --dry-run --outdir` for the bundle size.
- [x] **Step 5:** commit, PR with evidence, watch CI and the preview smoke test.

## Decisions

- **Hand-rolled router** (the spec leaves Hono or hand-rolled to the builder): a static table of method, pattern and handler. No dependency, nothing to parse per request beyond one regex match.
- **Headers:** `withSecurityHeaders()` copies `SECURITY_HEADERS` onto every Worker response (API, `/s/`, `/img/`, the asset fallthrough). `public/_headers` covers static assets served without the Worker; a worker test keeps it equal to `SECURITY_HEADERS`.
- **Turnstile mode:** `"test"` outside production (D7: PR previews run on test keys). In production it is `"test"` when `TURNSTILE_SECRET` is unset or one of Cloudflare's published test secrets, else `"production"`. Health is 503 with `ok: false` when production reports `"test"`.
- **Quota level:** one read of the latest `quota` row: `rows_written` counts only for today; image count and bytes are running totals. `near` above 80% of any cap, `full` at the cap. The byte cap is `CAPS.imageBytes.d1` while `IMAGES_DB` is bound, else `.r2`.
- **Storage check:** health runs `SELECT 1` on `DB` and `IMAGES_DB` (reachability, per the spec) and reads the `quota` row, all in parallel; a failure is `storage: "error"` and 503. A failed quota read (missing schema) is an error in preview and production, where deploys migrate first, but not locally: Playwright waits for a 200 from `wrangler dev`, which starts on an unmigrated database in CI.
- **Status codes:** unknown `/api/*` path 404 `not_found`; known path with the wrong method 405 `bad_request`; M2 and not-yet-built M1 routes 501 `internal` ("Not built yet"). T01's unknown-route test expected `bad_request`; C11 has `not_found`, so the updated test pins that.
- **Routes owned by later Wave 4 tasks** (`/img/*`, `PUT` and `DELETE /api/img/*`, `/api/events`, `/api/stats`) are registered in `router.ts` and answer 501 until T33 and T34 wire their handlers in. `/s/:code` serves the SPA shell from `env.ASSETS` with `noindex`; T32 adds the meta rewrite there.
- **Admin seed route:** `PUT /api/admin/img/:key` with `X-Admin-Key`, compared in constant time (SHA-256 both sides, then `timingSafeEqual`); 503 when the secret is unset (fails closed), 401 on a wrong key, 403 when the key is not in `DENY_KEYS(ART_VERSION)` or a `fallbackKey(ART_VERSION, family | "generic")`, 413 above `PREVIEW.maxBytes`, 201 otherwise (upsert: replace an existing key). A new key charges the quota (`chargeQuota(env, 1, { bytes })`); a replaced key does not.
- **Retired codes:** not checked in T31 (no route here decodes a code). T32, T33 and T48 must reject them per the spec's API section: `decode()` still accepts retired items.
- **Cron:** `scheduled()` deletes `limits` rows whose `hour` is more than 48 hours before the scheduled time. The `17 4 * * *` trigger already exists at the top level of `wrangler.jsonc` and is inherited by both environments, so `wrangler.jsonc` is unchanged.

## Notes for later tasks

- T32: wire `rewriteShareMeta` into the `/s/:code` handler in `router.ts` (the only edit there); the shell is fetched from `env.ASSETS` at `/`.
- T33: replace the `/img/*` and `/api/img/*` 501 handlers in `router.ts` with `worker/api/img.ts`; `createD1Store(env.IMAGES_DB)` is the store; remove `__STUB__` from `limits.ts`, `quota.ts`, `turnstile.ts` and keep `turnstileMode` and `quotaLevel` signatures (health uses them). Outside production, `verifyTurnstile` should verify against the always-pass test secret (D7).
- T34: replace the `/api/events` and `/api/stats` 501 handlers; `checkAdmin()` in `admin-img.ts` is the constant-time admin check to reuse.
- T37: seed via `PUT /api/admin/img/<key>` with `X-Admin-Key`, `Content-Type: image/jpeg`, body at most `PREVIEW.maxBytes`.
- T43: `/api/health` is 503 with `ok: false` on storage errors or test Turnstile keys in production; `quota` is `near` or `full`.
