# T42: About page and removal issue template (SUMMIT-498)

Branch `t42-about`. Contract: [C9](../../../factory/contracts.md#c9-ui-component-props-and-fixtures-task-t11) route table (`/about` maps to `src/pages/About.tsx`; the router picks the module up on its own, so `src/router.ts` is not touched).

**Goal:** the `/about` page and `.github/ISSUE_TEMPLATE/removal.yml`.

**Done when:** the content checklist from the spec's Operations section (About page) is met:

1. what is stored: the anonymous id in localStorage and its server-side HMAC, ratings, published bowls, cached images, the other localStorage contents;
2. Turnstile's role;
3. no cookies and no accounts (the localStorage id is disclosed as browser storage);
4. retention;
5. how to request removal, through a GitHub issue template on the public repo, with no email address published;
6. nutrition and allergen data are approximate;
7. the allergen legend;
8. credits.

## Steps

- [x] **Step 1:** baseline `npm run verify` on the untouched branch (green).
- [x] **Step 2:** failing tests first, `tests/unit/about-page.test.tsx`:
  - each checklist item renders in its own section, with the spec's facts (every localStorage key's purpose, the HMAC, the 48 h rate-limit rows, Turnstile, no cookies);
  - the removal link opens `removal.yml` on the public repo and the page shows no email address;
  - the legend lists all nine tags plus "No major allergens";
  - credits render one line per entry of the generated `src/art/credits.json`, plus the sounds;
  - `/about` through `App` mounts the real page, not the T21 stub;
  - no em dashes in the page text or the issue template;
  - `removal.yml` is a GitHub issue form (name, description, title, body) that asks for the link and has no email field.
- [x] **Step 3:** `src/pages/About.tsx` and `src/pages/About.module.css` (tokens only).
- [x] **Step 4:** `.github/ISSUE_TEMPLATE/removal.yml`.
- [x] **Step 5:** fixture `src/dev/fixtures/about.ts` (375 x 812) for the visual suite.
- [x] **Step 6:** `npm run verify`; preview at 375, 768 and 1280: no horizontal scroll at 375, no console errors.
- [x] **Step 7:** push, `npm run test:visual:update`, open the PR with evidence.

## Decisions

- **Legend inline, not in a sheet:** the Legend component is a sheet or popover; on `/about` the same rows (`ALLERGEN_INFO`, `NO_ALLERGENS`, `AllergenTag`) render inline so the page reads top to bottom.
- **Credits from `credits.json`:** the generated file is the single source (C6), so kit tasks update the page with no edit here. Sounds come from `SOUND_CREDITS`.
- **No `removal` label:** `.github/labels.yml` is not T42's file, so the form sets a `[Removal]` title prefix instead of a label. The owner can add a label later.
- **M2 wording:** ratings and published bowls are M2 features; the page describes them as "when the feed is live" so it stays true before and after M2.
