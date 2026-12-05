# T47: M1 launch pass (SUMMIT-501)

Owns: `docs/launch.md`, `README.md`. Edit scope: `lighthouserc.json` (the URL list only). Any fix the pass finds becomes a new lettered task (Ownership rules, rule 5); T47 only records it.

No code changes, so there is no failing test to write first. The "tests" are the measurements below, taken on production after the latest `main` deploy.

- [x] Baseline: `npm run verify` green on the untouched branch.
- [x] Emulated device perf on production with Playwright: Pixel 7 (Chromium, 4x CPU throttle via CDP, `--mute-audio`) and iPhone 13 (WebKit), sound off in storage. Time to first card interactive, replay frame timing, video export duration.
- [x] Local Lighthouse 13 on production for the key pages, mobile and desktop.
- [x] PageSpeed Insights on production, mobile and desktop, with the pagespeed.web.dev report URL and run date.
- [x] Record all numbers and the method in `docs/launch.md`, with an append-only PageSpeed history.
- [x] Portfolio `README.md`.
- [x] `lighthouserc.json`: URL list covers the main pages.
- [x] List each finding as a new lettered task in the PR body, with evidence and the owning file.
- [x] `npm run verify` green before push.
