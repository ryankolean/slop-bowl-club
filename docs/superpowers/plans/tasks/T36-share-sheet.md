# T36 Image cards, share actions, preview upload: task plan

Jira: SUMMIT-493. Spec: Sharing (Share actions, Image cards, Unique-bowl image cache, Upload guards), Turnstile, Empty, loading and error states, Offline. Contracts: C6 (`renderCard`), C9 (`schedulePreviewUpload`, `getTurnstileToken`, `ShareSheetProps`), C10 (`ShareAdapter`, `DownloadAdapter`), C11 (image routes). Wireframes: w09 (outputs), W20 C and D (no Web Share sheet).

**Goal:** the share matrix on every engine (Web Share with files, Web Share link only, no Web Share at all), the Share sheet and desktop popover, the link-preview upload (HEAD, render, Turnstile, PUT) and the degraded paths of Review Focus 5.

**Owns:** `src/share/*.ts`, `src/share/video/index.ts` (stub until T45), `src/components/ShareSheet/`, `src/platform/{share,download}.ts`, new `src/platform/clipboard.ts` (owner decision, SUMMIT-529), new `tests/e2e/degraded.spec.ts`. Edit scopes: `src/pages/Build.tsx` (onShareAction, the ShareSheet, onSaveVideo), `src/art/layers.tsx` (pile color fallback), `tests/unit/build-page.test.tsx` (the share sheet overlay test).

## Decisions

- Uploads run only when `VITE_TURNSTILE_SITE_KEY` is set (preview and production). Local and CI e2e builds have none, so they never log the expected HEAD 404. The upload is exercised on a harness page with the test site key and a fake Turnstile script against C11 stand-ins; the Worker side of C11 is covered by `tests/worker/img.test.ts`.
- Download in the Reveal opens the sheet, where square and story are both one tap away.
- The pile fallback swaps the `<image>` href to a 1x1 SVG of the kit's `dominant` color: no new node against the 150-node budget, no hooks in the art layer, no `decode()` calls (T25b counts them).
- Clipboard writes go through `src/platform/clipboard.ts`, with a hidden-textarea fallback when the API is missing or denied.

## Steps

- [x] First commit: plan amendment for the `build-page.test.tsx` edit scope and `src/platform/clipboard.ts`.
- [x] Failing tests `tests/unit/share-adapters.test.ts`: clipboard fallback, share files and link (shared, cancelled, copied, failed), download.
- [x] Implement `src/platform/{clipboard,share,download}.ts` until green.
- [x] Failing tests `tests/unit/share-upload.test.ts`: skip known codes, HEAD 200 stops, 200 KB cap and one re-encode, token bound to the code, 409 exists versus stale_version, 403 forbidden remembered, offline wait and one retry (a drop the browser still reports as online retries at once), never throws, bounded list.
- [x] Implement `src/share/upload.ts` until green.
- [x] Failing tests `tests/unit/share-turnstile.test.ts`: lazy script, invisible execute, token, error, timeout, script failure.
- [x] Implement `src/share/turnstile.ts` until green.
- [x] Failing tests `tests/unit/share-actions.test.ts` and `tests/unit/share-sheet.test.tsx`: the share matrix, toasts, analytics, the sheet's link, copy and downloads, Save video only when offered.
- [x] Implement `src/share/{actions,cards,links,index}.ts`, `src/share/video/index.ts`, `src/components/ShareSheet/`, wire `Build.tsx` until green.
- [x] Pile fallback in `src/art/layers.tsx`; `bowl-entrance-hidden` and the node budget stay green.
- [x] e2e `tests/e2e/share.spec.ts`, `tests/e2e/preview-upload.spec.ts`, `tests/e2e/degraded.spec.ts` on Chromium and WebKit.
- [x] Fixtures w09, w20-share, w20-share-desktop; baselines from `visual-baselines.yml`.
- [x] `npm run verify`, `npm run test:e2e`, UI check at 375, 768 and 1280, `/code-review`.
