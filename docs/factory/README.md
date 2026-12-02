# Software factory

How Slop Bowl Club is built by parallel agents. Read the docs in this order:

1. [Open decisions](open-decisions.md): what the owner still has to decide, ordered by what it blocks.
2. [Implementation plan](../superpowers/plans/2026-12-02-slop-bowl-club-implementation.md): the work queue (T01 to T52), with waves, file ownership, dependencies and "Done when" items. It is mirrored in Jira under epic SUMMIT-450.
3. [Contracts](contracts.md): the interfaces every task builds against. They were reviewed in 4 rounds: spec coverage, parallel safety, an implementer walkthrough, and end-to-end journeys.
4. [Scaffold](scaffold.md): T01, the repo skeleton plus the agent configuration (`.claude/` settings, hooks, rules, skills and the evaluator agent).
5. [CI](ci.md): GitHub Actions and the Claude Code workflows (`@claude`, automatic review), required checks, and the PR template and `REVIEW.md`.
6. [Cloudflare](cloudflare.md): the zero-cost resources, the API token scope, the 1Password items and the provisioning runbook.
7. [Visual checks](visual-checks.md): how screens are compared against the wireframes and the spec automatically.

Agent rules live in [AGENTS.md](../../AGENTS.md) and [CLAUDE.md](../../CLAUDE.md) at the repo root.
