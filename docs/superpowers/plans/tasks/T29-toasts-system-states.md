# T29: toasts, limit feedback, system states

Jira: SUMMIT-481. Contracts: `docs/factory/contracts.md` C8 (tokens, `MOTION.toast`), C9 (Toast API, test ids, fixtures), C12 (evidence). Spec: Motion vocabulary (Toast), Focus management, Empty, loading and error states, item 15 (Limit feedback); wireframe W20. Owns `src/components/{Toast,SystemStates,OfflineBanner}/`, new `tests/unit/*` files and this plan.

## Steps

- [x] Orient: AGENTS.md, CLAUDE.md, `.claude/rules/{motion,tests}.md`, the T29 rows, C8, C9, C12, `src/contracts/ui.ts` (`ToastOptions`), `src/state/types.ts` (`Rejection`), W20.
- [x] Baseline: `npm run verify` green on the untouched branch.
- [x] Failing tests first (jsdom, `react-dom/client` plus `act`, fake timers; no new DOM test dependency needed):
  - `tests/unit/toast.test.tsx`: polite live region always mounted; one toast at a time (newest replaces oldest); a plain toast holds 2 s, an Undo toast 5 s; hover and focus pause the timer and leaving resumes it with the time left; Undo is a native button, focusable, runs the callback and dismisses; reduced motion animates opacity only.
  - `tests/unit/limit-feedback.test.tsx`: a "full" rejection toasts "Bowl's full, chef", a new rejection (new `at`) toasts again, the same one does not.
  - `tests/unit/system-states.test.tsx`: the offline banner follows `online`/`offline` events and the `offline` prop, inside a polite live region; the build skeleton is `aria-busy`, labelled and has no spinner.
- [x] Implement `Toast/` (`toast()`, `ToastHost`, `useLimitToast`, `rejectionText`), `OfflineBanner/`, `SystemStates/` (`BuildSkeleton`), each with a co-located module CSS on tokens only and a `*.harness.tsx` W20 demo for the `primitives` fixture.
- [x] `npm run verify` green; screenshots of `/dev/fixture/primitives` at 375 / 768 / 1280.

## Decisions

- Toast state is a module-level single slot (`toast()` replaces it), read with `useSyncExternalStore`, so `src/share` can call `toast()` without React (C9 import boundary). The host keys the toast by id, so each new toast restarts its timer and its entrance.
- Hold: `hold` wins when given; otherwise 5 s (`MOTION.toast.hold.long`) with Undo and 2 s without. Time left is measured with `Date.now()` so a pause resumes with the remainder, not a full hold.
- Pause while hovered or while focus is inside the toast; resume only when both are false.
- Motion: `useGSAP` with the toast as scope, `yPercent` and `opacity` only, 200 ms in and out. Under reduced motion (OS setting or the fixture's `data-reduced-motion`) it is a 150 ms opacity fade. Removal after the exit runs on a timer of the same length, so it does not depend on GSAP's ticker.
- The live region is always mounted (`role="status"`, `aria-live="polite"`, `aria-atomic`), so screen readers announce the first toast. Toasts never move focus.
- Limit feedback here is the toast only; the bowl wobble and wedge flash belong to the Bowl task.

## Left open

- Fixture `w20` (`src/dev/fixtures/w20.ts`) is outside this task's Owns and needs the app shell (T21) plus `ToastHost` and `OfflineBanner` mounted by T30. Until then the W20 panels render through the `primitives` fixture harnesses.
- The video failure toast ("Save image" and "Retry") needs two actions; `ToastOptions` has only `undo`. That needs an additive C9 change before T45.
