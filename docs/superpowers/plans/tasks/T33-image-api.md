# T33: Image cache API, Turnstile, limits, quota (SUMMIT-490)

Branch `t33-image-api`. Contract: [C11](../../../factory/contracts.md#c11-http-api-worker-env-and-storage-task-t12) (route table and PUT check order).

**Done when:** every guard in the spec's Upload guards section has a worker test; first write wins; the archetype deny list is enforced; retired codes are rejected; nothing heavy runs per request (10 ms CPU).

## Owns

- `worker/api/img.ts`, `worker/{turnstile,limits,quota}.ts` (stubs from T31; `__STUB__` deleted)
- the four `/img/*` and `/api/img/*` entries in `worker/router.ts` (nothing else there)
- new `tests/worker/{img,limits,quota,turnstile}.test.ts`, this plan

## Steps

- [x] **Step 1:** orient (AGENTS.md, CLAUDE.md, worker and tests rules, plan T33 row, spec Sharing, API, D1 schema, Security and abuse, C11, D2, D7, T31 notes and code). Baseline `npm run verify` green.
- [x] **Step 2:** failing tests first in `tests/worker/`:
  - `img.test.ts`: GET serves the stored image (`immutable`), the family fallback, the generic fallback for an invalid code or stale version (`max-age=300`), 404 `no-store` with nothing seeded; HEAD 200 or 404 and never the fallback; PUT guards in C11 order: `stale_version`, `invalid_code` (bad code and retired item), `not_canonical`, `forbidden` (archetype key), `too_large` (header and streamed body), `bad_image` (magic bytes, wrong size, no frame header), `rate_limited` (burst binding and D1 hourly), `turnstile_failed` (missing token, siteverify fails, wrong action or cdata), `quota_exceeded`; 201 then 409 `exists` (first write wins, bytes unchanged); admin DELETE 503, 401, 204.
  - `limits.test.ts`: 30 per hour and 100 per day for images, the other actions' hourly limits, rejected attempts do not count, IPv6 shares a /64 bucket, the key is an HMAC (no raw IP stored), fails closed without `HMAC_KEY`.
  - `quota.test.ts`: object and byte caps, refunds, running totals copied forward to a new day, events drop at 60k rows, images stop at 80k rows.
  - `turnstile.test.ts`: production checks success, hostname, action and cdata; outside production the always-pass test secret is used and only `success` counts; fetch errors and oversize tokens fail closed. `fetch` is always mocked.
- [x] **Step 3:** `worker/{limits,quota,turnstile}.ts`, `worker/api/img.ts`, router entries. Remove the four img routes from the 501 list in `tests/worker/router.test.ts` (they are built now).
- [x] **Step 4:** `npm run verify`.
- [x] **Step 5:** commit, PR with evidence, watch CI.

## Decisions

- **Check order** is C11's: version, decode (plus retired), canonical, deny list, `Content-Length`, JPEG header, `RATE_LIMITER`, D1 limits, Turnstile, quota, `putIfAbsent`. Everything before the burst limiter is CPU-only and costs no I/O.
- **Retired codes:** `decode()` accepts retired items so old links still render; uploads reject them as `invalid_code`, since a new preview for retired art is never needed.
- **Body size:** the `Content-Length` header is checked first, then the body is read through a bounded reader that stops at `PREVIEW.maxBytes + 1`, so a chunked upload cannot make the Worker buffer more.
- **JPEG check:** magic bytes `FF D8 FF`, then a marker walk to the first SOFn frame header for height and width; SOS or EOI before a frame header is `bad_image`. Quality is not checkable from the bytes and is left to the client.
- **Limits:** one conditional upsert per request on `limits` keyed `HMAC-SHA256(HMAC_KEY, ip or IPv6 /64)` (base64url, 16 bytes) plus `:action`. It increments the current unix hour only while the hour count and the 24 h sum are under the limit, so rejected attempts do not use up the allowance. Images 30/h and 100/day; events 10/h, publishes 10/h, ratings 60/h (no daily cap). Without `HMAC_KEY` every write is refused (fails closed).
- **Burst guard:** `RATE_LIMITER.limit({ key: "<ip bucket>:img" })` before the D1 limit.
- **Turnstile:** POST to siteverify with the secret, token and `remoteip`, 5 s timeout. Production checks `success`, `hostname` in `TURNSTILE_HOSTS`, `action` and `cdata`. Outside production the always-pass test secret is used (D7), whose dummy responses carry no real hostname, action or cdata, so only `success` counts there. Empty or oversize (over 2048 chars) tokens and any fetch or parse error fail closed.
- **Quota:** `chargeQuota` is one atomic `INSERT ... SELECT ... ON CONFLICT DO UPDATE` with the cap in both `WHERE` clauses: "drop" means nothing was charged. A new day's row copies the image running totals forward. Rows-only charges (events) drop once today's `rows_written` reaches 60k (`CAPS.d1RowsWrittenSoft`); image charges stop at 80k, so events go first and 20k rows of the 100k daily free limit stay for M2 ratings and publishes. Images also stop at 30,000 objects or the byte cap for the bound store. An upload charges 3 rows (limits, quota, image).
- **Quota counts only stored images** (security review): repeat uploads of an existing key must not burn the caps for everyone. The images and main databases cannot share a batch, so the upload checks `has(key)` first (409 `exists`, nothing charged), then `chargeQuota` (the cap gate, 507 on "drop"), then `putIfAbsent`; if another upload won the race in between, `refundQuota` reverses the charge on the same day's row.
- **GET:** the stored image when the version is current and the code decodes; otherwise the fallback for the first protein's family, then the generic one (stale version or invalid code go straight to generic). At most two D1 reads.
- **DELETE** reuses `checkAdmin()` from `admin-img.ts`; the quota running totals are not reduced (no signature for it, and it errs toward stopping early).

## Notes for later tasks

- T34: `checkLimit(env, ip, "events")` takes the raw `cf-connecting-ip`; `chargeQuota(env, rows)` drops at 60k rows today.
- M2 (T48, T49): rows-only charges currently drop at the events threshold; publishes and ratings need their own threshold (an additive option on `chargeQuota`) when they land.
