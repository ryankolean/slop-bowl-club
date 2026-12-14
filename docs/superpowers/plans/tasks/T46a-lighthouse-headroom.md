# T46a Lighthouse headroom

**Goal:** the CI Lighthouse gate stops failing at the 0.9 line on `/s/` and `/build` without loosening any assertion.

**Cause (CI reports, main 4a5fcad and PRs 119 and 120):**
- `/s/ARAEQlMcSNH0WKjM4PUJIA` scores 0.89 to 0.92. CLS 0.08 to 0.098: the brand face registers after load (`src/styles/fonts.ts`, on purpose, for LCP) and swaps in over a fallback with different metrics, so the Reveal's buttons move. Lighthouse also flags the header logo as unsized (`width: auto`).
- `/build` scored 0.84 once (PR 120, docs-only) from a 450 ms TBT spike: a 412 ms unattributable task plus 416 ms of garbage collection that main's run does not show. Runner noise; a median of 3 lets one such run decide.

**Measured:** in Chromium at 16 px the brand face's line box is 23 px (ascent 1.07, descent 0.32, line gap about 0.0475 em) and its widths run 1.1% to 6.6% over Arial by weight (400: 102.6, 500: 104.3, 700: 101.1, 800: 103.8, 900: 106.6). Adjusted Arial keeps every Reveal element within 7.4 px horizontally and 0 px vertically in Chromium and WebKit; WebKit's SF Rounded fallback moves the long summary line more than 8 px, so the new face goes before `ui-rounded` on every platform.

- [x] Failing test: `tests/e2e/font-swap.spec.ts` holds the font files until the Reveal settles at 412 x 823, releases them, and fails if the matched regular fallback face did not resolve, any Reveal element or the header title moves more than 1 px vertically or 24 px sideways, or the swap's layout-shift score (Chromium) reaches 0.01. Red on main's tokens (no matched face) in Chromium and WebKit. The geometry alone does not go red in the Playwright image: its system fonts sit close enough that nothing wraps, while the CI Lighthouse runner's do wrap (CLS 0.081 on `/s/` with main's tokens on this branch, run 49376638022).
- [x] `tokens.css`: five "M PLUS Rounded 1c Fallback" faces (Arial, ArialMT, Liberation Sans, Arimo; bold faces for 700 to 900) with the measured `size-adjust` and line overrides; the family added before `ui-rounded` in `--f-display` and `--f-body`, mirrored in `tokens.ts` `FONT` (C8 sync test).
- [x] `Header.module.css`: the logo image drops `width: auto`.
- [x] `lighthouserc.json`: `numberOfRuns` 5.
- [ ] `npm run verify`, e2e and visual green with no baseline change; CI Lighthouse before and after linked in the PR.
- [ ] Merge, SUMMIT-556 Done.
