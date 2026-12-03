# T34: Events, stats and client analytics (SUMMIT-491)

Branch `t34-events-stats`. Contracts: [C10, C11](../../../factory/contracts.md#c10-platform-adapters-task-t12). Spec: Operations (Analytics), Security and abuse (Rate limits, Global caps, Admin endpoints, Headers), API table.

**Goal:** `POST /api/events` and admin `GET /api/stats` in the Worker, the browser analytics adapter, and the Cloudflare Web Analytics beacon injected at build.

**Done when:** batch max 20; `sendBeacon` on `pagehide`; event-name allowlist; quota drop order per spec; Cloudflare Web Analytics beacon injected deferred only when `VITE_CF_BEACON_TOKEN` is set, and allowed by the CSP.

## Steps

- [x] **Step 1:** baseline `npm run verify` on the untouched branch (green).
- [x] **Step 2:** failing tests first:
  - `tests/worker/events.test.ts`: 204 and daily counts for an allowlisted batch; 400 for an empty batch, more than 20 names, an unknown or server-only name, bad JSON and an oversized body; 429 when the hourly limit says no; events are dropped (204, nothing written) once today's `rows_written` passes 60k.
  - `tests/worker/stats.test.ts`: 503 with the secret unset, 401 without or with a wrong key, 200 `no-store` with today's counts (every client name present), quota usage and caps.
  - `tests/unit/analytics-adapter.test.ts`: dedupes per page view, ignores names off the allowlist, caps at 20, one `sendBeacon("/api/events")` on `pagehide` and none when empty, failures silent, no-op without `window` or `sendBeacon`.
  - `tests/unit/beacon-postbuild.test.ts`: no token, no change; with a token every `dist/**/*.html` gets one deferred beacon script, idempotent; an invalid token fails without printing it; the CSP allows the script and its connect host.
- [x] **Step 3:** `worker/api/events.ts`, `worker/api/stats.ts`, the two `worker/router.ts` entries (the router test drops them from its 501 list).
- [x] **Step 4:** `src/platform/analytics.ts` (stub flag deleted).
- [x] **Step 5:** `scripts/postbuild.d/30-beacon.mjs`.
- [x] **Step 6:** `npm run verify`, PR with evidence.

## Decisions

- **Drop order:** the events handler reads today's `quota` row and drops the batch (still 204, client failures are silent anyway) once `rows_written` passes `CAPS.d1RowsWrittenSoft`. Image uploads (T33) stop at that cap or later, so events always go first. A `"drop"` from `chargeQuota` also skips the write.
- **Rows charged:** one row per distinct name in the batch (one upsert each, in one `db.batch()`).
- **Check order:** body shape (CPU only), then `checkLimit`, then the quota read, then `chargeQuota`, then the write.
- **Stats** reports client event names only (`Stats.events` is `Record<EventName, number>`); missing names are 0. `rowsWritten` is today's; image totals come from the newest quota row (running totals).
- **Beacon:** a postbuild step, so it also reaches the archetype pages written by `10-prerender.mjs`. The token is validated as `[A-Za-z0-9]{16,64}` so it cannot break out of the attribute, and is never printed.
- **Body cap:** the events body is read as a stream with a byte counter and cancelled past 2048 bytes, so a missing or lying `Content-Length` cannot make the Worker buffer an unbounded body. The early `Content-Length` rejection stays. Stats takes no body.
