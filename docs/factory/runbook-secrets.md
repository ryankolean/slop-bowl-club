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

Database ids and site keys are not secrets. They go into `wrangler.jsonc` (T03, after T01 lands the file).

## 1Password items

| Item | Fields |
|---|---|
| `Slop Bowl Club - Cloudflare CI token` | `credential` |
| `Slop Bowl Club - Cloudflare provision token` | `credential` |
| `Slop Bowl Club - Turnstile prod` / `preview` | `site_key`, `secret` |
| `Slop Bowl Club - Admin key prod` / `preview` | `password` |
| `Slop Bowl Club - HMAC key prod` / `preview` | `password` |
| `Slop Bowl Club - Claude OAuth token` | `credential` (owner runs `claude setup-token`; pending) |

## GitHub (set 2026-12-02)

| Where | Name | Source |
|---|---|---|
| env `production` secret | `CLOUDFLARE_API_TOKEN` | CI token |
| env `preview` secret | `CLOUDFLARE_API_TOKEN` | CI token |
| env `production` secret, repo secret | `SBC_ADMIN_KEY` | Admin key prod |
| repo variable | `CLOUDFLARE_ACCOUNT_ID`, `SITE_ORIGIN_PRODUCTION`, `SITE_ORIGIN_PREVIEW` | account facts |
| env `production` variable | `VITE_TURNSTILE_SITE_KEY` | Turnstile prod site key |
| env `preview` variable | `VITE_TURNSTILE_SITE_KEY` | Cloudflare test key `1x00000000000000000000BB` (invisible, always passes) |
| repo secret | `CLAUDE_CODE_OAUTH_TOKEN` | pending owner |

Every value was set with a pipe, for example:

```bash
op read "op://Dev Secrets/Slop Bowl Club - Cloudflare CI token/credential" | tr -d '\n\r' | gh secret set CLOUDFLARE_API_TOKEN --repo ryankolean/slop-bowl-club --env production
```

## Still to do

- [ ] Worker secrets (`TURNSTILE_SECRET`, `ADMIN_KEY`, `HMAC_KEY`) per env. They need the Workers to exist, so they are set right after the first deploy from Actions:
  ```bash
  op read "op://Dev Secrets/Slop Bowl Club - HMAC key prod/password" | npx wrangler secret put HMAC_KEY --env production
  ```
  Preview uses the Turnstile test secret `1x0000000000000000000000000000000AA`.
- [ ] `wrangler.jsonc` resource ids and environments (after T01).
- [ ] `deploy.yml` and `preview.yml` (after T02).
- [ ] `CLAUDE_CODE_OAUTH_TOKEN` (owner runs `claude setup-token`) and the Claude GitHub App install (owner).
- [ ] Web Analytics site and `VITE_CF_BEACON_TOKEN`; usage notifications.
- [ ] Let `sbc-provision` expire on 2026-12-09 (nothing uses it after provisioning).
