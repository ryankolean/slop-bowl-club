# T41a: keep preview deploys out of search indexes

Jira: [SUMMIT-535](https://ryan-kolean.atlassian.net/browse/SUMMIT-535). Follow-up to T41 (SUMMIT-497, PR 80).

## Problem

Preview deploys (`pr-N-slop-bowl-club-preview...workers.dev`) are built by the same postbuild steps as production, so they serve `robots.txt` with `Allow: /` and a Sitemap line, and their pages carry no noindex signal.

## Mechanism

A build flag, `SBC_NOINDEX=1`, set only in the Build step's `env` of the unprivileged build job in `.github/workflows/preview.yml`. `scripts/postbuild.d/20-sitemap.mjs` reads it:

- robots.txt becomes `User-agent: *` / `Disallow: /`, with no Sitemap line.
- `dist/_headers` gets one extra rule, `/*` with `X-Robots-Tag: noindex`. Workers Static Assets applies `_headers` to every static response (prerendered pages, the SPA shell, images), so every page is marked noindex without touching the Worker. The only Worker-built HTML is `/s/*`, which already sends `x-robots-tag: noindex`, and `/b/*`, an M2 stub.

Why not a Worker header keyed on `ENVIRONMENT`: static assets outside `run_worker_first` never run the Worker, so a Worker header would miss the pages that matter. Why not a meta tag: rewriting every prerendered page and the shell is more code than one header rule and would not cover non-HTML files.

Without the flag nothing changes: robots.txt, sitemap.xml and `_headers` stay byte-identical, so production (`deploy.yml`, untouched) is unaffected.

## Steps

- [x] Plan rows for T41a in the plan (first commit).
- [x] Failing test: `tests/unit/sitemap-postbuild.test.ts` runs the script on a temp dist with and without the flag.
- [x] Implement the flag in `20-sitemap.mjs`; set it in `preview.yml`.
- [x] `npm run verify`, `npm run test:e2e`.
- [x] Curl the PR's preview `robots.txt` and headers as evidence (PR 83 body).
