# T41: Archetype pages and sitemap (SUMMIT-497)

Branch `t41-archetype-pages`. Contracts: C2 (`ARCHETYPES`), C9 (`/bowls/:slug` maps to `src/pages/Archetype.tsx`; the router picks the module up on its own). Spec: Goals 18, Security and abuse (archetype pages are the indexable content), Tech stack (assets binding), W13.

**Done when:** 12 static pages with recipe HTML and OG; the landing's `/bowls/<slug>` links (T38) resolve; keeps `data-testid="page-archetype"`; fixture w13.

**Owns:** `scripts/postbuild.d/10-prerender.mjs`, `scripts/postbuild.d/20-sitemap.mjs`, `src/pages/Archetype.tsx`, new `src/pages/Archetype.module.css` (amended in this PR's first commit), new `public/robots.txt`.

## Decisions

- Pages are written as `dist/bowls/<slug>.html`, not `<slug>/index.html`. Under `html_handling: "auto-trailing-slash"` a `.html` file is served at `/bowls/<slug>` with a 200, the URL the landing and the sitemap use; a folder index redirects that URL to `/bowls/<slug>/` (checked with `wrangler dev`: `/bowls/taco` 200, `/bowls/taco/` and `/bowls/taco.html` 307 to `/bowls/taco`). The OG image sits at `dist/bowls/<slug>/og.jpg` as the plan says.
- The prerender loads the pure data and lib modules through Vite's module runner (as `scripts/render/load.mjs` does) and writes plain semantic HTML into `#root`. The React page replaces it on load. A unit test keeps the shared explainer copy equal in both.
- The no-JS "Build this bowl" link is the bowl's `/s/<code>` share link (`rel="nofollow"`), which opens the builder with that bowl; the app's button loads the bowl and lands on the Reveal after the replay.
- `public/robots.txt` names `/sitemap.xml`; `20-sitemap.mjs` rewrites that line with the build's `VITE_SITE_ORIGIN` (never hard-coded, contracts C1).
- The bowl picture reuses My bowls' flat `BowlThumb` (read only), which matches W13 and costs a handful of nodes.

## Steps

- [x] **Step 1:** baseline `npm run verify` on the untouched branch (green).
- [x] **Step 2:** plan amendment commit: `src/pages/Archetype.module.css` on T41's Owns row.
- [x] **Step 3:** failing tests: `tests/unit/archetype-page.test.tsx` (each of the 12 pages shows name, blurb, macros, grams and sauce; tags and legend link; Build this bowl lands on the Reveal; More bowls; unknown slug) and `tests/unit/prerender-postbuild.test.ts` (12 pages, recipe HTML, own meta and canonical, absolute OG image, JSON-LD, OG JPEGs, sitemap URLs, robots Sitemap line, loud failures).
- [x] **Step 4:** `src/pages/Archetype.tsx` and `Archetype.module.css` (tokens only).
- [x] **Step 5:** `scripts/postbuild.d/10-prerender.mjs`, `20-sitemap.mjs`, `public/robots.txt`.
- [x] **Step 6:** fixture `src/dev/fixtures/w13.ts`; e2e `tests/e2e/archetype.spec.ts` (every landing link resolves, Build this bowl, More bowls and Back).
- [x] **Step 7:** `npm run verify`, `npm run test:e2e`, UI at 375 / 768 / 1280 with no horizontal scroll at 375 and no console errors.
- [ ] **Step 8:** w13 baseline through `npm run test:visual:update` on the pushed branch, `visual-change` label.
