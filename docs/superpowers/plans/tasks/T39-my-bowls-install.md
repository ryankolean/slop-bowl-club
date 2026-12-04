# T39: My bowls, install card, web manifest

Jira: [SUMMIT-496](https://ryan-kolean.atlassian.net/browse/SUMMIT-496). Plan row T39; spec: Goals 9, Empty, loading and error states, Install and native apps, Navigation and history; wireframes W11, N01; Review Focus 2.

## Decisions

- **No service worker.** Chrome dropped the fetch-handler requirement from its install criteria (Chrome 108 on Android and desktop): a manifest with name, icons (192 and 512), `start_url` and `display: standalone`, served over HTTPS, is enough for `beforeinstallprompt`. The spec also says "Offline: no service worker in v1". So `public/sw.js` does not ship and `src/main.tsx` gets only the capture import.
- **Install card rules** (`src/install/rules.ts`, pure): shown on My bowls only when at least 2 bowls are saved, the app is not already standalone, the 30-day "Not now" snooze (`sbc:v1:installSnoozeUntil`) has passed, and there is a way to install: a saved `beforeinstallprompt` (Android Chrome, desktop Chromium) or an iPhone or iPad (the 3-step sheet). Elsewhere (Firefox, desktop Safari) there is nothing to press, so no card.
- **Rebuild** loads the decoded bowl with `source: "saved"` and `reveal: true`, then routes to `/build`, which lands on the Reveal. (The replay animation runs only for `/s/` links in Build.tsx, which T39 does not own.)
- **Row menu** ("..."): Copy link, Share, Remove. Share goes through the platform share adapter (a stub until T36). Remove shows an Undo toast that restores the list as it was.
- **Fixtures** cannot carry storage, so w11, w11-empty and n01 seed `sbc:v1:myBowls` (and n01 a synthetic `beforeinstallprompt`) as a module side effect guarded on their own `/dev/fixture/<id>` path.
- **Icons**: placeholder PNGs generated in-repo from `public/icons/icon.svg` with ImageMagick (`magick -background none -density 384 public/icons/icon.svg -resize 512x512 public/icons/icon-512.png`, same for 192, 180 and the maskable 512). The art wave replaces them.

## Steps

- [x] Failing unit tests: `tests/unit/install-rules.test.ts`, `tests/unit/install-capture.test.ts`, `tests/unit/my-bowls.test.tsx`, `tests/unit/my-page.test.tsx`, `tests/unit/web-manifest.test.ts`.
- [x] Failing e2e: `tests/e2e/my-bowls-corrupt.spec.ts` (Review Focus 2), `tests/e2e/my-bowls.spec.ts` (rebuild, remove and undo, install card).
- [x] `src/install/{capture,rules,ios,index}.ts`; import in `src/main.tsx`.
- [x] `src/components/MyBowls/` (list, thumbnail, row menu, empty state).
- [x] `src/components/InstallCard/` (card and the iPhone sheet).
- [x] `src/pages/My.tsx` (keeps `page-my`, About link at the bottom, ToastHost).
- [x] Manifest, icons, `index.html` theme-color and apple-touch-icon.
- [x] Fixtures w11, w11-empty, n01; baselines from `visual-baselines.yml`.
- [x] `npm run verify`, `npm run test:e2e`, UI check at 375 / 768 / 1280.
