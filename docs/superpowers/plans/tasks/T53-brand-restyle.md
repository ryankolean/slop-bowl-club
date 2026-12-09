# T53: restyle to the approved brand guide (SUMMIT-546)

Source: `docs/brand/brand-guidelines.md` sections 2, 4, 5, 9, 10, 11 and 13 item 2. Scope and edit scopes: the T53 row in the plan's Wave 7.

- [x] Plan row (Wave 7) in the first commit.
- [x] Fonts: M PLUS Rounded 1c Latin WOFF2 (400, 500, 700, 800, 900) in `public/fonts/`, registered with the FontFace API by `src/styles/fonts.ts` (`swap`; after the first load settles; fixture builds at once), no preloads; `--f-display` and `--f-body` set in `tokens.css` and `tokens.ts` (fixtures contract test keeps them equal).
- [x] Favicon and app icons from the brand mark; header shows the horizontal lockup (the mark under 360 px), the name kept as hidden text for the h1.
- [x] Loading mark component, used only outside the builder (the feed's Load more).
- [x] Components per section 5: weights (900 display, 800 titles and card names, 700 labels), secondary buttons on card with a 1.5 px ink-2 border at 30%, tags 700 at `--t-2`, meter track at 10% with card-white crossed ticks, 2 px selected ring, sentence case, no italics, the mark on about and archetype section heads.
- [x] Share card, OG and video end card per section 9: Black name, "approx." after the numbers, lockup bottom-left and the full URL bottom-right; story centered; the end card on ink with the reversed stacked lockup; the default OG heads its column with the stacked lockup and "Build your slop."; the Node renders use the brand face as TTF.
- [x] Copy per section 11 ("Bowl's full, chef.").
- [x] `docs/factory/open-decisions.md`: D9, D10, D-ImageGen.
- [x] Lighthouse (after merging main with T55): the lockup SVGs moved out of the card bundle (fetched when a card renders), the header fetches one logo file, the font subset trimmed to about 13 KB a weight and no font preloads. Local lhci: /build 0.93, /s/ 0.91, as on main. CI still scored /s/ 0.85: the faces, requested at the highest priority in the frame that paints the bowl, added about 450 ms to the simulated LCP. Moving them out of CSS into the deferred loader: local lhci / 0.97, /build 0.95, /s/ 0.94, /about 0.99, /my 0.98, /bowls 0.99.
- [ ] `npm run verify`, e2e, visual baselines regenerated in CI, UI checked at 375 / 768 / 1280.
