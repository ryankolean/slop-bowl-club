# Project scaffold (task T01)

The outline for the first code PR. After it merges, `npm ci && npm run verify` is green on an empty app, and every later task has the commands, configs and agent settings it relies on. Versions were checked on npm on 2026-12-02; T01 pins exact versions in `package-lock.json`.

## Versions

| Package | Version | Note |
|---|---|---|
| Node | 26 LTS (`.nvmrc`: `26`) | matches local `v26.13.0` |
| `vite` | 8.4 | |
| `@vitejs/plugin-react` | 6.3 | |
| `react`, `react-dom` | 19.3 | |
| `typescript` | **6.0.3** | TS 7 is out, but `typescript-eslint` 8.74 supports only `<6.1.0`; move to 7 when it does |
| `gsap`, `@gsap/react` | 3.15, 2.1 | all plugins are free; register DrawSVG and Flip in `src/motion/gsap.ts` |
| `vitest` | 5.1 | |
| `@cloudflare/vitest-pool-workers` | 0.23 | Worker tests against local D1 |
| `@cloudflare/workers-types` | 5.x | or generate with `wrangler types` |
| `wrangler` | 4.170 | devDependency, run through `npx` |
| `@playwright/test` | 1.65 | CI uses the matching `mcr.microsoft.com/playwright:v1.65.2-noble` image |
| `@axe-core/playwright` | 4.14 | a11y checks |
| `@lhci/cli` | 0.16 | Lighthouse CI |
| `eslint`, `typescript-eslint`, `eslint-plugin-react-hooks`, `prettier` | 10.16, 8.74, 7.1, 3.10 | |
| `@resvg/resvg-js` | 2.6 | build-time renders (T37) |
| `mediabunny` | 1.x | the spec names `mp4-muxer`, which is deprecated in favor of Mediabunny; T45 uses Mediabunny |

No other runtime dependency without a line in the PR body. The router is hand-rolled (about 60 lines) and so is the Worker routing; Hono is allowed if T31 wants it.

## Tree after T01

```
slop-bowl-club/
  .claude/
    settings.json          permissions, hooks (below)
    rules/                 path-scoped rules (below)
    skills/verify-ui/SKILL.md
    skills/new-migration/SKILL.md
    agents/evaluator.md
  .github/                 (T02)
  docs/                    spec, plan, factory, wireframes, credits, research
  migrations/              (T12)
  migrations-images/       (T12)
  public/                  favicon only
  scripts/check-size.mjs   gzip budget for the initial JS (200 KB)
  src/
    main.tsx               mounts <App/>
    App.tsx                placeholder "Slop Bowl Club" heading
    art/placeholders/      (exists)
    styles/reset.css
  tests/
    unit/smoke.test.ts
    worker/health.test.ts
    e2e/smoke.spec.ts
    lint/boundary.fixture.ts   imports react into a fake src/lib path; the lint test expects an error
  worker/index.ts          GET /api/health -> {"ok":true}; everything else -> env.ASSETS
  .dev.vars.example        TURNSTILE_SECRET=1x0000000000000000000000000000000AA, ADMIN_KEY=dev, HMAC_KEY=dev
  .nvmrc  .prettierrc  .worktreeinclude  eslint.config.js  index.html
  package.json  playwright.config.ts  tsconfig.json  tsconfig.app.json  tsconfig.worker.json  tsconfig.node.json
  vite.config.ts  vitest.config.ts  vitest.workers.config.ts  wrangler.jsonc
  AGENTS.md  CLAUDE.md  REVIEW.md  README.md
```

## `package.json` scripts

```json
{
  "dev": "vite",
  "dev:worker": "vite build --mode fixtures && wrangler dev",
  "build": "tsc -b && vite build",
  "typecheck": "tsc -b --noEmit",
  "lint": "eslint . --max-warnings 0",
  "format": "prettier --write .",
  "test": "vitest run --project unit --project contract",
  "test:contract": "vitest run --project contract",
  "test:worker": "vitest run -c vitest.workers.config.ts", "pretest:worker": "npm run -s art:manifest",
  "test:e2e": "playwright test --project e2e",
  "test:visual": "playwright test --project visual",
  "test:visual:update": "bash scripts/ci/update-baselines.sh",   // dispatches visual-baselines.yml, downloads the images
  "size": "node scripts/check-size.mjs",
  "verify": "npm run typecheck && npm run lint && npm test && npm run test:worker && npm run build && npm run size",
  "art:manifest": "node scripts/art/build-manifest.mjs",
  "art:generate": "node scripts/art/generate/index.mjs",   // T18; Workers AI FLUX.1-schnell + BiRefNet, run by art-generate.yml
  "predev": "npm run -s art:manifest", "prebuild": "npm run -s art:manifest", "pretypecheck": "npm run -s art:manifest",
  "prelint": "npm run -s art:manifest", "pretest": "npm run -s art:manifest", "preverify": "npm run -s art:manifest",
  "db:migrate:local": "wrangler d1 migrations apply DB --local && wrangler d1 migrations apply IMAGES_DB --local"
}
```

`art:manifest` and the second migration exist from T10 and T12. Until then T01's `scripts/art/build-manifest.mjs` is a stub that writes an empty manifest and `ART_VERSION = "dev"`; T10 replaces it (hand-off).

## Configs (key settings only)

- **`tsconfig.*`:**
  - `strict`, `noUncheckedIndexedAccess`, `exactOptionalPropertyTypes`, `verbatimModuleSyntax`, `moduleResolution: "bundler"`.
  - Three projects:
    - app: DOM libs, `src/`.
    - worker: `@cloudflare/workers-types`, `worker/`, plus `src/{contracts,data,lib}`.
    - node: `scripts/`, the configs.
  - The worker project cannot see DOM types, which catches DOM use in shared code at compile time.
- **`eslint.config.js`:** `typescript-eslint` strict-type-checked, react-hooks, and `no-restricted-imports` per layer as in [contracts.md](contracts.md#import-boundaries-eslint-no-restricted-imports-ci-enforced).
- **`vite.config.ts`:**
  - React plugin.
  - `build.target: "es2022"`.
  - Manual chunk for `gsap`.
  - `define` for `VITE_SITE_ORIGIN`.
  - The fixture route compiles only when `mode === "fixtures"` or in dev.
- **`vitest.config.ts`:** projects `unit` (jsdom) and `contract` (node), with coverage via v8 (reported, not gated).
- **`vitest.workers.config.ts`:** `@cloudflare/vitest-pool-workers` reading `wrangler.jsonc`, with local D1 and migrations applied before the tests.
- **`playwright.config.ts`:**
  - Projects:
    - `e2e`: Chromium plus WebKit at 375x812.
    - `visual`: Chromium only, viewports 375x812, 768x1024 and 1280x800.
  - `webServer: npm run dev:worker`.
  - `reducedMotion: "reduce"` for visual.
  - `expect.toHaveScreenshot`: `{ maxDiffPixelRatio: 0.002, animations: "disabled", caret: "hide" }`.
- **`wrangler.jsonc` (T01 skeleton; T03 adds the ids):**

```jsonc
{
  "$schema": "node_modules/wrangler/config-schema.json",
  "name": "slop-bowl-club",
  "main": "worker/index.ts",
  "build": { "command": "npm run art:manifest" },   // wrangler dev and deploy regenerate the art files
  "compatibility_date": "2026-12-01",
  "compatibility_flags": ["nodejs_compat"],
  "assets": {
    "directory": "dist",
    "binding": "ASSETS",
    "not_found_handling": "single-page-application",
    "html_handling": "auto-trailing-slash",
    "run_worker_first": ["/s/*", "/b/*", "/img/*", "/api/*"]
  },
  "observability": { "enabled": true },
  "vars": { "ENVIRONMENT": "local", "TURNSTILE_HOSTS": "localhost", "SITE_ORIGIN": "http://localhost:8787" },
  "d1_databases": [
    { "binding": "DB", "database_name": "sbc-local", "database_id": "local", "migrations_dir": "migrations" },
    { "binding": "IMAGES_DB", "database_name": "sbc-images-local", "database_id": "local-images", "migrations_dir": "migrations-images" }
  ],
  "ratelimits": [{ "name": "RATE_LIMITER", "namespace_id": "1001", "simple": { "limit": 10, "period": 60 } }],
  "triggers": { "crons": ["17 4 * * *"] },
  "env": { "preview": { /* T03 */ }, "production": { /* T03 */ } }
}
```

## Agent configuration (the "additional options")

Each item puts a rule into code instead of prose, following Claude Code best practices.

**`.claude/settings.json`**

```jsonc
{
  "permissions": {
    "deny": ["Read(./.dev.vars)", "Read(./.dev.vars.*)", "Read(./.env)", "Read(./.env.*)",
             "Bash(wrangler deploy:*)", "Bash(npx wrangler deploy:*)", "Bash(wrangler dev --remote:*)",
             "Bash(git push --force:*)", "Bash(git push -f:*)", "Bash(git commit --no-verify:*)"],
    "allow": ["Bash(npm run:*)", "Bash(npx vitest:*)", "Bash(npx playwright test:*)", "Bash(npx wrangler d1 migrations apply:* --local)",
              "Bash(git status:*)", "Bash(git diff:*)", "Bash(git log:*)"]
  },
  "hooks": {
    "PostToolUse": [{ "matcher": "Edit|Write", "hooks": [{ "type": "command", "command": "f=$(jq -r '.tool_input.file_path // empty'); [ -n \"$f\" ] && npx prettier --write \"$f\" >/dev/null 2>&1; [ -n \"$f\" ] && npx eslint --fix \"$f\" >/dev/null 2>&1; exit 0" }] }],
    "Stop": [{ "hooks": [{ "type": "command", "command": "npm run -s typecheck 1>&2 || exit 2" }] }]
  }
}
```

**`.claude/rules/`** files load only when the agent touches matching paths, via `paths:` frontmatter:

| File | `paths` | Says |
|---|---|---|
| `worker.md` | `worker/**`, `migrations*/**` | 10 ms CPU and no DOM; batch D1 calls (each call costs about 0.5 ms CPU); migrations are additive only; every error returns the `ApiError` shape; HTML-escape injected meta |
| `shared-logic.md` | `src/{contracts,data,lib}/**` | pure code for three runtimes; registry is append-only; no `Date.now()` or `Math.random()`, use the injected rng |
| `motion.md` | `src/motion/**`, `src/components/Bowl/**` | `useGSAP` scope; transform and opacity only; register every timeline; reduced-motion branch; decode images before an entrance |
| `art.md` | `src/art/**`, `scripts/art/**` | the art checklist from the spec; kit sidecars; bump `ART_VERSION`; never commit originals |
| `tests.md` | `tests/**` | never edit `tests/contract/**`; visual baselines only from the `visual-baselines.yml` workflow; name tests after the behavior |

**`.claude/skills/`**

- `verify-ui/SKILL.md`: given a fixture id, it:
  1. starts `preview_start sbc-worker` (or `npm run dev:worker`) and opens `/dev/fixture/<id>`;
  2. checks 375, 768 and 1280 for no horizontal scroll and no console errors, and runs axe;
  3. screenshots each size and compares it with `docs/wireframes/png/<id>.png` using the evaluator rubric;
  4. writes the evidence paths for the PR.
- `new-migration/SKILL.md`: creates the next numbered SQL file, applies it locally, adds a worker test and reminds the agent that migrations are additive. It has `disable-model-invocation: true` because it has side effects.

**`.claude/agents/evaluator.md`**

- A read-only subagent with tools `Read, Grep, Glob` and the Playwright MCP.
- Prompt: "You did not write this code. Grade the running screen against the spec section and wireframe named in the task."
- Criteria: functionality, layout fit (zones and targets), motion and reduced motion, accessibility, and craft.
- Each criterion is scored 1 to 5, and any score under 4 fails. It returns failures with evidence.
- This follows Anthropic's planner, generator and evaluator split, where the generator never grades itself.

**`.claude/launch.json`** (for the desktop app's preview tools)

```json
{ "version": "0.0.1", "configurations": [
  { "name": "sbc-vite", "runtimeExecutable": "npm", "runtimeArgs": ["run", "dev"], "port": 5173 },
  { "name": "sbc-worker", "runtimeExecutable": "npm", "runtimeArgs": ["run", "dev:worker"], "port": 8787 } ] }
```

**Other root files**

- `.worktreeinclude`: `.dev.vars`, so `claude -w` worktrees can run the Worker locally.
- `REVIEW.md`: the review checklist that `claude-review.yml` and `/code-review` read (see [ci.md](ci.md#reviewmd)).
- `.gitignore`: already ignores `.dev.vars`, `.env*`, `.wrangler/`, `dist/` and the Playwright output.

## T01 steps

- [ ] **Step 1:** `git switch -c t01-scaffold`. Write `tests/unit/smoke.test.ts` (`expect(1).toBe(1)` with `import "../../src/App"` compiling), `tests/worker/health.test.ts` (`SELF.fetch("/api/health")` returns `{ ok: true }`) and `tests/e2e/smoke.spec.ts` (the page has heading "Slop Bowl Club").
- [ ] **Step 2:** add `package.json` with the scripts above and run `npm i -D` for the pinned versions. Expected: `npm test` FAILS because `src/App` is missing.
- [ ] **Step 3:** add the configs, `index.html`, `src/main.tsx`, `src/App.tsx`, `worker/index.ts` and `wrangler.jsonc`.
- [ ] **Step 4:** run `npm run verify`. Expected: all green, and the initial JS gzip is printed and under 200 KB.
- [ ] **Step 5:** run `npm run test:e2e`. Expected: smoke passes in Chromium and WebKit.
- [ ] **Step 6:** add `tests/lint/boundary.fixture.ts` and the lint test. Run `npx eslint tests/lint/boundary.fixture.ts`. Expected: exits 1 with `no-restricted-imports`.
- [ ] **Step 7:** add `.claude/*`, `.worktreeinclude`, `.dev.vars.example` and `REVIEW.md`. Check that `claude` refuses `Read(.dev.vars)`.
- [ ] **Step 8:** commit with `chore(T01): scaffold vite, react, worker, tests and agent config` and open a PR with the evidence.
