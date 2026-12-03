# T43: Site-health workflow and usage alerts (SUMMIT-499)

Branch `t43-site-health`. Depends on T31 (`/api/health` per C11).

**Done when:** `site-health.yml` opens an issue on failure; it fails if Turnstile is in test mode in production; Cloudflare usage notifications are configured (documented).

## Owns

- `.github/workflows/site-health.yml`
- this plan

## Steps

- [x] **Step 1:** orient (AGENTS.md, CLAUDE.md, the plan row, the spec's Operations monitoring line, `docs/factory/ci.md` site-health section, `docs/factory/runbook-secrets.md` Notifications, existing workflows). Baseline `npm run verify` green.
- [x] **Step 2:** write the workflow: `schedule` (twice an hour) and `workflow_dispatch`; workflow `contents: read`, job adds `issues: write`; no checkout and no third-party actions (only `curl`, `jq` and `gh` on the runner), so nothing to pin and no credentials persisted.
- [x] **Step 3:** dry run the check step locally: extract its `run` script from the YAML and run it against production, the preview origin, a missing host, an unset origin, and a local fake server returning `turnstile: "test"`, `quota: "near"`, `quota: "full"` and `storage: "error"`.
- [x] **Step 4:** `actionlint` is not installed locally (not downloaded, per the brief); YAML parsed with Ruby's `YAML.load_file`. CI on the PR runs the repo checks.
- [x] **Step 5:** commit, PR with evidence, watch CI.

## Decisions

- **Checks:** `GET /` and `GET /s/<code>` must be 200 (the code is the first canonical vector in `tests/contract/codec-vectors.json`, per the spec's "known valid code"). `GET /api/health` must be 200 with `ok: true`, `storage: "ok"`, `turnstile: "production"`, `env: "production"` and `quota: "ok"`. `quota: "near"` and `"full"` both fail the run, so the owner hears about "near" before the cap bites.
- **Retries:** up to 3 full passes, 20 s apart, to ride out cold starts and a deploy in flight. Only the last pass is reported.
- **Origin:** `vars.SITE_ORIGIN_PRODUCTION`; an unset variable is itself a failure, never a silent pass.
- **Issue:** one open issue labelled `site-down` (the label is already defined in `.github/labels.yml` and exists on the repo). A failing run creates it if none is open, otherwise edits its body with the latest result (no new issue, no comment per run, so a long outage does not spam). A passing run closes it with a "Recovered" comment. Only the job's `GITHUB_TOKEN` is used.
- **Fail the job** after the issue step, so the run is red and the issue exists.
- **Schedule** `7,37 * * * *`: off the top of the hour, where GitHub's scheduler queues are longest.
- **workflow_dispatch from a PR branch:** GitHub only offers `workflow_dispatch` for workflows that exist on the default branch, so the first real run is after merge (`gh workflow run site-health.yml`). The PR carries the local dry run instead.

## Cloudflare usage notifications (text for `runbook-secrets.md`, owned by T03)

T43 does not own `docs/factory/runbook-secrets.md`. Proposed replacement for its Notifications section:

> Workers Free has no Workers or D1 usage notifications: Cloudflare offers usage-based alerts only on paid plans, and on Free an overrun returns errors (Worker 1027 or D1 limit errors) instead of billing. What exists and is on:
>
> - **Billing budget alert** (`Default budget alert (auto-created)`): the only Cloudflare alert that touches cost. It covers the R2 card on file.
> - **`site-health.yml`** (T43): every 30 minutes it checks `/`, a known `/s/` link and `/api/health`, and opens or updates one `site-down` issue (GitHub emails the owner) when production is down, runs Turnstile test keys, or reports `quota` `near` (over 80% of a cap) or `full`. It closes the issue on recovery.
> - **`/api/stats`** (admin): quota usage on demand.
>
> GitHub pauses scheduled workflows after 60 days without repo activity. If the repo goes quiet, re-enable Site health in the Actions tab; the budget alert keeps running regardless. Nothing else is added: no paid plan, no third-party monitor (decided 2026-12-02).
