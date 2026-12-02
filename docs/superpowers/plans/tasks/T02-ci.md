# T02: CI and Claude workflows (SUMMIT-452)

**Goal:** every PR runs `verify`, `e2e`, `visual`, `lighthouse` and `contract-guard`; `@claude` answers on issues and PRs; every non-draft PR gets a Claude review and a `claude-review/blocking` status.

**Design:** [docs/factory/ci.md](../../../factory/ci.md).

## Steps

- [x] Baseline: `npm run verify` green on the untouched branch.
- [x] `ci.yml`: `verify`, `e2e` and `visual` in the pinned `mcr.microsoft.com/playwright:v1.65.2-noble` container, `lighthouse` as a no-op until T46 adds its config.
- [x] `contract-guard.yml`: contract paths need `contract-change`; no deleted contract `it(`; no new skip, only, todo, fixme, fails, skipIf or runIf in `tests/`; baselines need `visual-change`.
- [x] `claude.yml`: `@claude` from OWNER, MEMBER or COLLABORATOR only, Claude GitHub App token so its commits run CI.
- [x] `claude-review.yml`: code-review plugin with `--comment`, then a `claude-review/blocking` commit status job.
- [x] `dependabot.yml`, `pull_request_template.md`, `CODEOWNERS`, `labels.yml`; labels created on the repo.
- [x] Static checks: Prettier, zizmor.
- [x] Prove on GitHub: CI green on this PR and `contract-guard` fails a throwaway draft PR. Review posting is blocked on an invalid `CLAUDE_CODE_OAUTH_TOKEN` (401).

## Deviations from ci.md

- The review job passes `github_token: ${{ secrets.GITHUB_TOKEN }}`. The reviewer never pushes, so the App token is not needed, and the App token exchange refuses runs whose workflow file differs from `main`, which would block reviewing this PR and any later change to the workflow.
- The Layer 2 `visual-review` job (visual-checks.md) is not added yet: no visual fixtures or baselines exist to review.
