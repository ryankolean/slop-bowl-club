# Cloudflare resources (task T03)

Goal: run on Cloudflare at **zero cost** while still meeting the spec's free-tier constraints. Account facts were checked with `wrangler` (OAuth) on 2026-12-02. The account id lives in the GitHub variable `CLOUDFLARE_ACCOUNT_ID` and in 1Password, never in this public repo.

## What the account already has

- **R2 is enabled:** a bucket already exists for another project. R2 needs a payment method, so **a card is on file**. The spec's assumption ("R2 needs a payment method... if the owner does not want that, use the D1 blob fallback") is therefore moot as a sign-up hurdle. It still matters for cost: R2 overages bill that card.
- **D1 already holds 4 databases** from other projects. The Workers Free plan allows 10 per account.
- **Verified 2026-12-02: the account is on Workers Free** (Billing > Subscriptions). Background: On **Workers Free**, going over a limit returns errors and never bills. On **Workers Paid** ($5/month), D1 and Worker overages bill. T03's first step is to confirm the plan is Free in the dashboard (Workers & Pages > Plans) and record it in `docs/factory/repo-settings.md`.

## Zero-cost rule

The project uses only products whose free tier **cannot bill** on the Workers Free plan: Workers, D1, Turnstile, Web Analytics, rate-limiting bindings and Workers Logs. Overruns degrade to errors, and the app's own caps keep it far below those limits.

**Recommendation: D1 blob storage for preview images, not R2**:
- With a card on file, R2 is the only product here that could ever produce a charge, even though the spec's global caps should keep it at $0.
- The `ImageStore` contract (C11) makes switching to R2 later a change inside `worker/store/*` only.
- This is open decision D2 in [open-decisions.md](open-decisions.md).

## Resources

| # | Resource | Name | Env | Free limit that matters | Our usage cap |
|---|---|---|---|---|---|
| 1 | Worker | `slop-bowl-club` | production | 100k requests/day, 10 ms CPU, 3 MB bundle | static assets do not run the Worker; `/s/`, `/img/`, `/api/` only |
| 2 | Worker | `slop-bowl-club-preview` | preview | same, with preview URLs on | PR aliases `pr-<n>` |
| 3 | D1 | `sbc-prod` | production | 500 MB, 5M rows read/day, 100k written/day | soft cap 60k writes/day (C1 `CAPS`) |
| 4 | D1 | `sbc-images-prod` | production | 500 MB | 450 MB / 30,000 objects, then fallbacks |
| 5 | D1 | `sbc-preview` | preview | 500 MB | `DB` and `IMAGES_DB` both bound to this one database (both migration sets applied), to save a slot |
| 6 | Turnstile widget | `sbc-prod` (invisible) | production | 20 widgets, 10 hostnames each, free | hostname `slop-bowl-club.<subdomain>.workers.dev` |
| 7 | Turnstile widget | `sbc-preview` (invisible) | preview | same | hostname = the base preview Worker URL. Per-PR alias hosts (`pr-<n>-...`) are siblings, not subdomains, so they cannot all be listed. Default: PR previews run with Cloudflare's always-pass test keys, and the real preview widget is used on the base preview URL only (decision D7) |
| 8 | Rate-limiting binding | `RATE_LIMITER` (namespace 1001 prod, 1002 preview) | both | free on Workers Free | 10 writes/min/client burst guard |
| 9 | Cron trigger | `17 4 * * *` on the prod and preview Workers | both | 5 crons/account on Free | 2 |
| 10 | Workers Logs | `observability.enabled` | both | free daily quota | default sampling |
| 11 | Web Analytics site | manual beacon snippet | production | free, cookieless | 1 site |
| 12 | API token | `sbc-ci` | CI | free | see the scope below |

This adds 3 D1 databases, so the account uses 7 of 10. The spec's WAF rate-limiting rule needs a zone (a custom domain). On `workers.dev` it does not apply and is dropped until a domain is attached (D5).

## API token for CI (`sbc-ci`)

Cloudflare cannot scope a token to a single Worker or database, only to an account. So the spec's "scoped to this Worker, its D1 databases" becomes the narrowest account-scoped permission set:

- Account > Workers Scripts > Edit
- Account > D1 > Edit
- Account > Account Settings > Read (wrangler needs it)
- User > Memberships > Read and User > User Details > Read (wrangler `whoami` checks)
- No R2, no Turnstile, no DNS and no zone permissions. Client IP filtering is not used, because GitHub runners vary. TTL is 1 year, with a renewal reminder in Jira.

## Secrets: 1Password items (vault: Dev Secrets; prefix `Slop Bowl Club`; tag `slop-bowl-club`)

| 1Password item | Field | Goes to |
|---|---|---|
| `Slop Bowl Club - Cloudflare CI token` | `credential` | GitHub secret `CLOUDFLARE_API_TOKEN` (environments `preview` and `production`) |
| `Slop Bowl Club - Cloudflare account` | `account_id`, `workers_subdomain` | GitHub variable `CLOUDFLARE_ACCOUNT_ID`; `SITE_ORIGIN_*` variables |
| `Slop Bowl Club - Turnstile prod` | `site_key`, `secret` | site key: build var `VITE_TURNSTILE_SITE_KEY` (production); secret: `wrangler secret put TURNSTILE_SECRET --env production` |
| `Slop Bowl Club - Admin key prod` / `preview` | `password` (48 random letters and digits) | `wrangler secret put ADMIN_KEY --env <env>`; the prod key also goes to the GitHub secret `SBC_ADMIN_KEY` for the site-health quota check |
| `Slop Bowl Club - HMAC key prod` / `preview` | `password` (48 random letters and digits) | `wrangler secret put HMAC_KEY --env <env>` |
| `Slop Bowl Club - Claude OAuth token` | `credential` | GitHub secret `CLAUDE_CODE_OAUTH_TOKEN` |
| `Slop Bowl Club - Cloudflare provision token` | `credential` | provisioning only (Turnstile Sites Write); expires 2026-12-09 |

Each value is set with a pipe, so nothing touches the clipboard or the screen:

```bash
op item get "Slop Bowl Club - Cloudflare CI token" --fields credential --reveal | tr -d '\n\r' | gh secret set CLOUDFLARE_API_TOKEN --env production --repo ryankolean/slop-bowl-club
```

```bash
op read "op://Dev Secrets/Slop Bowl Club - HMAC key prod/password" | npx wrangler secret put HMAC_KEY --env production
```

All `op` calls for one session run in a single script that retries the first call, because Touch ID is approved per shell. Random keys are generated by `op item create --generate-password='letters,digits,32'`, so they are never printed.

## Provisioning steps (T03 runbook, recorded in `docs/factory/runbook-secrets.md`)

| # | Step | How | Who |
|---|---|---|---|
| 1 | Confirm the account is on Workers Free | dashboard | Claude (Chrome), owner confirms |
| 2 | Create D1 `sbc-prod`, `sbc-images-prod`, `sbc-preview` | `npx wrangler d1 create <name>` | Claude |
| 3 | Write the ids into `wrangler.jsonc` `env.production` and `env.preview` | PR | Claude |
| 4 | Create the Turnstile widgets | dashboard (Turnstile > Add widget, invisible) | Claude (Chrome); the site keys and secrets go straight into 1Password via the 1Password extension's save prompt or `op item create` |
| 5 | Create the API token `sbc-ci` with the scopes above | dashboard (My Profile > API Tokens) | Claude (Chrome); token value saved to 1Password |
| 6 | Generate the admin and HMAC keys | `op item create --generate-password` | Claude |
| 7 | Set the Wrangler secrets per env | `op read ... \| wrangler secret put` | Claude |
| 8 | Create the `claude setup-token` OAuth token | interactive browser consent | **owner** runs `claude setup-token` in the Terminal panel; Claude pipes it to 1Password and GitHub |
| 9 | Set the GitHub secrets, variables and environments | `gh secret set`, `gh variable set`, `gh api` for environments | Claude |
| 10 | Install the Claude GitHub App on the repo | `/install-github-app` or github.com/apps/claude | **owner** clicks Install |
| 11 | Add the Web Analytics site, snippet token as `VITE_CF_BEACON_TOKEN` | dashboard | Claude (Chrome) |
| 12 | Set usage notifications (Workers, D1) where the Free plan offers them | dashboard > Notifications | Claude (Chrome) |
| 13 | First preview and production deploys through Actions; check `/api/health` | merge T03 | CI |

## How zero cost is kept over time

- Every new binding or product needs an owner-approved PR. `REVIEW.md` flags billable additions as blocking.
- `/api/stats` reports rows written, image count and image bytes against the caps. The site-health workflow fails if `/api/stats` shows more than 80% of any cap.
- If the plan check in step 1 ever shows Workers Paid, stop and raise it with the owner. The zero-cost guarantee depends on the Free plan.
