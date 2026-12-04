# T01a: stop the dev worker reload loop (SUMMIT-533)

## Root cause

`wrangler.jsonc` runs `npm run -s art:manifest` as the custom build, and wrangler watches `src/` (the default `build.watch_dir`) to rerun it. `scripts/art/build-manifest.mjs` wrote `src/art/{manifest.ts,credits.json,version.ts}` on every run, even with identical content. Each write fired the watcher (`The file src/art/version.ts changed, restarting build...`), which ran the build again, which wrote again: 75 self-triggered rebuilds in under a minute, with the local server reloading on each.

## Fix

The script writes each generated file only when its content differs from what is on disk. An unchanged run touches nothing, so the watcher stays quiet. `wrangler.jsonc` needs no change.

## Steps

- [x] Reproduce: `npm run dev:worker -- --port 8792`, touch a file under `src/`, see the loop in the log.
- [x] Failing test: `tests/unit/art-manifest-idempotent.test.ts` (an unchanged rerun leaves content and mtime of all three files untouched; a changed input still rewrites `version.ts` and leaves the other two alone). Red on main.
- [x] Fix: `writeIfChanged` in step 4 of `scripts/art/build-manifest.mjs`. Test green.
- [x] Prove: same dev run, touching `src/lib/name.ts` gives exactly one custom build. A real edit to an `ART_VERSION` input settles after one extra build for `version.ts`.
- [x] `npm run verify` and `npm run test:e2e` green.
