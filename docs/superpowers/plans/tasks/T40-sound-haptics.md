# T40: sound and haptics engine

Jira: SUMMIT-482. Contract: `docs/factory/contracts.md` section C10 (`AudioAdapter`, `HapticsAdapter`). Owns `src/audio/*`, `src/platform/{audio,haptics}.ts` (handed off from T12), new `tests/unit/*` files and this plan.

## Steps

- [x] Orient: AGENTS.md, CLAUDE.md, `.claude/rules/tests.md`, the T40 rows, the spec's Sound, Reduced motion and Gestures sections, C10, `tests/contract/platform.test.ts`.
- [x] Baseline: `npm run verify` green on the untouched branch.
- [x] Failing tests first: `tests/unit/audio-adapter.test.ts` (fake `AudioContext`, fake `navigator.audioSession`, shared storage), `tests/unit/haptics-adapter.test.ts` (fake `navigator.vibrate`), `tests/unit/audio-feedback.test.ts` (gesture unlock, pick feedback, mute toggle, credits). All fail against the stubs.
- [x] Implement `src/platform/audio.ts` and `src/platform/haptics.ts`, delete `__STUB__` from both.
- [x] Implement `src/audio/{unlock,feedback,credits}.ts`.
- [x] Contract test `tests/contract/platform.test.ts` passes unchanged in Node (no DOM).
- [x] `npm run verify` green; self-review; PR.

## Decisions

- Every sound is synthesized with the Web Audio API (oscillators and a filtered noise buffer), so there are no asset files and no third-party licenses. `src/audio/credits.ts` records that for the credits page.
- Boundaries: `src/platform` imports contracts only, so the Web Audio code and the recipes live in `src/platform/audio.ts`. `src/audio` is the app-facing layer on top of the adapters.
- No `AudioContext` exists until `unlock()`, and `play()` is silent until the context runs, so audio starts only after a gesture. `unlockOnFirstGesture` keeps `pointerup`, `keydown` and `touchend` listeners attached (passive); `unlock()` is idempotent, and staying attached resumes a context iOS suspended after an interruption, or one a non-activating key (Esc) failed to start.
- `navigator.audioSession.type = "ambient"` is set in `unlock()` before the context is created, where the API exists.
- Mute persists through the C10 storage adapter under `sbc:v1:sound` (true = sound and haptics on, default on). The adapter takes the storage as an argument and defaults to `createStorage()`, so it uses localStorage once T17 lands; until then the stub keeps it in memory.
- Haptics follow the sound toggle (spec, Sound): `createFeedback().pick()` gates both on `audio.muted()`. The haptics adapter itself only vibrates (10 ms) where `navigator.vibrate` exists. The spec does not tie haptics or sound to reduced motion, so neither checks it.
