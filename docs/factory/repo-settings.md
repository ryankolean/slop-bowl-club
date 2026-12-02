# Repo settings (T04)

GitHub settings for `ryankolean/slop-bowl-club`, applied with `gh api` on 2026-12-02. Every call and its read-back is below. The repo is public, so every feature here is free.

To re-apply after a change, run the same calls. To change a required check, edit the JSON in section 1 and `PUT` it again.

## 1. Branch protection on `main`

Classic branch protection (not a ruleset), because it supports a pinned app per required context and admin bypass with one flag.

### Choosing the contexts

Required names must be exactly what GitHub reports, or a PR waits forever. Confirmed on merged PR 8 (head `2ad2e80`):

```console
$ gh pr checks 8
blocking-status         pass  10s   ...
claude-review/blocking  pass  0     ...  No open blocking findings
contract-guard          pass  11s   ...
e2e                     pass  58s   ...
lighthouse              pass  13s   ...
preview                 pass  0     ...  Preview success
preview-build           pass  26s   ...
review                  pass  1m13s ...
verify                  pass  23s   ...
visual                  pass  58s   ...

$ gh api repos/ryankolean/slop-bowl-club/commits/2ad2e80cb72d6c24bf9516c51976a47130bdada2/status \
    --jq '{state, statuses: [.statuses[] | {context, state}]}'
{"state":"success","statuses":[{"context":"preview","state":"success"},{"context":"claude-review/blocking","state":"success"}]}

$ gh api repos/ryankolean/slop-bowl-club/commits/2ad2e80cb72d6c24bf9516c51976a47130bdada2/check-runs \
    --jq '.check_runs[] | [.name, .conclusion, .app.slug, .app.id] | @tsv'
blocking-status  success  github-actions  15368
lighthouse       success  github-actions  15368
visual           success  github-actions  15368
e2e              success  github-actions  15368
review           success  github-actions  15368
preview-build    success  github-actions  15368
contract-guard   success  github-actions  15368
verify           success  github-actions  15368
```

| Context | Kind | Source |
|---|---|---|
| `verify`, `e2e`, `visual` | check run | `ci.yml` jobs |
| `contract-guard` | check run | `contract-guard.yml` |
| `preview-build` | check run | `preview.yml` ("Preview build") |
| `preview` | commit status | `preview-deploy.yml` via `workflow_run`, posted by `github-actions[bot]` |
| `claude-review/blocking` | commit status | `claude-review.yml` job `blocking-status`, posted by `github-actions[bot]` |

Not required:

- `lighthouse` until T46 adds its config. The job passes without one today.
- `review` and `blocking-status`: the review job is skipped on drafts and `no-review` PRs, and `claude-review/blocking` already fails closed when the review fails.

Every context is pinned to app 15368 (GitHub Actions), so no other app or token can satisfy it. Commit statuses posted with `GITHUB_TOKEN` count as that app. Open PR 9 reported `mergeStateStatus: CLEAN` right after this was applied, which proves the two statuses match.

No `paths` or `paths-ignore` filters exist in `ci.yml`, `contract-guard.yml`, `preview.yml`, `preview-deploy.yml` or `claude-review.yml`, so docs-only PRs still get every required check. This PR is docs-only and is the proof.

Branches up to date is off (`strict: false`) so parallel PRs stay mergeable without a rebase loop. Admins are not enforced, so the owner can recover from a stuck check.

Known gaps:

- A PR from a fork gets no `preview` or `claude-review/blocking` status (both workflows skip forks), so it cannot merge without an admin. This is intended.
- A Dependabot PR does not get the repo's Actions secrets, so `claude-review/blocking` fails closed on it. The owner merges those as admin.

### Apply

```console
$ cat protection.json
{
  "required_status_checks": {
    "strict": false,
    "checks": [
      { "context": "verify", "app_id": 15368 },
      { "context": "e2e", "app_id": 15368 },
      { "context": "visual", "app_id": 15368 },
      { "context": "contract-guard", "app_id": 15368 },
      { "context": "preview-build", "app_id": 15368 },
      { "context": "preview", "app_id": 15368 },
      { "context": "claude-review/blocking", "app_id": 15368 }
    ]
  },
  "enforce_admins": false,
  "required_pull_request_reviews": {
    "required_approving_review_count": 0,
    "dismiss_stale_reviews": false,
    "require_code_owner_reviews": false,
    "require_last_push_approval": false
  },
  "restrictions": null,
  "required_linear_history": true,
  "allow_force_pushes": false,
  "allow_deletions": false,
  "required_conversation_resolution": true,
  "block_creations": false,
  "lock_branch": false,
  "allow_fork_syncing": false
}

$ gh api -X PUT repos/ryankolean/slop-bowl-club/branches/main/protection --input protection.json
```

PRs are required with 0 approvals: the owner works solo and merges his own PRs.

### Read back

```console
$ gh api repos/ryankolean/slop-bowl-club/branches/main/protection --jq '{
    checks: .required_status_checks.checks, strict: .required_status_checks.strict,
    enforce_admins: .enforce_admins.enabled,
    reviews: (.required_pull_request_reviews | {required_approving_review_count, require_code_owner_reviews, dismiss_stale_reviews}),
    linear: .required_linear_history.enabled, conv: .required_conversation_resolution.enabled,
    force: .allow_force_pushes.enabled, del: .allow_deletions.enabled}'
{"checks":[{"app_id":15368,"context":"verify"},{"app_id":15368,"context":"e2e"},{"app_id":15368,"context":"visual"},{"app_id":15368,"context":"contract-guard"},{"app_id":15368,"context":"preview-build"},{"app_id":15368,"context":"preview"},{"app_id":15368,"context":"claude-review/blocking"}],"conv":true,"del":false,"enforce_admins":false,"force":false,"linear":true,"reviews":{"dismiss_stale_reviews":false,"require_code_owner_reviews":false,"required_approving_review_count":0},"strict":false}
```

## 2. Merge settings

Squash only, the squash commit uses the PR title and body, and head branches are deleted on merge.

```console
$ gh api -X PATCH repos/ryankolean/slop-bowl-club \
    -F allow_squash_merge=true -F allow_merge_commit=false -F allow_rebase_merge=false \
    -F delete_branch_on_merge=true \
    -f squash_merge_commit_title=PR_TITLE -f squash_merge_commit_message=PR_BODY
```

## 3. Security features

```console
$ echo '{"security_and_analysis":{"secret_scanning":{"status":"enabled"},"secret_scanning_push_protection":{"status":"enabled"}}}' \
    | gh api -X PATCH repos/ryankolean/slop-bowl-club --input -
$ gh api -X PUT repos/ryankolean/slop-bowl-club/private-vulnerability-reporting -i
HTTP/2.0 204 No Content
$ gh api -X PUT repos/ryankolean/slop-bowl-club/vulnerability-alerts -i
HTTP/2.0 204 No Content
```

Secret scanning and push protection were already on; the call keeps them on. Dependabot security update PRs stay off: they are out of scope for T04 and would open PRs that cannot pass `claude-review/blocking` without secrets.

## 4. Read back (merge and security)

```console
$ gh api repos/ryankolean/slop-bowl-club --jq '{allow_squash_merge, allow_merge_commit, allow_rebase_merge,
    delete_branch_on_merge, squash_merge_commit_title, squash_merge_commit_message,
    security_and_analysis: {secret_scanning: .security_and_analysis.secret_scanning.status,
    push_protection: .security_and_analysis.secret_scanning_push_protection.status}}'
{"allow_merge_commit":false,"allow_rebase_merge":false,"allow_squash_merge":true,"delete_branch_on_merge":true,"security_and_analysis":{"push_protection":"enabled","secret_scanning":"enabled"},"squash_merge_commit_message":"PR_BODY","squash_merge_commit_title":"PR_TITLE"}

$ gh api repos/ryankolean/slop-bowl-club/private-vulnerability-reporting
{"enabled":true}

$ gh api repos/ryankolean/slop-bowl-club/vulnerability-alerts -i
HTTP/2.0 204 No Content
```

`vulnerability-alerts` answers 204 when Dependabot alerts are on and 404 when they are off.
