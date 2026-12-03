# CLAUDE.md

@AGENTS.md

## Claude Code specifics

- **Start a task:**
  - Use its own worktree: `claude -w t<NN>-<slug>`. `.worktreeinclude` copies `.dev.vars` into it.
  - In the session, use superpowers:writing-plans for the task plan, superpowers:test-driven-development while building, and superpowers:verification-before-completion before claiming done.
- **Hooks in `.claude/settings.json` run for you:**
  - Prettier and ESLint on every edited file.
  - A Stop hook that runs `npm run typecheck`.
  - A deny rule on reading `.dev.vars` and `.env*`.
  - Do not bypass or edit them.
- **Path rules:** `.claude/rules/` holds rules that load only for matching paths (worker, motion, art, data and lib, tests). Read the matching file before editing in that area.
- **UI verification:**
  - Start the app with the `preview_start` config `sbc-worker` (full app) or `sbc-vite` (UI only).
  - Open `/dev/fixture/<id>`. Check 375, 768 and 1280, and that `document.documentElement.scrollWidth === clientWidth` at 375.
  - Read the console for errors.
  - The `/verify-ui` skill runs this sequence and compares against the wireframe PNG.
- **Review:** before opening the PR, run `/code-review` locally. In CI, `claude-review.yml` reviews against `REVIEW.md`. Mention `@claude` on a PR to ask for a fix.
- **Subagents:** `.claude/agents/evaluator.md` is a read-only evaluator that grades a running screen against the spec and wireframe with Playwright. Use it for UI tasks, and keep the writer and the evaluator separate.
- **Context:** Jira is the queue and the plan is the map. Do not paste the spec into prompts; point at sections.
- **Stop and ask the owner:**
  - before any contract change;
  - before any new paid or billable service;
  - before touching a file your Owns list (with its edit scopes) does not name, unless you amend the list first as the plan's Ownership rules describe;
  - when an open decision in `docs/factory/open-decisions.md` blocks you.
