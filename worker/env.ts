// Contract C11 Worker env. Bindings and vars mirror wrangler.jsonc (local, preview, production);
// tests/worker/env.test.ts keeps them in step. Secrets are set per environment with
// `wrangler secret put` (docs/factory/runbook-secrets.md) and locally in .dev.vars.
export interface Env {
  ASSETS: Fetcher;
  DB: D1Database;
  // Exactly one image store is bound, per the owner's storage decision (zero-cost default: IMAGES_DB).
  IMAGES_DB?: D1Database;
  IMAGES?: R2Bucket;
  RATE_LIMITER: RateLimit;
  ENVIRONMENT: "production" | "preview" | "local";
  SITE_ORIGIN: string;
  // Comma list; the siteverify hostname must equal one entry exactly.
  TURNSTILE_HOSTS: string;
  TURNSTILE_SECRET: string;
  ADMIN_KEY: string;
  HMAC_KEY: string;
}
