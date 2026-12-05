# T36a: card warm-up after the replay

Jira: SUMMIT-539. Wave 5, lane share, depends on T36, T39a and T47 (finding 1 in `docs/launch.md`).
Owns: the plan's T36a rows, this plan, `tests/unit/share-schedule.test.ts`; edit scopes in
`src/share/index.ts` (T36) and `src/motion/registry.ts` (T25).

## Problem

`schedulePreviewUpload` waits `AFTER_INTRO_MS` (1200 ms) and then idle time, but the shared-link
replay runs up to 4 s. `warmCards` then fetches and draws every bowl photo mid-replay: one 117 to
200 ms frame about 1 s into every replay on Pixel 7 (4x CPU) and iPhone 13.

## Approach

The Reveal's mount effect (passive) runs after RevealView's layout effect has started the master
replay through the registry, so the registry already holds the running `replay` timeline when the
scheduler runs. The registry gains `afterReplay(fn)`: it runs `fn` once that timeline completes
(natural end, tap to finish, `finishAll()`, a newer replay), or right away when no replay is running.
The scheduler keeps its `AFTER_INTRO_MS` delay, then waits for `afterReplay`, then idle time.

## Steps

- [x] First commit: the T36a wave, index and Owns rows, and this plan.
- [x] Red, unit: `tests/unit/share-schedule.test.ts` plays a `replay` timeline through the registry,
      advances past `AFTER_INTRO_MS` and finds `warmCards` already called while the replay runs.
- [x] Green: `afterReplay` in `src/motion/registry.ts`; `schedulePreviewUpload` waits on it.
- [x] Cases: natural end, tap to finish (`progress(1)`), `finishAll()`, no replay at all (still after
      `AFTER_INTRO_MS`), a replaced Reveal still skips its stale work.
- [x] Trace: emulated Pixel 7 (4x CPU) replay of a shared link, frames and long-animation-frame
      entries, before and after (method in `docs/launch.md`).
- [x] Verify: `npm run verify`, `npm run test:e2e`, visual with no baseline change.
