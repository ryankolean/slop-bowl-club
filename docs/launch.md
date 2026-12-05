# M1 launch pass

T47 ([SUMMIT-501](https://ryan-kolean.atlassian.net/browse/SUMMIT-501)). Measured on production, https://slop-bowl-club.ryan-kolean.workers.dev, at commit `ef99d55` (production deploy finished 2026-12-04, 20:11 America/Detroit). Real-device testing is an owner action and is not covered here: every number below comes from emulation.

Findings are not fixed in T47. Each one is listed under [Findings](#findings) as a new lettered task for its owner (plan, Ownership rules, rule 5).

## Summary

| Check | Target | Result |
|---|---|---|
| PageSpeed Insights, mobile Performance | 90 or above | `/` 98, `/build` 95, `/s/` 91 |
| PageSpeed Insights, mobile Accessibility | 90 or above | 100 on all three |
| Local Lighthouse 13, mobile Performance, median of 3 | 90 or above | `/` 94, `/build` 91, `/s/` 89 |
| Local Lighthouse 13, desktop Performance | 90 or above | 98 to 99 on all six pages |
| Replay on Pixel 7 (4x CPU) | 60 fps | median frame 16.7 ms, about 57 fps, one 167 ms stall per replay |
| Video export | works where WebCodecs encodes H.264 | Chromium 8.1 s, WebKit 3.2 s |

## PageSpeed history

Append a new dated block for every run. Never edit or remove an earlier one. Scores are Performance / Accessibility / Best Practices / SEO; metrics are lab values from the run. INP needs field data (CrUX), and the site has none yet ("No Data" in the field section), so INP is recorded as n/a. Lighthouse 13.6.0, mobile emulates a Moto G Power.

### 2026-12-04 (commit ef99d55)

| Page | Form factor | Report | Perf | A11y | BP | SEO | LCP | CLS | INP | TBT | FCP | SI |
|---|---|---|---|---|---|---|---|---|---|---|---|---|
| `/` | mobile | [report](https://pagespeed.web.dev/analysis/https-slop-bowl-club-ryan-kolean-workers-dev/880xh886d1fhm371u1aznp?form_factor=mobile) | 98 | 100 | 100 | 100 | 1.9 s | 0 | n/a | 0 ms | 1.9 s | 2.9 s |
| `/` | desktop | [report](https://pagespeed.web.dev/analysis/https-slop-bowl-club-ryan-kolean-workers-dev/880xh886d1fhm371u1aznp?form_factor=desktop) | 100 | 100 | 100 | 100 | 0.5 s | 0 | n/a | 0 ms | 0.2 s | 0.5 s |
| `/build` | mobile | [report](https://pagespeed.web.dev/analysis/https-slop-bowl-club-ryan-kolean-workers-dev-build/oo1gm96c1gq1fpk3qn2gcx?form_factor=mobile) | 95 | 100 | 100 | 100 | 2.5 s | 0 | n/a | 0 ms | 1.5 s | 4.2 s |
| `/build` | desktop | [report](https://pagespeed.web.dev/analysis/https-slop-bowl-club-ryan-kolean-workers-dev-build/oo1gm96c1gq1fpk3qn2gcx?form_factor=desktop) | 99 | 100 | 100 | 100 | 0.9 s | 0 | n/a | 0 ms | 0.2 s | 0.6 s |
| `/s/ARAEQlMcSNH0WKjM4PUJIA` | mobile | [report](https://pagespeed.web.dev/analysis/https-slop-bowl-club-ryan-kolean-workers-dev-s-ARAEQlMcSNH0WKjM4PUJIA/1jcwmem97iu6txfy2j0cn2?form_factor=mobile) | 91 | 100 | 96 | 63 | 2.9 s | 0 | n/a | 70 ms | 1.5 s | 4.5 s |
| `/s/ARAEQlMcSNH0WKjM4PUJIA` | desktop | [report](https://pagespeed.web.dev/analysis/https-slop-bowl-club-ryan-kolean-workers-dev-s-ARAEQlMcSNH0WKjM4PUJIA/1jcwmem97iu6txfy2j0cn2?form_factor=desktop) | 100 | 100 | 96 | 63 | 0.7 s | 0 | n/a | 10 ms | 0.2 s | 0.8 s |

Notes on this run:

- `/s/` SEO 63 is by design: share pages carry `noindex` (spec, Operations: "`/s/` pages carry `noindex` (they are infinite)"). Archetype pages are the indexable content.
- `/s/` Best Practices 96: two console errors, both `/cdn-cgi/rum` (Cloudflare Web Analytics) failing with `net::ERR_BLOCKED_BY_CLIENT` in the PSI environment. See finding 3.

## Lighthouse (local)

Method: `lighthouse` 13.6.0 from the repo's devDependencies, headless Chrome with `--mute-audio`, against production, default mobile settings (simulated throttling, Moto G Power) and `--preset=desktop`. One run per page and form factor on a MacBook, then three more mobile runs of the three heaviest pages for a median. Local mobile runs score a few points lower than PSI because the simulated CPU slowdown is applied to a different host.

One run per page:

| Page | Form factor | Perf | A11y | BP | SEO | FCP | LCP | TBT | CLS | SI |
|---|---|---|---|---|---|---|---|---|---|---|
| `/` | mobile | 82 | 100 | 100 | 100 | 1.0 s | 2.8 s | 520 ms | 0 | 2.1 s |
| `/` | desktop | 99 | 100 | 100 | 100 | 0.5 s | 0.9 s | 0 ms | 0 | 0.7 s |
| `/build` | mobile | 83 | 100 | 100 | 100 | 1.0 s | 3.6 s | 330 ms | 0 | 2.0 s |
| `/build` | desktop | 99 | 100 | 100 | 100 | 0.4 s | 1.0 s | 0 ms | 0 | 0.7 s |
| `/my` | mobile | 95 | 100 | 100 | 100 | 1.4 s | 2.8 s | 0 ms | 0 | 1.8 s |
| `/my` | desktop | 98 | 100 | 100 | 100 | 0.6 s | 1.0 s | 0 ms | 0 | 0.6 s |
| `/about` | mobile | 95 | 100 | 100 | 100 | 1.0 s | 2.8 s | 80 ms | 0 | 1.8 s |
| `/about` | desktop | 98 | 100 | 100 | 100 | 0.6 s | 1.0 s | 0 ms | 0 | 0.7 s |
| `/bowls/chipotle-style` | mobile | 95 | 100 | 100 | 100 | 1.4 s | 2.9 s | 0 ms | 0 | 2.1 s |
| `/bowls/chipotle-style` | desktop | 99 | 100 | 100 | 100 | 0.5 s | 1.0 s | 0 ms | 0 | 0.5 s |
| `/s/ARAEQlMcSNH0WKjM4PUJIA` | mobile | 89 | 100 | 100 | 63 | 1.0 s | 3.2 s | 220 ms | 0 | 2.5 s |
| `/s/ARAEQlMcSNH0WKjM4PUJIA` | desktop | 98 | 100 | 100 | 63 | 0.5 s | 1.0 s | 0 ms | 0 | 0.8 s |

Mobile Performance, three more runs (Perf / LCP / TBT):

| Page | Run 1 | Run 2 | Run 3 | Median |
|---|---|---|---|---|
| `/` | 94 / 3.1 s / 0 ms | 96 / 2.7 s / 50 ms | 94 / 3.1 s / 60 ms | 94 |
| `/build` | 89 / 3.1 s / 230 ms | 93 / 3.1 s / 130 ms | 91 / 3.1 s / 180 ms | 91 |
| `/s/` | 90 / 3.2 s / 200 ms | 88 / 3.1 s / 280 ms | 89 / 3.3 s / 200 ms | 89 |

The single `/` and `/build` runs at 82 and 83 were outliers: their TBT came from one long task at startup (540 ms "Unattributable" on `/`) that the next runs did not repeat. On mobile, main-thread time goes to the `gsap` chunk (about 290 to 430 ms with 4x simulated CPU) and the `index` chunk (150 to 380 ms). See finding 2.

CI: `lighthouserc.json` now also lists `/about`, `/my` and `/bowls/chipotle-style`, so every main page would be asserted at 90 or above (Performance and Accessibility, median of 3). The CI job does not run it yet, though: see finding 4.

## Emulated device perf

Method: a Playwright 1.65 script (not committed; T47 owns no test files for it) against production. Each sample is a fresh browser context with the device profile and `sbc:v1:sound` set to `false` in localStorage; Chromium launches with `--mute-audio`, and the app also hard-mutes under automation. Three samples per measure.

- **Pixel 7:** Playwright's `devices["Pixel 7"]` (412x839, DPR 2.625, touch) on Chromium 159, with the CPU slowed 4x through CDP `Emulation.setCPUThrottlingRate`. Network not throttled.
- **iPhone 13:** `devices["iPhone 13"]` (390x664 viewport, DPR 3, touch) on WebKit 27.2. WebKit has no CPU throttling, so these are unthrottled desktop-class CPU numbers.

Measures:

- **First card visible:** `performance.now()` when the first ingredient card button in `/build`'s grid is visible (navigation start is 0).
- **First pick done:** `performance.now()` once that card shows `aria-pressed="true"` after a tap; "tap to pressed" is the wall time from the tap to the pressed state.
- **Replay frames:** load the shared link `/s/ARAEQlMcSNH0WKjM4PUJIA` (it replays the build), then record every `requestAnimationFrame` timestamp for 4.5 s after the bowl renders (the replay is capped at 4 s). Dropped frames count each 16.7 ms slot a frame skipped.
- **Video export:** on the same Reveal, with Web Share removed so the MP4 downloads, the wall time from the Save video tap to the download event (a 6 s, 1080x1920 H.264 MP4).

### Time to first card interactive

| Device | Sample | FCP | Card visible | First pick done | Tap to pressed |
|---|---|---|---|---|---|
| Pixel 7, 4x CPU | 1 | 508 ms | 1199 ms | 1403 ms | 203 ms |
| Pixel 7, 4x CPU | 2 | 368 ms | 1016 ms | 1170 ms | 152 ms |
| Pixel 7, 4x CPU | 3 | 472 ms | 1136 ms | 1287 ms | 150 ms |
| iPhone 13 | 1 | 1084 ms | 1503 ms | 1599 ms | 96 ms |
| iPhone 13 | 2 | 241 ms | 864 ms | 936 ms | 71 ms |
| iPhone 13 | 3 | 288 ms | 887 ms | 961 ms | 73 ms |

Medians: Pixel 7 card visible 1136 ms, first pick done 1287 ms. iPhone 13 card visible 887 ms, first pick done 961 ms (sample 1 was a cold connection).

### Replay frame timing

| Device | Sample | Frames | Median | p95 | Worst | Average fps | Frames over 50 ms | Dropped |
|---|---|---|---|---|---|---|---|---|
| Pixel 7, 4x CPU | 1 | 257 | 16.7 ms | 16.7 ms | 166.7 ms | 57.3 | 1 | 12 |
| Pixel 7, 4x CPU | 2 | 259 | 16.7 ms | 16.8 ms | 166.7 ms | 57.6 | 1 | 11 |
| Pixel 7, 4x CPU | 3 | 257 | 16.7 ms | 16.8 ms | 166.7 ms | 57.3 | 1 | 12 |
| iPhone 13 | 1 | 262 | 17.0 ms | 18.0 ms | 117 ms | 58.4 | 1 | 7 |
| iPhone 13 | 2 | 264 | 17.0 ms | 18.0 ms | 130 ms | 58.9 | 1 | 7 |
| iPhone 13 | 3 | 263 | 17.0 ms | 18.0 ms | 143 ms | 58.7 | 1 | 8 |

Every replay holds 60 fps except one long frame about 1 s in (frame 60 to 62 of the recording, on both engines). A long-animation-frame trace on the Pixel 7 profile puts it right after the Reveal fetches every bowl photo again (`linen`, `bowl`, `rice-jasmine`, `chicken-thigh` and the rest, as `fetch` requests) to draw the share cards, followed by a 200 ms frame with no script attribution (image decode and canvas work). That is finding 1.

### Video export

| Device | Encoder | Save video shown | Export time |
|---|---|---|---|
| Pixel 7, 4x CPU (Chromium) | `avc1.640028` | yes | 8.1 s (8121 ms; 8087 ms in a trial run) |
| iPhone 13 (WebKit) | `avc1.640028` | yes | 3.2 s (3180 ms; 3033 ms in a trial run) |

Both engines encode H.264 at 1080x1920 here, so Save video shows on both. Chromium's time is with 4x CPU throttling, which slows the frame rendering but not the hardware encoder.

## Findings

Each needs a new lettered task; T47 does not fix any of them.

1. **Share-card rendering stalls the replay (owner: T36, `src/share/index.ts`).** `schedulePreviewUpload` waits `AFTER_INTRO_MS` (1200 ms) and then `requestIdleCallback`, but the shared-link replay runs up to 4 s, so `warmCards` fetches and draws every photo in the middle of it. Evidence: one 167 ms frame per replay on Pixel 7 (4x CPU), 117 to 143 ms on iPhone 13, about 1 s into the replay; the photo `fetch` requests land just before a 200 ms long animation frame. The spec's budget is 60 fps with no image decodes during an entrance. Suggested fix: start the card work after the replay's timeline completes (or is finished early), not on a fixed delay.
2. **`/s/` mobile Performance sits at the 90 line (files: `src/router.ts` from T21 for route chunks, `src/motion/gsap.ts` from T25 for GSAP loading).** PSI gives 91, local Lighthouse a median of 89 (88 to 90), with TBT 200 to 280 ms. `/build` is close too (PSI 95, local median 91). Main-thread time on mobile goes to the `gsap` chunk and the `index` chunk; `/s/` also loads seven route chunks (`Build`, `surprise`, `placement`, `myBowls`, `rebuildReplay`, `AllergenTags`, `fractions`) after `index` before the bowl renders. Suggested task: profile the `/s/` and `/build` startup and defer what the first frame does not need.
3. **Cloudflare Web Analytics beacon logs console errors when blocked (owner: T34, `scripts/postbuild.d/30-beacon.mjs`).** On `/s/` in PSI, `/cdn-cgi/rum` fails with `net::ERR_BLOCKED_BY_CLIENT` twice, which costs Best Practices 4 points (96). Content blockers will do the same for real visitors. Suggested fix: decide whether the beacon is worth a Best Practices hit, or load it so a blocked request does not surface as a page error.
4. **The CI Lighthouse job never runs (owner: T02, `.github/workflows/ci.yml`).** Its "Check for Lighthouse config" step runs `ls lighthouserc.* .lighthouserc.*` under `bash -e`; with no `.lighthouserc.*` file, `ls` exits 2, so the step writes `present=false` even though `lighthouserc.json` exists and every later step is skipped. Evidence: the `lighthouse` job on this PR (run 47461037614, job 145486361486) passed in 4 s with the notice "No lighthouserc config yet (T46 adds it). Skipping." Since T46 merged, no PR has been gated on Lighthouse. Suggested fix: test each file with `[ -e ]` (or `compgen -G`) instead of one `ls` over both globs.
