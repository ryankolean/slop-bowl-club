# T12: Contracts C10 and C11: platform, API, env, migrations (SUMMIT-462)

Branch `t12-contract-platform-api`. Contracts: [C10, C11](../../../factory/contracts.md#c10-platform-adapters-task-t12).

**Done when:** the migrations apply to local D1; a typed route map in `api.test.ts` covers every route in C11 and `tsc` passes; `worker/env.ts` matches the bindings and vars in `wrangler.jsonc` (both envs) and the Worker secrets `TURNSTILE_SECRET`, `ADMIN_KEY`, `HMAC_KEY`.

## Owns

- `src/platform/{types,web,index}.ts`; safe-fake stubs `src/platform/{storage,share,download,audio,haptics,history,analytics}.ts` (hand-offs below)
- `src/contracts/api.ts`, `worker/env.ts`, `worker/store/types.ts`
- `migrations/0001_m1.sql`, `migrations-images/0001_images.sql`
- `tests/contract/{platform,api}.test.ts`, `tests/worker/migrations.test.ts`, plus the new test file `tests/worker/env.test.ts`
- This plan

## Steps

- [x] **Step 1:** orient (AGENTS.md, CLAUDE.md, rules for worker, shared logic and tests, the Wave 1 intro, C10, C11, the spec's API, D1 schema, Security and abuse, Sound and Navigation sections, `wrangler.jsonc`, `worker/index.ts`, `src/contracts/*`). Baseline `npm run verify` green.
- [x] **Step 2:** failing tests first:
  - `tests/contract/api.test.ts`: a route map typed per route (`RouteTypes`) whose keys must equal the routes parsed from the C11 table and include every M1 route of the spec's API table; every status and error code the table names for a row is in the map; admin rows are admin routes; the C11 body types; `imageKey`, `fallbackKey`; `DENY_KEYS` never holds a fallback key and is a fresh set; one deny key per archetype through `contractIt(Codec, ...)` (expected failure until T13); `SECURITY_HEADERS` equals the CSP parsed from the spec, plus nosniff and the referrer policy.
  - `tests/contract/platform.test.ts`: `getPlatform()` is a singleton with every C10 method; storage round-trips JSON copies per area, overwrites, removes and answers false for an unserializable value; share, download, haptics, audio, history and analytics never throw in Node and answer with a declared value.
  - `tests/worker/migrations.test.ts`: both sets apply to local D1 in the production layout (DB, IMAGES_DB) and the preview layout (both in one database, distinct names in `d1_migrations`); table shapes match the spec sketch; additive statements only; re-applying is a no-op; event upsert and a JPEG blob round trip.
  - `tests/worker/env.test.ts`: `keyof Env` equals the bindings, vars, secrets and the optional R2 binding; every environment in `wrangler.jsonc` (local, preview, production) binds exactly those bindings and vars, exactly one image store, and no secret as a var; the test runtime gets the local bindings.
- [x] **Step 3:** `src/contracts/api.ts`, `worker/env.ts`, `worker/store/types.ts`, both migrations.
- [x] **Step 4:** `src/platform/types.ts`, the seven stubs, `web.ts`, `index.ts`.
- [x] **Step 5:** `npm run db:migrate:local`, `npm run verify`.
- [x] **Step 6:** commit and open the PR labeled `contract-change` with evidence.

## Decisions

- **Stub shape.** Each adapter module exports `create<Name>()` (`createStorage`, `createShare`, `createDownload`, `createHaptics`, `createAudio`, `createHistory`, `createAnalytics`) and `__STUB__`. `web.ts` calls only those factories, so an implementer replaces the body and deletes `__STUB__` without touching `web.ts`. `createWebPlatform()` builds a fresh platform (tests use it); `getPlatform()` memoizes one.
- **Safe fakes.** Storage keeps JSON strings in memory, like Web Storage. Share and download answer `"failed"` (nothing can leave the page yet). Audio is silent but remembers mute (default unmuted). History keeps a stack and calls the top `onPop` on `pop()`, never touching `window.history`; `standalone()` is false.
- **Contract tests run in Node,** so they pin behavior every adapter must keep without a DOM (never throw, declared result values, storage memory fallback). Browser behavior is the implementers' own tests.
- **The route map lives in the test.** It is checked against the C11 table and the spec's M1 API rows by parsing both documents, so a route added there fails the suite. M2 routes are declared as body types only (C11 declares no M2 statuses yet).
- **Env test** is a new file, `tests/worker/env.test.ts`, because it needs `worker/env.ts` types and the Workers runtime. It reads `wrangler.jsonc` and the SQL files through Vite's `import.meta.glob` (the Workers runtime has no file system), so `vitest.workers.config.ts` stays untouched.
- **`DENY_KEYS`** imports `encode` from `src/lib/codec.ts` (T07 stub, T13). With the stub it holds one empty-code key, which is never a real image key.
- **Migrations** hold only M1 tables (`events`, `limits`, `quota`); M2 tables come in a later numbered migration. File names differ between the two sets because preview applies both to one database and wrangler tracks applied migrations by name.

## Notes for later tasks

- T17 (storage), T21a (history), T36 (share, download), T40 (audio, haptics), T34 (analytics): keep the `create*` export name and signature; delete `__STUB__`; keep `tests/contract/platform.test.ts` green in Node (guard DOM access).
- T31: `Env` is in `worker/env.ts`; `env` from `cloudflare:workers` is not yet typed as `Env` (cast, or augment `Cloudflare.Env` in T31). Unknown `/api/*` routes already answer 404 `bad_request` (T01), so there is no one-to-one code-to-status table.
- T33: the `quota` row starts at zero for a new day; copy `images_count` and `images_bytes` forward when inserting it.
