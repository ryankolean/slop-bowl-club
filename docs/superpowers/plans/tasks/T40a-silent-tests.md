# T40a: silence all sound in tests and dev

Jira: SUMMIT-532. Contract: C10 (behavior only, no contract file change). Owns new `src/platform/silence.ts`, this plan, new tests, and edit scopes on `src/platform/audio.ts`, `playwright.config.ts`, the `AGENTS.md` Tests section and `tests/unit/audio-adapter.test.ts` (see the T40a row in the plan).

## Steps

- [x] First commit: T40a index and Owns rows in the plan (Ownership rules, rule 5).
- [x] Failing tests: `tests/unit/silence.test.ts` (webdriver, dev, dev with opt-in, production; the adapter creates no context and plays nothing when silenced; `muted()` unchanged) and `tests/e2e/silent-audio.spec.ts` (an init script counts `AudioContext` and `webkitAudioContext` constructions; zero after a pick and a key press, in Chromium and WebKit). Both red before the gate.
- [x] `src/platform/silence.ts` and the gate in `src/platform/audio.ts`; `tests/unit/audio-adapter.test.ts` injects a production silence env so its playback cases still run.
- [x] `--mute-audio` on every Chromium Playwright project, and the comment fixed.
- [x] AGENTS.md Tests line.
- [x] `npm run verify`, `npm run test:e2e`, visual and a11y with no baseline change.

## Decisions

- The gate sits below the user's toggle: `unlock()` returns before creating an `AudioContext` and `play()` returns early, while `muted()`, `setMuted()` and storage are untouched, so the header toggle and every visual baseline stay the same.
- "Dev" means `import.meta.env.DEV` (Vite dev server) or `VITE_FIXTURES` (the fixtures build that `npm run dev:worker` and e2e serve). Preview and production deploys run `npm run build` in production mode, so neither flag is set there.
- `navigator.webdriver` wins over the opt-in, so automation is silent even with `VITE_SBC_SOUND=on`.
