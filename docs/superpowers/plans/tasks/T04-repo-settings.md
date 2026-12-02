# T04: Branch protection and repo settings (SUMMIT-454)

**Goal:** `main` only changes through squash-merged PRs that pass every CI, preview and review check; the free GitHub security features are on.

**Record:** [docs/factory/repo-settings.md](../../../factory/repo-settings.md).

## Steps

- [x] Confirm the exact contexts on merged PR 8: five check runs and two commit statuses (`preview`, `claude-review/blocking`), all from app 15368.
- [x] Confirm no workflow has `paths` filters, so docs-only PRs get every required check.
- [x] Merge settings: squash only, PR title and body as the squash commit, delete head branches.
- [x] Security: secret scanning, push protection, private vulnerability reporting, Dependabot alerts.
- [x] Branch protection on `main`: PRs with 0 approvals, seven required contexts pinned to app 15368, not strict, linear history, conversation resolution, no force pushes or deletions, admins not enforced.
- [x] Read every setting back with `gh api`; open PR 9 shows `CLEAN` under the new rules.
- [x] Prove on GitHub: this docs-only PR gets and passes every required context.

## Deviations from the plan

- `preview-build` and `claude-review/blocking` are required in addition to the plan's list.
- `lighthouse` is not required until T46 adds its config.
