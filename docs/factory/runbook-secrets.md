# Secrets and provisioning runbook (T03)

What exists, where each value lives, and how it reaches GitHub and Cloudflare. Values never appear here; every one lives in 1Password (vault **Dev Secrets**, items prefixed `Slop Bowl Club -`, tag `slop-bowl-club`).

Provisioned 2026-12-02. Account plan checked the same day: **Workers Free**.

## Cloudflare resources

| Resource | Name | Id or host |
|---|---|---|
| D1 | `sbc-prod` | `354fb2ac-187a-4c79-9a0e-85a6611df6f9` |
| D1 | `sbc-images-prod` | `9b72ecdd-0bb7-4606-8464-81fc225e6887` |
| D1 | `sbc-preview` (binds both `DB` and `IMAGES_DB`) | `6e365c74-e300-48d1-876f-4823200d731a` |
| Turnstile | `sbc-prod` (invisible) | host `slop-bowl-club.ryan-kolean.workers.dev`, site key `0x4AAAAAAGdNAJA7vBoo7hNC` |
| Turnstile | `sbc-preview` (invisible) | host `slop-bowl-club-preview.ryan-kolean.workers.dev`, site key `0x4AAAAAAGdNAafcnBzepQNO` (base preview URL only; PR aliases use test keys, D7) |
| API token | `sbc-ci` (account-owned) | Workers Scripts Write, D1 Write, Account Settings Read; expires 2027-12-02 |
| API token | `sbc-provision` (account-owned) | Turnstile Sites Write; expires 2026-12-09, provisioning only |
| Workers subdomain | | `ryan-kolean.workers.dev` |
| Web Analytics site | manual JS snippet | host `slop-bowl-club.ryan-kolean.workers.dev`, site tag `f68cdd463cd242a08a857868420b052f` |
| Notification | `Default budget alert (auto-created)` | billing budget alert, enabled; the only alert that matters on Workers Free |

Database ids and site keys are not secrets. They go into `wrangler.jsonc` (T03, after T01 lands the file).

## 1Password items

| Item | Fields |
|---|---|
| `Slop Bowl Club - Cloudflare CI token` | `credential` |
| `Slop Bowl Club - Cloudflare provision token` | `credential` |
| `Slop Bowl Club - Turnstile prod` / `preview` | `site_key`, `secret` |
| `Slop Bowl Club - Admin key prod` / `preview` | `password` |
| `Slop Bowl Club - HMAC key prod` / `preview` | `password` |
| `Slop Bowl Club - Claude OAuth token` | `credential` |

## GitHub (set 2026-12-02)

| Where | Name | Source |
|---|---|---|
| env `production` secret | `CLOUDFLARE_API_TOKEN` | CI token |
| env `preview` secret | `CLOUDFLARE_API_TOKEN` | CI token |
| env `production` secret, repo secret | `SBC_ADMIN_KEY` | Admin key prod |
| repo variable | `CLOUDFLARE_ACCOUNT_ID`, `SITE_ORIGIN_PRODUCTION`, `SITE_ORIGIN_PREVIEW` | account facts |
| env `production` variable | `VITE_TURNSTILE_SITE_KEY` | Turnstile prod site key |
| env `preview` variable | `VITE_TURNSTILE_SITE_KEY` | Cloudflare test key `1x00000000000000000000BB` (invisible, always passes) |
| repo secret | `CLAUDE_CODE_OAUTH_TOKEN` | Claude OAuth token |
| env `production` variable | `VITE_CF_BEACON_TOKEN` | Web Analytics snippet token (public: it ships in the page; copied from the dashboard snippet, not stored in 1Password) |

Every value was set with a pipe, for example:

```bash
op read "op://Dev Secrets/Slop Bowl Club - Cloudflare CI token/credential" | tr -d '\n\r' | gh secret set CLOUDFLARE_API_TOKEN --repo ryankolean/slop-bowl-club --env production
```

## Worker secrets (set 2026-12-02)

| Worker | Secrets | How |
|---|---|---|
| `slop-bowl-club` (production) | `TURNSTILE_SECRET`, `ADMIN_KEY`, `HMAC_KEY` | `op read ... \| npx wrangler secret put NAME --env production` |
| `slop-bowl-club-preview` | same names; `TURNSTILE_SECRET` is the test secret `1x0000000000000000000000000000000AA` | `npx wrangler versions secret put NAME --env preview` (the preview Worker's latest version is a PR upload, not the deployed one, so `secret put` refuses; new uploads inherit the latest version's secrets) |

Example:

```bash
op read "op://Dev Secrets/Slop Bowl Club - HMAC key prod/password" | npx wrangler secret put HMAC_KEY --env production
```

## Notifications

Workers Free has no Workers or D1 usage notifications: Cloudflare offers usage-based alerts only on paid plans, and on Free an overrun returns errors (Worker 1027 or D1 limit errors) instead of billing. What exists and is on:

- **Billing budget alert** (`Default budget alert (auto-created)`): the only Cloudflare alert that touches cost. It covers the R2 card on file.
- **`site-health.yml`** (T43): every 30 minutes it checks `/`, a known `/s/` link and `/api/health`, and opens or updates one `site-down` issue (GitHub emails the owner) when production is down, runs Turnstile test keys, or reports `quota` `near` (over 80% of a cap) or `full`. It closes the issue on recovery. First run 2026-12-02: green.
- **`/api/stats`** (admin): quota usage on demand.

GitHub pauses scheduled workflows after 60 days without repo activity. If the repo goes quiet, re-enable Site health in the Actions tab; the budget alert keeps running regardless. Nothing else is added: no paid plan, no third-party monitor (decided 2026-12-02).

## Still to do

- [ ] Let `sbc-provision` expire on 2026-12-09 (nothing uses it after provisioning).
- [ ] T34 injects the beacon when `VITE_CF_BEACON_TOKEN` is set; until then the site records nothing.
