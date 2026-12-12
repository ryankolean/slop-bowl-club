# T57: Brand guide art catalog (SUMMIT-551)

Goal: the brand guide shows every kit the site ships, and records what runs 1 to 3 taught.

- [x] Add the T57 index and Owns rows to the plan (first commit).
- [x] `docs/brand/tools/catalog.mjs`: reads `src/data` and `src/art/kits/*/kit.json`, rewrites the Art catalog between the `catalog:gallery` markers in `examples/index.html`. Images are linked from `src/art/kits/`, never copied; an item without a kit shows as a placeholder.
- [x] Examples page: Art catalog section, markers and CSS (two-image tiles, dashed placeholder tile).
- [x] Guide: drop the vector stand-in note, list Example art and Art catalog under Examples, run plan in past tense with results, Lessons from the runs, Art catalog section, version 1.6.
- [x] Brand hub: `brand-hub.json` and `brand-hub/index.html` imagery summary points at the catalog; version 1.6.
- [x] Verify: catalog loads with no broken images at 1280; no horizontal scroll at 375; `npm run verify` green.
