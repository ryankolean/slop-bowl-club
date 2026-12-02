# T01: Repo scaffold and agent config (SUMMIT-451)

Source steps: [docs/factory/scaffold.md](../../../factory/scaffold.md). Branch `t01-scaffold`, stacked on `docs/factory-setup`.

**Goal:** `npm ci && npm run verify` is green on an empty app; `wrangler dev` serves the placeholder and `/api/health`; the ESLint boundary rule is proven; agent settings deny secret reads.

## Steps

- [x] **Step 1:** write failing tests: `tests/unit/smoke.test.ts`, `tests/worker/health.test.ts`, `tests/e2e/smoke.spec.ts`.
- [x] **Step 2:** add `package.json` with the scaffold scripts and install the pinned versions (checked with `npm view`).
- [x] **Step 3:** add configs, `index.html`, `src/main.tsx`, `src/App.tsx`, `worker/index.ts`, `wrangler.jsonc`, `scripts/check-size.mjs`, `scripts/art/build-manifest.mjs` (stub), `scripts/postbuild.mjs` runner for `scripts/postbuild.d/`.
- [x] **Step 4:** `npm run verify` is green and prints the initial JS gzip size under 200 KB.
- [x] **Step 5:** `npm run test:e2e` passes in Chromium and WebKit.
- [x] **Step 6:** `tests/lint/boundary.fixture.ts` plus `tests/unit/lint-boundary.test.ts`: ESLint reports `no-restricted-imports` for `react` from a `src/lib` path.
- [x] **Step 7:** `.claude/*`, `.worktreeinclude`, `.dev.vars.example`, `REVIEW.md`; check the deny rules.
- [x] **Step 8:** commit and open the PR with evidence.

## Deviations from scaffold.md

- **Workers test pool:** `@cloudflare/vitest-pool-workers` is deprecated (renamed) and its last release, 0.23.0, peers on `vitest ^4.1.0`. Used its successor `@cloudflare/vitest-plugin` 1.10.2 (`cloudflareTest()` plugin), which supports `vitest` 5, so `vitest` stays at 5.1.2 as pinned. Worker tests use `exports.default.fetch()` from `cloudflare:workers` since `SELF` is deprecated.
- **Lint fixture path:** `tests/lint/src/lib/boundary.fixture.ts` (not `tests/lint/boundary.fixture.ts`), so the real `**/src/lib/**` rule applies to it unchanged. It is in `globalIgnores`; the test lints it with `ignore: false`.
- **Secret deny list:** `Read(./.dev.vars.*)` would also block `.dev.vars.example`, which agents must read. The deny list names `.dev.vars`, `.dev.vars.preview`, `.dev.vars.production`, `.env` and `.env.*` instead (also as `**/` patterns for nested worktrees).
- **Postbuild:** `build` runs every `scripts/postbuild.d/*.mjs` in name order with an inline shell loop, so no extra runner file.
- **Playwright projects:** `e2e-chromium` (Pixel 7) and `e2e-webkit` (iPhone 13) at 375x812, per the emulated-devices decision; `test:e2e` names both. `visual` is one Chromium project; each fixture sets its viewport.
- **`public/manifest.webmanifest`:** minimal, so the `<link rel="manifest">` in `index.html` does not log a console error. T39 may replace it.
- **Prettier ignores** `*.md`, `docs/` and the existing placeholder art files, so `npm run format` does not rewrap hand-written docs.
- **`npm audit`:** 7 high findings, all dev-only transitive (`sharp`, `undici` via `wrangler` and `miniflare`). Not force-fixed.
