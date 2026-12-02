---
paths:
  - "worker/**"
  - "migrations/**"
  - "migrations-images/**"
---

# Worker and migrations

- 10 ms CPU per request and no DOM. Import only contracts, data, lib and `src/art/version.ts`.
- Batch D1 calls with `db.batch()`: each call costs about 0.5 ms CPU.
- Migrations are additive only: new tables, new nullable columns, new indexes. Never drop or rename.
- Every non-2xx response returns the `ApiError` JSON shape from contract C11.
- HTML-escape anything injected into meta tags through HTMLRewriter.
- Never run `wrangler deploy` or `wrangler dev --remote`. Deploys happen only in GitHub Actions.
