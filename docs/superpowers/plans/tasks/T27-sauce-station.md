# T27: Sauce station (SUMMIT-479)

Branch `t27-sauce-station`. Contracts: [C5 sauce rules, C8 tokens, C9 `SauceStationProps`, C12 evidence](../../../factory/contracts.md). Spec: Sauce station, Mobile layout (375), Motion vocabulary, Focus management, Screen readers, Reduced motion. Wireframes W06, W17, D01.

**Owns:** `src/components/{SauceStation,SauceChip,SauceSummary}/`, `src/dev/fixtures/{w06,w17,d01}*.ts`, new tests.

**Done when:** slot limits enforced with feedback; preset fill; "Named it!" when a custom mix matches a preset (T15 matcher); dialog focus trap; fixtures w06, w17, d01.

## Steps

- [x] **Step 1:** baseline `npm run verify` on the untouched branch (green).
- [x] **Step 2:** failing tests first, `tests/unit/sauce-station.test.tsx` (jsdom, `react-dom/client` + `act`, wired to the real reducer and `useOverlay`):
  - chips call `onToggle`; a slot rejection shows "The heat slot is full", plays the error beat and leaves the draft unchanged;
  - a preset tap fills the slots (`draftPreset`) and marks the preset pressed;
  - toggling into a preset match stamps "Named it!", plays the stamp beat and announces "Sauce recognized: spicy mayo"; extras beyond the preset are marked;
  - the sheet is a modal dialog: focus moves in, Tab wraps, Esc closes and focus returns to the opener;
  - slot tabs are a tablist with arrow keys; checks show filled slots;
  - Add to bowl is blocked (with a hint) until a base is picked, then calls `onCommit`;
  - the desktop pane shows all five slot rows with "+n" expanders and closes on Esc;
  - `SauceSummary` shows name, style, components, allergens and kcal with Edit and Remove; the pad shows quick picks before a sauce and "Add a second sauce" after one, hidden at two.
- [x] **Step 3:** `SauceChip` (pressed chip with the component's placeholder photo).
- [x] **Step 4:** `SauceStation` (cup, name, recipe line, presets, slot tabs or rows, Add to bowl), `Cup`, `SaucePad` (the W17 launch pad).
- [x] **Step 5:** `SauceSummary` (W17 summary card).
- [x] **Step 6:** harness `SauceStation.harness.tsx` plus fixtures `w06`, `w17`, `w17-empty`, `d01` (`harness: "primitives"`).
- [x] **Step 7:** `npm run verify`; headless Playwright layout check at 375 / 768 / 1280 (no horizontal scroll at 375, no console errors), screenshots under `test-results/`.
- [x] **Step 8:** commit, PR with evidence, watch CI.

## Decisions

- **`open` prop:** `SauceStationProps` has no `open`, but the Sheet must stay mounted to animate out. The component takes `SauceStationProps & { open?: boolean; sauceNumber?: number }` (defaults `true` and the draft's index + 1). T30 passes `open={overlay === "sauce"}`. The contract type is not changed.
- **Filters:** the parent passes `components` and `presets` already filtered (spec: "Filters hide excluded components and presets"), so the station takes no filters prop.
- **Limit feedback:** a slot rejection shakes that slot's chip group (no shake under reduced motion), plays the `error` beat and shows "The heat slot is full" under the chips. The toast is left to T30's `useLimitToast`, so the user never gets two toasts for one tap.
- **Announcements:** the sheet is `aria-modal`, so the page's polite region may be hidden from screen readers while it is open. The station carries its own polite region for "Sauce recognized: <name>" (and slot rejections in the sheet layout; in the pane layout the page's `liveSummary` already says it).
- **"Named it!"** stamps whenever the matched preset changes to a new preset after mount (toggle or preset tap) and stays visible while the mix matches. Under reduced motion it fades in instead of slamming.
- **Allergen pills** in the station and summary are local and minimal (neutral pill, colored dot, text). `AllergenTags` (T22) runs in parallel; T30 can swap it in.
- **Focus after Add to bowl** (to "Add a second sauce" or Next) belongs to the page: `SaucePad` gives the button the `sauce-pad-add-second` test id, and T30 moves focus after `draftCommit`.
- **Motion:** GSAP via `useGSAP` with a scope; transform and opacity only (liquid level is `scaleY`, the swirl is a `x` shift of the wave). No DrawSVG: the drizzle on the bowl belongs to T24.
