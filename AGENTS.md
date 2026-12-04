# AGENTS.md

Instructions for any coding agent (Claude Code, Codex, others) working in this repo. Humans: same rules.

## What this is

Slop Bowl Club: a playful "build your slop bowl" web app. React SPA plus a Cloudflare Worker API, built by parallel agents, one task per pull request.

- Spec, the source of truth: `docs/superpowers/specs/2026-11-30-slop-bowl-club-design.md`
- Work queue: `docs/superpowers/plans/2026-12-02-slop-bowl-club-implementation.md` (tasks T01 to T52, mirrored in Jira, project SUMMIT, label `slop-bowl-club`)
- Interfaces every task builds against: `docs/factory/contracts.md`
- Factory docs: `docs/factory/` (scaffold, CI, Cloudflare, visual checks, open decisions)
- Wireframes: `docs/wireframes/png/` (the spec wins when they disagree)

## Commands

All of these exist once T01 merges. Node 26 LTS (`.nvmrc`), npm.

| Command | What it does |
|---|---|
| `npm ci` | install exact versions |
| `npm run dev` | Vite dev server (UI only) |
| `npm run dev:worker` | `wrangler dev` with local D1 and Turnstile test keys (full app) |
| `npm run verify` | typecheck, lint, unit, contract and worker tests, build, size budget. Run before every push |
| `npm run test:e2e` | Playwright flows |
| `npm run test:visual` | screenshot and layout checks (CI runs them in the pinned Playwright image) |
| `npm run test:visual:update` | regenerate baselines in CI (`visual-baselines.yml`) and download them; push the branch first. No Docker needed |
| `npm run art:manifest` | regenerate `src/art/manifest.ts` and the credits from the kit sidecars |
| `npm run art:generate -- <id>` | generate an item's art (generator per D-ImageGen, cutout, normalize; Wave 6); runs in the manual `art-generate.yml` workflow, never in PR CI |
| `npm run db:migrate:local` | apply D1 migrations locally |

## How to work a task

1. **Orient.** Run `pwd`, `git status --short` and `git log --oneline -10`. Read your task in the plan and in Jira, then the contracts you consume.
2. **Baseline.** Run `npm run verify` on the untouched branch. If it fails, stop and report: never build on a red baseline.
3. **Plan.** Write the task's step plan to `docs/superpowers/plans/tasks/<Txx>-<slug>.md` (failing test first, then code, then verify).
4. **Build** test-first. Make the smallest change that turns the tests green.
5. **Prove it.** Fill the PR template's Contract section: every "Done when" item gets evidence (a test name, a command plus the tail of its output, or a screenshot path). UI work also includes screenshots at 375, 768 and 1280.
6. **Leave it mergeable:** CI green, no TODOs without a Jira key, and the task plan checkboxes ticked.

One task per branch and per worktree. The branch is named `t<NN>-<slug>`. The PR title is `<type>(T<NN>): <summary>`, and the body names the Jira key.

## Ownership and parallel safety

- The plan's **Owns** list is the complete set of files your task may write, including any **edit scope** entries (files a merged task handed on, limited to the change the note names). You may also add new test files, fixtures and dependencies (`package.json` and the lockfile; list each new dependency in the PR body). Full rules: the plan's "Ownership rules" section.
- If you need a change in a file your Owns list does not name, do not make it silently. If its owner has merged, open a small docs PR (`docs: amend T<NN> owns`) adding it with an edit scope, or put that plan edit in your PR's first commit and say so. If its owner has not merged, comment on your Jira task and stop.
- Never edit `src/contracts/**` or `tests/contract/**` unless your PR carries the `contract-change` label and the owner asked for it. Never weaken, skip or delete a contract test to get green.
- Generated files (`src/art/manifest.ts`, the credits photo section) are regenerated, never hand-edited.

## Architecture rules (enforced by ESLint and CI)

- `src/contracts`, `src/data` and `src/lib` are pure TypeScript. They run in the browser, the Worker and Node, so no React, no DOM, no `gsap` and no `worker/` imports.
- `worker/` imports only contracts, data, lib and `src/art/version.ts`. It has a 10 ms CPU budget per request and no DOM.
- State lives in one `useReducer` store (`src/state`). Do not add a state library.
- Motion uses GSAP through `useGSAP` with a scope, so it cleans up. Animate only `transform` and `opacity` (plus DrawSVG). Layout snaps; FLIP covers the change.
- Every user-visible behavior respects `prefers-reduced-motion`, keyboard use and screen readers as the spec describes.
- Platform features (share, download, haptics, storage, history, audio) go through `src/platform` adapters only.

## Code conventions

- TypeScript `strict`, no `any` (use `unknown` and narrow). Named exports. Small focused files.
- React function components. Styles live in co-located `*.module.css` and use the tokens in `src/styles/tokens.css`; no raw hex or px values outside the tokens files.
- Test ids follow `data-testid="<component>-<part>[-<id>]"`, where `<component>` is the component's own name in kebab case (`protein-meter-value`). Layout zone ids (`bowl`, `meter`, `grid` and the rest) belong to BuilderLayout; a component never reuses a zone id. See `docs/factory/contracts.md` "Test ids".
- Comments explain why, not what. No commented-out code.
- No em dashes in code comments, docs or UI copy. Use a colon, a comma or a new sentence.
- Copy is short, playful and plain; it never shames anyone's food choices.

## Tests

- Vitest for pure logic (`tests/unit`, `tests/contract`) and the Worker (`tests/worker`, via `@cloudflare/vitest-pool-workers` with local D1).
- Playwright for flows (`tests/e2e`) and screens (`tests/visual`), using the dev fixture route `/dev/fixture/:id`.
- Every bug fix starts with a failing test.
- Every test and dev run is silent: automation (`navigator.webdriver`) and dev or fixtures builds hard-mute audio (opt in for dev with `VITE_SBC_SOUND=on`), and any local Playwright config must keep `--mute-audio` on Chromium.
- Visual baselines change only in a PR whose body explains every changed image.

## Git and PRs

- Pull requests only: never commit to `main`. This overrides any personal "direct to main" default.
- Conventional commits (`feat:`, `fix:`, `docs:`, `chore:`, `refactor:`, `test:`), imperative and lowercase.
- Never use `--no-verify`, `--no-gpg-sign`, `git push --force` to `main` or `git reset --hard` on shared branches.
- Rebase on `main` before asking for review. The owner merges (squash).

## Secrets, environments, deploys

- Secrets live in 1Password and reach GitHub and Wrangler only through `op ... | gh secret set` or `op ... | wrangler secret put`. Never commit `.dev.vars`, `.env*` or tokens, and never print them.
- Local and CI use Cloudflare's Turnstile test keys. Never run `wrangler dev --remote` against production bindings.
- Deploys happen only in GitHub Actions: preview on PRs, production on merge to `main`. Never run `wrangler deploy` by hand.
- Everything must stay on free tiers. Do not add any service, binding or dependency that can bill. If a task seems to need one, stop and ask.

## Art

- Placeholders in `src/art/placeholders/` stand in until the real kits land. They never pass the art checklist.
- Each real asset gets a kit sidecar `src/art/kits/<id>/kit.json` with source, author, license (or generator and prompt). Never commit originals.
- `ART_VERSION` is a content hash of `src/art/**` generated at build (`npm run art:manifest`). Never hand-edit `src/art/{manifest.ts,credits.json,version.ts}`; they are gitignored.

## Definition of done

Every "Done when" item has evidence in the PR. `npm run verify`, e2e, visual, contract-guard and preview are green. The Claude review has no unresolved blocking comments. UI is checked at 375 / 768 / 1280 with no horizontal scroll at 375 and no console errors.
