# T51: `/b/` page, spoons, publish button (SUMMIT-505)

Branch `t51-m2-published`. Contracts: [C9](../../../factory/contracts.md) (`RevealProps.onPublish`, routes, fixtures), [C11](../../../factory/contracts.md#c11-http-api-worker-env-and-storage-task-t12) (`PublishBody`, `PublishRes`, `FeedItem`, `RateBody`, `ApiError`). Spec: Community (M2) (Publish, Rate, Build this bowl, Identity and abuse), Sharing (Link previews), API (Worker), Focus management, Screen readers, Reduced motion. Wireframe: W16.

**Goal:** the published bowl page at `/b/:id` with 1 to 5 spoons, the Reveal's "Post to the Slop Feed" action, and the Worker's share meta for `/b/:id`.

**Done when:** fixture w16 matches the spec and wireframe (baselines at 375, 768, 1280; no horizontal scroll at 375; no console errors); publish from the Reveal navigates to `/b/<id>`; a spoons rating posts and shows the result, works by keyboard and screen reader and respects reduced motion; `/b/<id>` serves the bowl's OG and meta.

**Owns:** `src/pages/Published.tsx`, `src/components/Spoons/`, `worker/m2/published-meta.ts`. Edit scope (M1 merged): `src/pages/Build.tsx` (pass the Reveal's `onPublish` only). Amended in this PR's first commit (Ownership rules, rule 5; owners merged): `tests/worker/router.test.ts` (T31; drop only `GET /b/abc123` from the 501 list); new `src/pages/Published.module.css` (the page's co-located styles).

## Steps

- [x] **Step 1:** baseline `npm run verify` on the untouched branch (green).
- [x] **Step 2:** failing tests first:
  - `tests/worker/published-meta.test.ts`: a published id gets the bowl's name, ingredients, macros, allergens and its rating in the OG tags, the image at `/img/v<ART_VERSION>/<code>.jpg`, and noindex; an unknown, malformed or hostile id gets the default tags, 200, and no reflected input; a bowl with no votes says so; a missing table still serves the shell.
  - `tests/unit/community.test.ts`: the anonymous id is made once and reused; publish posts `{ code, turnstile }` with the `publish` token bound to the code; rate posts `{ stars, turnstile }` with the `rate` token bound to the bowl id and `X-Anon-Id`; responses are validated at the boundary (a malformed body is an error, never a crash); no token means no request.
  - `tests/unit/spoons.test.tsx`: five labelled buttons in a named group, the caller's stars pressed, a tap rates, the status line is a polite live region, a failed rating restores the earlier stars, keyboard activation works.
  - `tests/unit/published-page.test.tsx`: loading, not found, and a loaded bowl (name, macros, tags, average, spoons, Build this bowl, share actions, recipe); Build this bowl loads the bowl on the Reveal with the replay.
  - `tests/e2e/published.spec.ts`: publish from the Reveal lands on `/b/<id>`, rating updates the average, against C11 stand-ins (the e2e Worker has no migrated D1 tables).
  - `tests/worker/router.test.ts`: `/b/:id` leaves the 501 list.
- [x] **Step 3:** `src/components/Spoons/` (client API and the Spoons control).
- [x] **Step 4:** `src/pages/Published.tsx` and fixtures `src/dev/fixtures/w16.ts` (375), `w16-tablet.ts` (768) and `w16-desktop.ts` (1280).
- [x] **Step 5:** `worker/m2/published-meta.ts` (stub flag deleted).
- [x] **Step 6:** `src/pages/Build.tsx`: pass `onPublish`.
- [ ] **Step 7:** `npm run verify`, e2e, preview at 375 / 768 / 1280, baselines from CI, PR with evidence.

## Decisions

- **Client API lives in `src/components/Spoons/community.ts`**, so the feed (T52) can reuse the rating call and the control together without a new shared module. `src/` never imports `worker/`: `BowlRes` and `RateRes` are rebuilt locally from the contract `FeedItem` and every response is validated before use.
- **Anonymous id:** made on first need with `crypto.randomUUID()`, kept under `STORAGE_KEYS.local.anonId` through the storage adapter, sent only in `X-Anon-Id`.
- **Turnstile:** `getTurnstileToken("publish", code)` and `getTurnstileToken("rate", id)`. Local and CI bundles carry no site key, so outside a production build the client sends Cloudflare's dummy test token, which the Worker's always-pass test secret accepts; a production build without a key gets no token and fails closed.
- **Build this bowl** loads the bowl on the Reveal as a shared bowl and marks it for the same replay My bowls' Rebuild gets.
- **Share actions** on the page reuse the M1 share matrix (image card, share sheet fallback); Share link shares the `/b/<id>` URL.
- **Meta:** `/b/<id>` reuses T32's rewriter (noindex, escaped values). One D1 read; any failure keeps the default tags so the page always loads.
- **Fixture w16** primes the page's bowl cache in its own module (the w11 pattern), so the fixture makes no API call.
