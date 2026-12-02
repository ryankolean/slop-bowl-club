# CI and Claude workflows (tasks T02, T03, T43)

GitHub Actions on a public repo, so minutes are free. Claude runs in CI through `anthropics/claude-code-action@v1`. It authenticates with the owner's subscription via `claude_code_oauth_token`, never an API key, so it adds no cost; it does use the owner's Max plan limits, which the turn caps below bound.

Sources: [Claude Code GitHub Actions](https://code.claude.com/docs/en/github-actions), [Claude Code best practices](https://code.claude.com/docs/en/best-practices), [Claude Code Review](https://code.claude.com/docs/en/code-review), and Anthropic's harness posts ([long-running agents](https://www.anthropic.com/engineering/effective-harnesses-for-long-running-agents), [harness design](https://www.anthropic.com/engineering/harness-design-long-running-apps)).

## Principles taken from that guidance

- **Verification is the gate.** Agents get pass/fail checks (tests, typecheck, screenshots) and must attach evidence. CI repeats every check, so "done" never rests on the agent's word.
- **Writer and reviewer are separate.** The agent that wrote a PR never reviews it. `claude-review.yml` runs a fresh Claude with only `REVIEW.md`, `CLAUDE.md` and the diff. The UI evaluator subagent grades screens it did not build.
- **Rules that must always hold live in code.** Branch protection, `contract-guard`, `permissions.deny` and hooks enforce them. `CLAUDE.md` stays short because it loads on every run.
- **Least privilege per workflow.** Workflow-level `permissions: contents: read`, widened per job. Secrets are never exposed to fork PRs.
- **Bounded cost.** `--max-turns` in `claude_args`, `timeout-minutes` on every job, and `concurrency` groups that cancel superseded runs.
- **CI runs on Claude's commits.** Commits pushed with the default `GITHUB_TOKEN` do not trigger other workflows. Install the Claude GitHub App (`/install-github-app`, free) and do not pass `github_token: ${{ secrets.GITHUB_TOKEN }}` to the action, so its commits run CI.
- **Third-party actions are pinned** to a full commit SHA with a version comment. Dependabot bumps them weekly.

## Secrets and variables (set in T03, from 1Password by `op` pipe)

| Name | Kind | Used by |
|---|---|---|
| `CLAUDE_CODE_OAUTH_TOKEN` | secret | `claude.yml`, `claude-review.yml`. The owner creates it with `claude setup-token` (a one-year token tied to the owner's subscription) |
| `CLOUDFLARE_API_TOKEN` | secret, environments `preview` and `production` | `preview.yml`, `deploy.yml` |
| `CLOUDFLARE_ACCOUNT_ID` | variable | the same |
| `SITE_ORIGIN_PRODUCTION`, `SITE_ORIGIN_PREVIEW` | variables | build-time `VITE_SITE_ORIGIN` |

The Turnstile secret, the admin key and the HMAC key are Wrangler secrets (`op read ... | npx wrangler secret put NAME --env <env>`), not GitHub secrets. CI uses Turnstile test keys from `.dev.vars.example`.

## Workflows

### `ci.yml` (T02): required on every PR

```yaml
name: CI
on:
  pull_request:
  push: { branches: [main] }
permissions: { contents: read }
concurrency: { group: ci-${{ github.ref }}, cancel-in-progress: ${{ github.event_name == 'pull_request' }} }
jobs:
  verify:        # typecheck, lint, unit, contract, worker tests, build, size budget
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps:
      - uses: actions/checkout@<sha>        # v5
      - uses: actions/setup-node@<sha>      # v5, node-version-file: .nvmrc, cache: npm
      - run: npm ci
      - run: npm run verify
      - run: "! grep -rq 'FixtureRoute' dist/"                                                     # fixture route not shipped
  e2e:
    runs-on: ubuntu-latest
    container: mcr.microsoft.com/playwright:v1.65.2-noble
    timeout-minutes: 20
    steps: [checkout, setup-node, npm ci, "npm run test:e2e", upload playwright-report on failure]
  visual:        # see visual-checks.md
    runs-on: ubuntu-latest
    container: mcr.microsoft.com/playwright:v1.65.2-noble
    timeout-minutes: 20
    steps: [checkout, setup-node, npm ci, "npm run test:visual", upload diffs on failure]
  lighthouse:    # required from T46 on
    runs-on: ubuntu-latest
    timeout-minutes: 15
    steps: [checkout, setup-node, npm ci, "npx lhci autorun"]   # mobile preset, perf >= 0.9, a11y >= 0.9 against wrangler dev
```

### `contract-guard.yml` (T02): required

- **Trigger:** `pull_request` with types `opened`, `synchronize`, `labeled` and `unlabeled`.
- **Fails when** the diff touches `src/contracts/**`, `tests/contract/**` or `migrations*/**` and the PR lacks the `contract-change` label.
- **Also fails when** a PR deletes an `it(` or `contractIt(` in `tests/contract/**`, or adds `.skip`, `.only`, `.todo`, `.fixme`, `.fails`, `skipIf` or `runIf` anywhere in `tests/` (except `tests/contract/helpers.ts`).
- **Implementers never edit contract tests:** stubs export `__STUB__ = true`, and `contractIt` expects failure while the flag exists. Implementing means deleting the flag in your own module.
- **Baselines need the label:** a PR that adds or changes screenshots must carry the `visual-change` label.
- **CODEOWNERS** makes the owner a required reviewer on the same paths.

### `claude.yml` (T02): `@claude` on issues and PRs

```yaml
name: Claude
on:
  issue_comment: { types: [created] }
  pull_request_review_comment: { types: [created] }
  pull_request_review: { types: [submitted] }
  issues: { types: [opened, assigned] }
jobs:
  claude:
    if: >-
      contains(github.event.comment.body || github.event.review.body || github.event.issue.body, '@claude') &&
      contains(fromJSON('["OWNER","MEMBER","COLLABORATOR"]'),
               github.event.comment.author_association || github.event.review.author_association || github.event.issue.author_association)
    runs-on: ubuntu-latest
    timeout-minutes: 30
    concurrency: { group: claude-${{ github.event.issue.number || github.event.pull_request.number }}, cancel-in-progress: false }
    permissions: { contents: write, pull-requests: write, issues: write, id-token: write, actions: read }
    steps:
      - uses: actions/checkout@<sha>
        with: { fetch-depth: 0 }
      - uses: actions/setup-node@<sha>
      - run: npm ci
      - uses: anthropics/claude-code-action@v1
        with:
          claude_code_oauth_token: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}
          claude_args: >-
            --max-turns 40
            --allowedTools "Read,Edit,Write,Glob,Grep,Bash(npm run:*),Bash(npx vitest:*),Bash(npx playwright test:*),Bash(git status:*),Bash(git diff:*),Bash(git log:*),Bash(git add:*),Bash(git commit:*),Bash(git push:*)"
```

`actions: read` lets Claude read failed CI logs when asked to fix them ("@claude CI is red, fix it").

### `claude-review.yml` (T02): automatic review on every non-draft PR

```yaml
name: Claude review
on:
  pull_request: { types: [opened, synchronize, ready_for_review, reopened] }
jobs:
  review:
    if: >-
      github.event.pull_request.draft == false &&
      github.event.pull_request.head.repo.full_name == github.repository &&
      !contains(github.event.pull_request.labels.*.name, 'no-review')
    runs-on: ubuntu-latest
    timeout-minutes: 20
    concurrency: { group: review-${{ github.event.pull_request.number }}, cancel-in-progress: true }
    permissions: { contents: read, pull-requests: write, issues: read, id-token: write }
    steps:
      - uses: actions/checkout@<sha>
        with: { fetch-depth: 0 }
      - uses: anthropics/claude-code-action@v1
        with:
          claude_code_oauth_token: ${{ secrets.CLAUDE_CODE_OAUTH_TOKEN }}
          plugin_marketplaces: https://github.com/anthropics/claude-plugins-official.git
          plugins: code-review@claude-plugins-official
          prompt: >-
            /code-review:code-review --comment
            Review this PR against REVIEW.md and the Jira task's "Done when" list in the PR body.
          claude_args: '--max-turns 25 --allowedTools "mcp__github_inline_comment__create_inline_comment,Read,Glob,Grep,Bash(git diff:*),Bash(git log:*)"'
```

The hosted "Claude Code Review" app is the alternative, but it needs a Team or Enterprise plan, so this repo uses the action and plugin route above. The review job ends by setting a commit status `claude-review/blocking`. It is red while any finding marked `blocking` has no owner reply. Only the owner resolves blocking threads, and that status is a required check. When a PR adds or changes visual baselines, the Layer 2 design review in the same job is required too.

### `preview.yml` (T03): per-PR preview on Cloudflare

- **Runs on:** `pull_request` from same-repo branches only (`head.repo.full_name == github.repository`); `environment: preview`; concurrency per PR.
- **Steps:**
  1. `npm ci`, then `npm run build` (which regenerates the art files) with `VITE_SITE_ORIGIN` set to the preview origin.
  2. `npx wrangler d1 migrations apply DB --env preview --remote`, and the same for `IMAGES_DB`. This is safe because migrations are additive.
  3. `npx wrangler versions upload --env preview --preview-alias pr-${{ github.event.number }}`. This uploads a version of the separate `slop-bowl-club-preview` Worker without promoting it and gives an alias URL `pr-<n>-slop-bowl-club-preview.<subdomain>.workers.dev`.
  4. Smoke test with `curl -f <alias>/api/health`.
  5. Comment the URL on the PR (`pull-requests: write`).
- **Required check:** `preview`.
- **Known limit:** all PR previews share the preview D1 database.

### `deploy.yml` (T03): production

- **Trigger:** `workflow_run` of `CI` with `conclusion == success` on `main`. Production deploys only commits that passed CI.
- **Settings:** `environment: production`, `concurrency: deploy-production` with no cancel.
- **Steps:**
  1. `npm ci` and `VITE_SITE_ORIGIN=$SITE_ORIGIN_PRODUCTION npm run build`.
  2. Apply D1 migrations to production (the spec requires this before the Worker deploy).
  3. `npx wrangler deploy --env production`.
  4. `npm run seed --if-present` (T37 onward): it uploads archetype, fallback and preview images through the admin seed route, using the `SBC_ADMIN_KEY` secret.
  5. `curl -f https://<prod>/api/health` and require `"turnstile":"production"`.
- **Rollback:** `wrangler rollback` by the owner. Migrations stay backward-compatible, so a Worker rollback is safe.

### `site-health.yml` (T43)

Runs on a schedule (every 30 minutes, free on public repos) and on `workflow_dispatch`. It fetches `/`, `/api/health` (failing on `ok: false` or `quota: "full"`) and a known `/s/` code. On failure it opens or updates one `site-down` issue, and it closes the issue on recovery. GitHub pauses scheduled workflows after 60 days without repo activity, so Cloudflare usage notifications are the second signal (see [cloudflare.md](cloudflare.md)).

### `dependabot.yml` (T02)

npm and github-actions ecosystems, checked weekly. Minor and patch updates are grouped. Major updates of `vite`, `react`, `typescript` and `wrangler` come as separate PRs.

## Required checks on `main` (T04)

`verify`, `e2e`, `visual`, `contract-guard`, `preview`, and `lighthouse` once T46 lands. The branch must be up to date before merging, history is linear, merges are squash only, and branches are deleted on merge.

## PR template (T02, `.github/pull_request_template.md`)

```markdown
Jira: SUMMIT-___   Task: T__
## Contract (from the Jira task's "Done when")
- [ ] <item>. Evidence: <test name | command + output tail | screenshot path>
## Files
Owned files touched: …   Dependencies added (why): …
## UI (if any)
375 / 768 / 1280 screenshots, axe result, no-horizontal-scroll check
## Notes for review
```

## REVIEW.md

The checklist for `claude-review.yml` and local `/code-review`. Flag, in this order:

1. **Contract breaks:** changes to `src/contracts/**` or `tests/contract/**` without the label; signatures that differ from [contracts.md](contracts.md).
2. **Ownership:** edits to files outside the task's Owns list in the plan.
3. **Done-when items** with no evidence, or evidence that does not prove the item.
4. **Correctness against the spec section named in the task:** selection rules, grams rounding, codec canonical form, filter semantics, reduced motion.
5. **Security:**
   - unescaped meta in HTMLRewriter;
   - missing Turnstile hostname, action or cdata checks;
   - admin endpoints that do not fail closed;
   - secrets in code or logs;
   - CSP widened;
   - anything billable added.
6. **Performance:**
   - animating anything but transform and opacity;
   - images decoded during an entrance;
   - DOM use in shared modules;
   - D1 calls not batched in the Worker;
   - a bundle-size jump over 10 KB gzipped.
7. **Accessibility:** roles, labels, focus moves per the spec, 44 px targets, color as the only signal.

Do not flag formatting (Prettier and ESLint own it), naming taste or speculative refactors. Mark each finding `blocking` or `nit`.
