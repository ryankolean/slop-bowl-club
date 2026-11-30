# Slop Bowl Club: design

Date: 2026-11-30
Status: approved 2026-11-30 (after 4 review rounds: consistency, builder readiness, experience, security/ops)

## Intent

A playful "build your slop bowl" website. Slop bowls are the viral TikTok one-bowl meal: a carb base, a protein, vegetables, and a generous sauce. The site turns building one into a toy: every pick animates into an illustrated bowl, the sauce is built from its own sub-ingredients, and the finished bowl is shareable on social media. People can publish bowls and rate each other's.

Why: a fun, viral-leaning side project. The owner wants to practice frontend development and build polished motion with GSAP, use the site personally for meal prep, then put it in a portfolio. No revenue goal, no accounts.

Success looks like:
- Building a bowl feels like playing, not filling in a form.
- The motion is smooth on a mid-range phone and is the thing people remark on.
- A finished bowl can be shared in two taps (link + image or video) and the link rebuilds the exact bowl.
- The repo and live site are portfolio-ready: clean code, readable README, fast load.

## Goals

M1 unless marked M2.

1. Four-step builder: Base, Protein, Veggies, Sauce, then a Reveal screen.
2. Chipotle-style ingredient view: each step shows a grid of ingredient cards, each with its own illustration, name, macros for the selected portion, and allergen tags.
3. Illustrated top-down SVG bowl that every pick animates into, choreographed with GSAP.
4. Sauce builder: sauce is composed from components (base, heat, acid, sweet, aromatics). Matching combos are recognized and named ("Spicy mayo"). Presets let a user start from a known sauce and tweak.
5. Reveal: generated bowl name, recipe with grams, sauce recipe with amounts, full macros, diet badge, allergen tags, and actions (see Reveal).
6. Share: link that encodes the bowl, image cards (story 1080x1920, square 1080x1080), Web Share API on mobile, per-bowl link previews.
7. "Surprise me": builds a random valid bowl or one of the archetypes, with the replay animation.
8. Diet and allergen support (see Diet and allergens).
9. My bowls: finished bowls can be saved to a "My bowls" list in localStorage (name, date, share code) and rebuilt in one tap. No account. An entry whose code no longer decodes shows greyed out with "Can't rebuild this one" and a remove button.
9a. Persistence: the in-progress bowl is mirrored to sessionStorage, so a reload mid-build restores it; a new tab starts fresh. All storage access goes through a wrapper that falls back to memory when storage throws (private mode).
10. Landing moment: on first load the hero bowl builds itself (a random archetype, about 3 s, skippable) under the headline, with actions "Build your slop" and "Surprise me". The headline and buttons render first (they are the LCP element); the animation starts after first paint. Under reduced motion the hero shows the finished bowl. A returning visitor with saved bowls also sees "My bowls".
11. Portions: each base, protein and veg card has Light / Regular / Extra (0.5x / 1x / 1.5x), Chipotle style. Portion changes the pile size in the bowl (piece count and mound scale) and the macros, and is encoded in the share code.
12. Live protein meter: a bar under the bowl fills with total protein grams as picks are made (tick marks at 20 / 30 / 40 g), with kcal, carbs and fat as small counters beside it. Numbers count up with a GSAP tween.
13. Full macros: kcal, protein, carbs, fat, fiber for every bowl, computed from per-100 g data for ingredients and per-amount data for sauce components, scaled by portion and servings. Reveal shows a macro panel (stacked calorie-split bar for protein / carbs / fat, then grams per macro). Ingredient cards, share images, the video end card, archetype pages, and (M2) published bowl pages and feed cards show kcal / P / C / F. All labeled approximate. Source: USDA FoodData Central (cooked weights), cited per item in `src/data`.
14. Sound and haptics: short plop, thud, rustle, squelch and drizzle sounds per form via the Web Audio API; `navigator.vibrate(10)` on pick where supported. Defaults and the mute toggle are in Interaction details. Sounds are synthesized or CC0, licenses in `docs/credits.md`.
15. Limit feedback: trying to exceed a step's max (a 5th veg, a 3rd protein) wobbles the bowl, flashes the wedges, and shows a short toast ("Bowl's full, chef"). Cards never go silently disabled.
16. Meal prep mode: on the Reveal, a servings stepper (1 to 7) scales every gram, sauce amount and macro total, and a "Grocery list" view rolls the bowl into a shopping list (grouped Produce, Protein, Pantry) with copy-to-clipboard. Servings is not part of the share code.
17. Video export: "Save video" renders the build animation as a vertical 1080x1920, about 6 s clip ending on a card with name, macros, allergen tags and site URL (see Video export). Last M1 item, after its spike.
18. Archetype pages: the 12 archetypes are prerendered at build time as static pages (`/bowls/<slug>`) with the recipe as HTML, metadata, OG image, and "Build this bowl". For search ("slop bowl recipe") and portfolio content. Linked from the landing page and `sitemap.xml`.
19. (M2) Community: publish a bowl, rate others' bowls 1 to 5 "spoons", browse a feed filtered by protein family, diet and allergens, per-family leaderboards.

## Milestones

- **M1: Builder.** Goals 1 to 18. Infrastructure introduced in M1: Worker (static assets, `/s/` share meta, image cache API), R2 (or the D1 blob fallback) for bowl images, D1 for the analytics `events` table, Turnstile for image uploads.
- **M2: Community.** Goal 19: publish, `/b/<id>` pages, feed, ratings, leaderboards, the `bowls` and `ratings` tables.

M1 is usable and shareable on its own. M2 builds on the M1 codec, catalog, art and Worker.

## Non-goals

- Accounts or sign-in. Identity is an anonymous per-browser id.
- Any user-written text (names, comments, captions). Bowl names are generated, so there is nothing to moderate.
- Physics simulation or 3D (considered, rejected; see Approaches).
- Ordering, prices, store locations.
- Precise nutrition or allergen guarantees. Both are labeled approximate.
- Server-rendered images. They exceed the Workers free plan's 10 ms CPU limit. Per-bowl images are rendered in the browser and cached (see Sharing).
- Pre-rendering every combination: about 8 million unordered combinations before portions, order and sauces (36 base options x 153 protein options x 1,471 veg options), and custom sauces make it effectively unbounded.
- Strong anti-cheat. A determined person can clear storage and vote again; acceptable for a fun site.

## Anti-goals (failure even if it technically works)

- Animations that block input. Tapping fast must never feel laggy.
- Janky on phones (dropped frames, layout shift, horizontal scroll at 375 px).
- Feels like a checkout form.
- A share link that opens to a different or broken bowl.
- Motion that ignores `prefers-reduced-motion`.

## Constraints

- Cloudflare Workers free plan: one Worker serving static assets plus a small API, D1, R2, Turnstile. 100k Worker invocations per day (static asset requests that do not run the Worker are free and unmetered); 10 ms CPU per request; D1 free limits (5M rows read, 100k rows written per day, 500 MB per database); R2 free tier (10 GB, 1M writes and 10M reads per month). Hard caps in the design keep usage inside the free tiers (see Security and abuse), so the R2 card on file is never charged.
- Public GitHub repo `ryankolean/slop-bowl-club`, local clone at `~/slop-bowl-club`.
- No paid tools or services. GSAP and all its plugins are free (since 2025).
- Hosted on the `workers.dev` subdomain until the owner picks a custom domain.
- No image assets to source: all illustrations are SVG built in code.
- Mobile first. Must pass the owner's UI checks at 375 / 768 / 1280.

## Approaches considered

Rendering:

| Approach | Summary | Trade-off |
|---|---|---|
| **A. Illustrated 2D, GSAP-choreographed (chosen)** | Top-down SVG bowl, each ingredient form has a scripted entrance (pour, drop, fan, drizzle). | Most GSAP practice and art-direction control. Polished, less chaotic. |
| B. 2D physics (Matter.js canvas) | Pieces tumble and pile; sauce as metaball droplets. | Unique every time, but harder to make pretty and keep smooth on mobile. Less GSAP. |
| C. 3D (React Three Fiber + Rapier) | Rotatable 3D bowl with physics. | Highest ceiling but needs about 80 3D models, heavy on phones, longest build. |

The owner picked A.

Ratings: the owner chose community ratings (people rate each other's bowls) over an automatic protein score.

Backend:

| Approach | Summary | Trade-off |
|---|---|---|
| **Cloudflare Worker + D1 + Turnstile, anonymous (chosen)** | One Worker serves the site and API; anonymous browser id; Turnstile on writes. | Free, no sign-in friction, dynamic share meta via HTMLRewriter. Weak against determined repeat voting. |
| Supabase + sign-in, front end on GitHub Pages | Postgres with row-level security and real accounts. | Stronger identity and cross-device bowls, but sign-in friction for a viral toy, free tier pauses when idle, no edge meta rewriting. |

The owner picked Cloudflare + D1.

Link preview images: pre-rendering every combination was rejected (too many). The owner's alternative, render each unique bowl once in the browser and cache it, was adopted.

## Wireframes

Low-fidelity wireframes for every M1 screen plus the two M2 screens live in [docs/wireframes/](../../wireframes/README.md): the flow diagram, a screen index mapped to sections of this doc, the HTML source and 2x PNG renders. Sections below link the screens they describe. Where a wireframe and this doc disagree, this doc wins and the wireframe gets fixed.

| # | Screen | Route |
|---|---|---|
| [W01](../../wireframes/png/w01.png) | Landing | `/` |
| [W02](../../wireframes/png/w02.png) | Builder: Base step, first visit | `/build` |
| [W03](../../wireframes/png/w03.png) | Protein picked, portion set | `/build` |
| [W04](../../wireframes/png/w04.png) | Filters sheet | `/build` |
| [W05](../../wireframes/png/w05.png) | Veggies: limit reached | `/build` |
| [W06](../../wireframes/png/w06.png) | Sauce station | `/build` |
| [W07](../../wireframes/png/w07.png) | Reveal (top) | `/build` |
| [W08](../../wireframes/png/w08.png) | Reveal (scrolled): recipe, macros, grocery list | `/build` |
| [W09](../../wireframes/png/w09.png) | Share outputs (story, square, link preview, video) | n/a |
| [W10](../../wireframes/png/w10.png) | Shared link arrival + invalid code | `/s/:code` |
| [W11](../../wireframes/png/w11.png) | My bowls + empty state | `/my` |
| [W12](../../wireframes/png/w12.png) | Allergen legend | sheet |
| [W13](../../wireframes/png/w13.png) | Archetype page | `/bowls/:slug` |
| [W14](../../wireframes/png/w14.png) | Desktop builder (1280) | `/build` |
| [W15](../../wireframes/png/w15.png) | Feed (M2) | `/feed` |
| [W16](../../wireframes/png/w16.png) | Published bowl with spoons (M2) | `/b/:id` |

Main path: W01 Landing, W02 to W05 builder steps (W04 filters and W12 legend as side sheets), W06 sauce, W07/W08 Reveal, then W09 share, W11 save or Remix back to W02. A shared link lands on W10; an archetype card goes W13 then into the builder prefilled.

## Experience

### Layout

Wireframes: [W01](../../wireframes/png/w01.png), [W02](../../wireframes/png/w02.png), [W14](../../wireframes/png/w14.png).

Mobile (375): bowl pinned at the top (about 40%, shrinking to about 28% after the first pick; see Interaction details) with the protein meter under it, step tabs, a Filters button, then the card grid scrolls below (2 columns). Desktop (1280): bowl and meter on the left half, sticky; step tabs, filter bar and a 3 to 4 column card grid on the right. Header: logo, My bowls, mute toggle. Footer: About link.

```
mobile                      desktop
+------------------+        +------------------+------------------+
|   (  BOWL  )     |        |                  | Base Prot Veg Sau|
| [protein meter]  |        |    (  BOWL  )    | [filter chips]   |
| Base Prot Veg Sau|        |                  | [card][card][card|
| [filter chips]   |        |  [protein meter] | [card][card][card|
| [card] [card]    |        |                  |       Next ->    |
|   Next ->        |        +------------------+------------------+
+------------------+
```

### Steps and selection rules

Wireframes: [W02](../../wireframes/png/w02.png), [W03](../../wireframes/png/w03.png), [W05](../../wireframes/png/w05.png).

| Step | Rule |
|---|---|
| Base | 1, or 2 for "half and half" (Chipotle style). |
| Protein | 1 or 2. |
| Veggies | 0 to 4. |
| Sauce | 1 or 2 sauces, each built in the sauce station. |

Tabs jump to any step at any time; the bowl updates live. Next is disabled until the step's minimum is met (Base 1, Protein 1, Veggies 0, Sauce 1). Reveal unlocks once all minimums are met. "Edit bowl" on the Reveal returns to the tabs; the Reveal recomputes on return. Deselecting animates the item out.

### Bowl composition (top-down)

- Base fills the bowl floor as a mound. Two bases split the floor in halves.
- Each protein and each veg gets its own wedge around the bowl, poke-bowl style: max 6 (2 protein + 4 veg). Fixed clockwise order: proteins first, then veggies, each in pick order. Wedges re-flow with GSAP Flip when one is added or removed.
- Sauce 1 drizzles on one diagonal; sauce 2 on the opposite diagonal. A `dollop`-style sauce pools in the center instead. Sauce 2 draws over sauce 1.

### Animation choreography (by ingredient form)

Each ingredient has a `form`. Each form has an entrance; the exit is the entrance reversed at 1.5x speed, ending in a fade. Bases with a non-grain form fill the floor as a pile of their pieces instead of a mound.

| Form | Catalog items | Entrance |
|---|---|---|
| grain | jasmine, brown and sushi rice, quinoa, couscous, lentils | grains stagger-fall from above, mound scales up with squash and settle |
| chunk | crispy potatoes, sweet potato, chicken breast, chicken thigh, ground beef, ground turkey, tofu, seitan, paneer, shrimp, tuna, pico de gallo | 6 to 10 pieces drop into the wedge with rotation, slight bounce |
| slice | steak, pork sausage, salmon, tempeh, eggs (halved), cucumber, avocado, snap peas, fajita peppers and onion | slices fan out in an arc |
| shred | rice noodles, carrot, red cabbage, romaine, pickled red onion, kimchi | strands flutter down |
| round | black beans, chickpeas, cherry tomato, corn, edamame | pieces roll in and settle |
| floret | broccoli | pop in with overshoot scale |

Portion scales piece count (Light 0.5x, Extra 1.5x, rounded, min 3) and mound height.

Sauce: DrawSVG reveals the drizzle (a stroke path with round caps and joins, since DrawSVG only animates strokes) from a squeeze bottle that swoops across the bowl; a dollop drops from a spoon and spreads. A light SVG goo filter (blur plus alpha threshold) makes on-screen sauce look liquid; it applies to the static sauce layer only after the draw finishes (faded in), never during the animation, and is skipped on low-end devices (`navigator.hardwareConcurrency <= 4` or a measured frame drop).

Node budget: about 400 SVG nodes in the bowl. A grain base is one textured mound path plus about 20 surface grains; each wedge holds at most 10 pieces at Extra. The art and motion spike (first build task) measures this, GSAP Flip on the SVG wedges, and the goo filter on a mid-range phone, and adjusts.

Global motion rules:
- Every entrance is a GSAP timeline kept in a registry by ingredient id, so the exit can reverse or kill it if the user deselects mid-animation.
- Rapid taps: if an entrance is still running when the next starts, the earlier one jumps to 90% progress.
- Replay (shared link, Surprise me, landing): one master timeline, seekable, capped at about 4 s (per-item durations compress to fit). "Skip" and tap-anywhere jump to the end.
- Idle detail: a faint steam wisp loop above the bowl.
- `prefers-reduced-motion`: entrances become a 150 ms fade; full coverage in Interaction details.
- Screen readers: an `aria-live="polite"` region announces each change ("Added jasmine rice, regular"). The bowl has a text summary of its contents. Sauce color is never the only signal; sauce name and components are always shown as text.

### Sauce station

Wireframes: [W06](../../wireframes/png/w06.png).

The Sauce step opens a sauce station: a cup in the center, five slots around it, presets in a row above.

| Slot | Picks | Examples |
|---|---|---|
| Base | exactly 1 | mayo, Kewpie, Greek yogurt, sour cream, tahini, peanut butter, olive oil, soy sauce, honey, salsa verde |
| Heat | 0 to 2 | sriracha, gochujang, chipotle in adobo, chili crisp, Frank's, chili flakes |
| Acid | 0 to 2 | lime, lemon, rice vinegar, apple cider vinegar, pickle brine |
| Sweet | 0 to 1 | honey, brown sugar, maple, orange juice, ketchup |
| Aromatics | 0 to 3 | garlic, ginger, dill, cilantro, scallion, sesame oil, cumin, smoked paprika, mirin |

About 40 components in total. A component belongs to exactly one slot (honey appears as two components: "honey" base and "honey" sweet).

Each pick pours into the cup; the liquid color updates as a weighted mix of the components' colors, with a swirl. The sauce's style (`drizzle` or `dollop`) comes from its base component, so custom sauces always have one.

Name recognition: each preset is a set of components. A sauce matches a preset when all preset components are present with at most one extra. Tie-break: most matched components, then fewest extras, then catalog order. No match gives a generated name from base + dominant flavor ("Garlic-lime yogurt sauce"). Each sauce is named independently.

Presets (20): spicy mayo, gochujang mayo, yum yum, chipotle mayo, garlic aioli, chipotle crema, tzatziki, yogurt ranch, buffalo ranch, lemon tahini, peanut sauce, teriyaki, gochujang glaze, honey garlic, sesame ginger, orange glaze, hot honey, chili crisp lime, cilantro lime, salsa verde. Picking a preset fills the slots; the user can then tweak.

"Add to bowl" confirms the sauce and triggers the drizzle or dollop. A second sauce can then be built.

### Reveal

Wireframes: [W07](../../wireframes/png/w07.png), [W08](../../wireframes/png/w08.png).

(Action grouping and focus: see Interaction details.) The bowl scales up and rotates slightly, a generated bowl name types in ("The Gochujang Goblin", "Hot Honey Hustle"), then the recipe card slides up:

- Ingredients with grams (see Portions and grams).
- Each sauce's recipe with amounts.
- Macro panel (goal 13).
- Diet badge and allergen tags with the legend button.
- Servings stepper and Grocery list (goal 16).
- Actions: Share image, Share link, Download image (square or story), Save video, Save to My bowls, Edit bowl, Start over, Surprise me. (M2) Post to the Slop Feed.

The name generator uses word lists keyed to dominant flavor (sauce heat, sweetness, cuisine of sauce 1 and the first protein) plus slop-flavored nouns (Goblin, Gremlin, Hustle, Situation, Slop). Deterministic from the bowl code, so a shared link shows the same name. Word lists are reviewed so no combination reads as offensive.

### Portions and grams

Wireframes: [W03](../../wireframes/png/w03.png), [W08](../../wireframes/png/w08.png).

Category totals at Regular: base 150 g, protein 130 g, veg 120 g, 40 g per sauce. Each category total is split equally across its picks, then each pick is scaled by its portion multiplier (Light 0.5, Regular 1, Extra 1.5). Example: two bases, one Extra: 75 g x 1.5 = 113 g and 75 g. Sauces are not portioned in v1.

Sauce recipes: each component has a default `amount` and `unit` plus its `grams`. The sauce's components are scaled together so they total 40 g; displayed amounts are rounded to kitchen-friendly fractions (1/4 tsp, 1/2 tbsp, 1/4 cup steps). Servings multiplies everything.

### Diet and allergens

Wireframes: [W04](../../wireframes/png/w04.png), [W12](../../wireframes/png/w12.png).

- Every ingredient and sauce component has `diet` (`vegan`, `vegetarian`, `omni`) and `allergens`. A bowl's diet is the least permissive of its parts; its allergens are the union.
- Plant proteins are first-class: tofu, tempeh, seitan, black beans, chickpeas, lentils; vegetarian adds eggs and paneer.
- Allergens: Peanut, Tree nut, Sesame, Soy, Gluten, Dairy, Egg, Fish, Shellfish. Data notes "check labels" (store soy sauce usually contains wheat; Kewpie contains egg).
- **Tags:** each allergen has a fixed tag: custom SVG icon, short label, color. Color is never the only signal; in compact spots the tag shows the icon with the label as accessible name and tooltip. A bowl with none shows "No major allergens".
- **Where tags appear:** ingredient and sauce-component cards, the Reveal (next to the share actions), share images and story cards, the video end card, archetype pages; (M2) published bowl pages and feed cards.
- **Legend:** a "What do these mean?" button beside every tag row opens a popover listing all 9 tags with a one-line description. The legend is also on `/about`. Share images include a compact legend strip under the tags so the image stands alone.
- **Filter bar (builder):** diet chips (All, Vegan, Vegetarian) and "Free of" allergen chips (one per allergen; "Free of gluten" doubles as gluten-free). Active filters hide cards that contain the excluded items, sauce components and presets included. Filters are saved in localStorage.
  - An item already in the bowl that a new filter excludes stays in the bowl; its wedge and the allergen row show a warning ("Contains sesame, which you filtered out") with a one-tap remove.
  - Surprise me and the archetype picker respect active filters; if no archetype fits, Surprise me builds a random valid bowl from the filtered catalog.
  - If filters leave a step with no options (for example no sauce base), the grid shows "Nothing fits your filters" with a "Clear filters" button.
- (M2) **Feed filter:** the same chips filter the feed (combinable, AND). Tapping a tag on any bowl or card opens the feed filtered to bowls free of that allergen. In M1, tapping a tag opens the legend.
- In M1, allergens and diet are derived in the browser by the shared catalog module; in M2 the server derives them from the bowl code and stores an allergen bitmask.

## Interaction details

### Navigation and history

- Routes: `/` landing, `/build` builder (steps are in history state, not the path), `/s/:code` shared bowl, `/bowls/:slug` archetype, `/about`, `/my`. The logo always goes to `/`.
- Step changes use `replaceState`. Opening the sauce sheet and opening the Reveal use `pushState`, so phone Back closes the sauce sheet first, then returns from Reveal to the builder, then leaves the builder. On `/s/:code`, Back from the Reveal goes to the landing.
- Start over shows an "Undo" toast for 5 s instead of a confirm dialog.

### Mobile layout (375)

- Use `100dvh` and safe-area insets. Before the first pick the bowl takes about 40% of the viewport; after the first pick it shrinks to about 28% (animated) and grows back on the Reveal.
- Filter chips collapse behind one "Filters" button with a count badge, opening a bottom sheet.
- The sauce station is a bottom sheet: cup pinned at the top, presets row, then slot tabs (Base, Heat, Acid, Sweet, Aromatics), then a chip grid for the active slot.
- Next / Add to bowl live in a sticky thumb-zone bar with `env(safe-area-inset-bottom)` padding. Toasts appear above that bar.
- Touch targets are at least 44 px; at least 8 px between a card's body and its portion control.
- The legend opens as a bottom sheet on mobile and a popover on desktop. The Reveal recipe card has its own scroll container; the bowl stays pinned. No smooth-scroll library.

### Cards and portions

Wireframes: [W03](../../wireframes/png/w03.png).

- Tap a card body to select or deselect it. A selected card shows a check, and its bottom expands into a 3-segment portion control (Light / Regular / Extra), a radio group with arrow keys. Tapping a segment sets the portion; it never deselects.
- Portion change tweens the pile size (about 250 ms) and ticks the macros; the live region says "Chicken breast, extra, 195 g".

### Motion vocabulary

Reused everywhere, transform and opacity only:
- Press: scale 0.96, 80 ms, on every button and card.
- Swap: outgoing fade 100 ms, incoming stagger 30 ms (max 8 items staggered, the rest appear together). Used for step changes and filter changes; GSAP Flip for filter reflow only when 12 or fewer cards move.
- Toast: slide up 200 ms, 2 s hold, slide down.
- Error: the bowl wobble (limit) or a 3-shake on the control that failed.
- Signature beats, each under 600 ms with a sound from the same family: the meter "pop" when protein crosses 20 / 30 / 40 g; a "Named it!" stamp when a sauce matches a preset; the Reveal name slam.

### Interruptibility

Any navigation input (tab change, Next, Back, Reveal, Edit bowl) sets the running master timeline to progress 1 and proceeds. Reveal actions are interactive from the first frame; the name type-in and card slide are decorative and finish on tap. Tap-to-skip on the landing applies only to non-interactive areas, never to the buttons.

### Focus management

Step tabs are a `role="tablist"` (arrow keys) with the grid as the `tabpanel`. On step change, focus moves to the step heading (`tabindex="-1"`). The sauce sheet is a modal dialog on mobile (traps focus, returns it on close); after "Add to bowl", focus goes to "Add a second sauce" or Next. The Reveal focuses the bowl name. Edit bowl returns focus to the last active tab. Toasts and filter changes never move focus.

### Screen readers

- The bowl SVG is `role="img"` with a label rebuilt per change ("Bowl: jasmine rice, chicken breast extra, broccoli, spicy mayo").
- The protein meter is `role="meter"` with `aria-valuetext` ("32 grams protein, past the 30 gram mark"). Counting-up numbers are `aria-hidden` beside a stable text value.
- Live-region announcements are debounced (400 ms); rapid taps collapse into one summary.
- Preset recognition is announced ("Sauce recognized: spicy mayo").

### Allergen tag contrast

Tags are a neutral pill with dark text and the icon; the allergen color is only a left border or dot, so text contrast is at least 4.5:1 and the icon at least 3:1 on every background, including the share images. Compact tags are at least 24 px, and tapping one opens the legend (no hover-only tooltips).

### Sound

On by default, but audio starts only after the first user gesture. Where supported, `navigator.audioSession.type = "ambient"`, so iOS respects the silent switch. The mute toggle is 44 px, labeled "Sound on/off" with `aria-pressed`. Haptics follow the same toggle.

### Reduced motion (full coverage)

Fades only. Counters jump to their value, no type-in (the name just appears), no wobble (the toast still shows), no goo, no idle loop, replays jump to the end, hero shows the finished bowl. Video export is unaffected (it renders its own timeline).

### First visit

Wireframes: [W01](../../wireframes/png/w01.png), [W02](../../wireframes/png/w02.png).

- Step 1 shows a one-line prompt ("Pick a base. Watch it drop.") that fades after the first pick.
- If there is no input for about 4 s on step 1, the first card wiggles once (not under reduced motion).
- Visitors from a shared link: the Reveal is labeled "Someone's slop bowl" until they edit or save it, and the primary action is "Remix this bowl" (opens it in the builder), with "Build your own" beside it.

### Reveal action grouping

Wireframes: [W07](../../wireframes/png/w07.png).

Three rows, one primary: Share row (Share image as primary, Share link, Download, Save video); Keep row (Save to My bowls, (M2) Post to the Slop Feed); Bowl row (Edit bowl, Surprise me, Start over as a text link). Exception: on a shared bowl (`/s/`, not yet edited or saved), "Remix this bowl" is the primary and Share image becomes secondary.

### Empty, loading and error states

Wireframes: [W10](../../wireframes/png/w10.png), [W11](../../wireframes/png/w11.png).

- Share buttons show a short spinner if the image Blobs are not ready yet, then proceed.
- Web Share cancelled: nothing. Web Share or clipboard denied, export render failure, storage full: a toast with a short reason and Retry where it makes sense.
- Image upload and analytics failures are silent (logged to the console only).
- Fonts: text renders with a system fallback; the export render waits on `document.fonts.ready` (2 s timeout, then fallback font).
- My bowls empty state: one illustrated empty bowl, "Nothing yet", and "Build your slop".
- Offline: no service worker in v1. A failed navigation or API call shows a "You're offline" toast; the builder keeps working once loaded.

## Catalog

Wireframes: [W13](../../wireframes/png/w13.png).

v1 size (trimmed from research to keep illustration work bounded):

- Bases (8): jasmine rice, brown rice, sushi rice, crispy potatoes, sweet potato, quinoa, rice noodles, couscous.
- Proteins (17) in 7 families:
  - Poultry: chicken breast, chicken thigh, ground turkey.
  - Beef: ground beef, steak.
  - Pork: pork sausage.
  - Seafood: salmon, shrimp, tuna.
  - Soy & Seitan: tofu, tempeh, seitan.
  - Beans & Legumes: black beans, chickpeas, lentils.
  - Eggs & Dairy: eggs, paneer.
- Veggies (14, fixed list): cucumber (slice), avocado (slice), snap peas (slice), fajita peppers and onion (slice), shredded carrot (shred), red cabbage (shred), romaine (shred), pickled red onion (shred), kimchi (shred), cherry tomato (round), corn (round), edamame (round), broccoli (floret), pico de gallo (chunk).
- Sauce components: about 40 (builder's final list within the slot rules). Presets: 20.
- Eggs and paneer use per-100 g macros like everything else; 1 large egg = 50 g, and portions are in grams.

Archetypes (12) map research bowls onto the frozen catalog. Research items outside the catalog were substituted (celery to romaine, cilantro-lime rice to jasmine rice, crispy chicken to chicken thigh, salsa and hot sauce to the nearest preset).

| Archetype | Base | Protein | Veggies | Sauce |
|---|---|---|---|---|
| Chipotle-style | jasmine rice | chicken thigh | fajita peppers, corn, romaine | chipotle crema |
| Gochujang beef | jasmine rice | ground beef | carrot, cucumber, kimchi | gochujang glaze |
| Mediterranean | couscous | chicken breast | cucumber, cherry tomato, pickled red onion | tzatziki |
| Hot honey | jasmine rice | chicken thigh | broccoli, pickled red onion | hot honey |
| Buffalo | sweet potato | chicken breast | carrot, romaine | buffalo ranch |
| Teriyaki salmon | jasmine rice | salmon | broccoli, edamame | teriyaki |
| Spicy tuna | sushi rice | tuna | cucumber, avocado, edamame | spicy mayo |
| Orange chicken | jasmine rice | chicken breast | broccoli, snap peas | orange glaze |
| Peanut tofu | rice noodles | tofu | red cabbage, carrot, cucumber | peanut sauce |
| Breakfast smash | crispy potatoes | eggs, pork sausage | fajita peppers | chipotle mayo |
| Taco | jasmine rice | ground beef, black beans | corn, pico de gallo, romaine | salsa verde |
| Yogurt ranch | brown rice | chicken breast | broccoli, cherry tomato | yogurt ranch |

### Macro sanity

A golden test computes macros for all 12 archetypes at Regular portions, 1 serving, and asserts 450 to 800 kcal each. If archetypes fall outside, adjust the category totals before any UI work. Protein is not normalized: a legume bowl honestly shows less protein than a chicken bowl, which is the point of the meter. Sauce macros scale linearly by grams from the component's default amount.

## Sharing

Wireframes: [W09](../../wireframes/png/w09.png), [W10](../../wireframes/png/w10.png).

- **Link:** `/s/<code>`. The code is the bowl encoded with the codec (see Codec). Opening a link plays the replay, then shows the Reveal. Invalid codes follow the Codec rules. (M2) Published bowls use `/b/<id>`.
- **Link previews:** the Worker uses HTMLRewriter on `/s/<code>` (and, M2, `/b/<id>`) to inject `og:title` (bowl name), `og:description` (ingredients, kcal / P / C / F, allergens; rating if published) and `og:image` = `/img/v<ART_VERSION>/<code>.png`. It decodes the code with the shared codec, so `/s/` needs no database read. `ART_VERSION` is a shared constant.
- **Unique-bowl image cache (owner's idea):** each unique bowl's 1200x630 preview is rendered once in a browser and stored, keyed by art version and code. Timing: when the Reveal mounts (after its intro animation, in an idle callback), the browser first checks a localStorage list of codes it already uploaded (skip if present), then `HEAD /img/v<ART_VERSION>/<code>.png`. HEAD returns 404 when no stored image exists (GET serves the fallback image, HEAD never does). On 404 it renders the preview, gets a Turnstile token on demand (`turnstile.execute`, invisible widget, no user gesture needed), and uploads (`PUT /api/img/v<ART_VERSION>/<code>`; the Worker rejects a version that is not the current `ART_VERSION`, so a stale bundle cannot store old art under a new key). This happens before the user usually reaches Share, so the first crawler hit almost always finds the real image. If a share beats the upload, the platform may cache the fallback; accepted. Storage: R2 or the D1 blob table (decided before the Worker task starts). `/img/...` serves from storage with `Cache-Control: public, max-age=31536000, immutable` (the Cache API is not used; it is a no-op on `workers.dev`). If nothing is stored, it serves one of 8 pre-rendered fallback images (one per protein family plus a generic one, short cache), generated at build time by a Node script from the art module.
- **Upload guards:** Turnstile token verified (action `img`, `cdata` = code); code valid per Codec and canonical (re-encoding the decoded bowl must give the same string); PNG magic bytes, exactly 1200x630 (IHDR header), max 150 KB; first write wins via an atomic conditional write (no overwrite); limits and global caps in Security and abuse. The export render uses flat fills (no gradients or noise) so previews stay well under the cap; if a render is still over, the upload is skipped and the fallback serves. Admin `DELETE /api/img/v:ver/:code`. Accepted risk: the server cannot verify the pixels match the bowl; bounded by the caps, admin delete, and the archetype seeding below.
- **Archetype images are seeded, not uploaded:** at deploy, a build script renders the 12 archetype previews (and the 8 fallbacks and archetype page OG images) in Node with `@resvg/resvg-js` from the same art module, and writes them to storage. Those keys are on a deny list for `PUT`, so nobody can replace them.
- **Image cards:** story 1080x1920 and square 1080x1080: bowl, name, ingredients, kcal / P / C / F, allergen tags with legend strip, site URL printed on the image. Rendered when the Reveal mounts and held as Blobs, so share actions are synchronous inside the user gesture.
- **Share actions:**
  - "Share image": if `navigator.canShare({ files: [png] })`, share the story PNG with `text` = name + URL (some apps, such as Instagram stories, drop the text; the URL printed on the image covers that). Otherwise the button becomes "Download image".
  - "Share link": `navigator.share({ title, url })` where available, else copy to clipboard with a toast.
  - Both are separate buttons so neither path hides the other.
- **Default OG:** the home page has a branded OG image and description.

### Export render

One mechanism for everything turned into pixels: an offscreen (hidden, `aria-hidden`) DOM copy of the bowl SVG in "export mode": same art components and the same GSAP timeline code, but no goo filter, no CSS-dependent styling, inline attributes only. To get a bitmap: serialize with `XMLSerializer`, wrap in a Blob URL, decode with `Image.decode()` (or `createImageBitmap`), `drawImage` to a canvas, then draw text and tags on the canvas with the site font loaded via `document.fonts`. Images use the timeline's end state; video frames seek the paused export timeline. Motion is never defined twice.

### Video export

"Save video" (lazy-loaded): seek the export copy's master replay timeline at 30 fps, rasterize each frame as above onto a 1080x1920 canvas, encode with WebCodecs `VideoEncoder` (H.264) into MP4 via a small muxer (such as `mp4-muxer`). Fallback: play the timeline in real time and record the canvas with `MediaRecorder`, using whatever container the browser supports (MP4 on Safari, WebM elsewhere). Structure (about 6 s): a 0.5 s hook frame (the finished bowl with its name, so swipers see the payoff first), then the build replay, then a 1.5 s end card (name, kcal / P / C / F, allergen tags, URL). Feature-detected; hidden when neither path works. A cancellable progress ring shows during encoding.

Spike (runs in parallel with M1 UI work, since nothing else depends on it): on an iPhone 12-class device, 180 frames encode in 10 s or less and the file uploads and plays in Instagram and TikTok. If per-frame SVG rasterizing is the bottleneck, try pre-rasterized sprite sheets per ingredient. If WebCodecs fails on iOS, use the MediaRecorder MP4 path there.

## Community (M2)

Wireframes: [W15](../../wireframes/png/w15.png), [W16](../../wireframes/png/w16.png).

### Experience

- **Publish:** on the Reveal, "Post to the Slop Feed". Invisible Turnstile check, then the bowl gets a public `/b/<id>` page. Publishing the same canonical code twice returns the existing post. Always opt-in.
- **Feed** (`/feed`): cards with the cached bowl image (fallback: browser render), generated name, kcal / P / C / F, diet badge, allergen tags, average spoons and vote count. Sort: Top (this week, all time), New, Most protein. Filters: protein family chips, diet chips, "Free of" allergen chips.
- **Leaderboards:** per protein family, "Top Soy & Seitan bowls this week", top 10.
- **Rate:** 1 to 5 spoons on a published bowl page or feed card. One rating per browser per bowl; re-rating replaces the earlier vote. Spoons fill with a small GSAP pour.
- **Build this bowl:** any published bowl opens in the builder with the replay.

### Identity and abuse

- Anonymous id: random UUID created on first visit, stored in localStorage, sent in an `X-Anon-Id` header (never in a URL). Stored server-side only as an HMAC-SHA-256 with a server secret.
- Turnstile (invisible) on publish (action `publish`, `cdata` = code) and rate (action `rate`, `cdata` = bowl id). Verification rules in Security and abuse.
- Limits in Security and abuse: about 10 publishes and 60 ratings per hour per client.
- No user text, so content moderation is limited to admin removal of a bowl or image. Remaining abuse vector is vote stuffing, bounded by Turnstile plus the limits.

### Ranking

Top uses a Bayesian average so one 5-spoon vote does not beat forty 4.6 votes: `score = (C * m + sum) / (C + count)` with a fixed prior `m` = 3.5 and `C` = 5.
- All-time: `score` is a stored column, recomputed in the same D1 batch as every rating write, and indexed, so the feed never computes it per row.
- Weekly: a `rating_daily` table holds per-bowl, per-day sum and count deltas. A re-rate adds the difference (new minus old stars, count unchanged) to today's row. Weekly score uses the same formula over the last 7 days of rows; approximate by design.
- Most protein sorts by `protein_g`, ties by `score`.
- Pagination is keyset (`score, id` or `created_at, id`), never OFFSET. Feed and leaderboard responses are cached in the isolate for 60 s.
- Diet filter: Vegetarian means `diet IN ('vegan','vegetarian')`. Allergen "free of" filters are applied as a bitmask predicate after the indexed sort; at this scale that is fine, and it is revisited if the table passes about 50k rows.

## API (Worker)

| Milestone | Method | Path | Notes |
|---|---|---|---|
| M1 | GET | `/s/:code` | SPA shell with injected share meta |
| M1 | GET | `/img/v:ver/:code.png` | stored image or protein-family fallback |
| M1 | HEAD | `/img/v:ver/:code.png` | 200 if stored, 404 if not (never the fallback) |
| M1 | PUT | `/api/img/v:ver/:code` | PNG body, Turnstile token header; guarded as in Sharing |
| M1 | DELETE | `/api/img/v:ver/:code` | admin |
| M1 | POST | `/api/events` | `{ names: [...] }`, max 20, client allowlist only; rate limited |
| M1 | GET | `/api/health` | status, storage reachable, Turnstile mode (`production` or `test`) |
| M1 | GET | `/api/stats` | admin; event counts and quota usage |
| M2 | POST | `/api/bowls` | `{ code, turnstile }` + `X-Anon-Id`, returns `{ id }`; idempotent on canonical code |
| M2 | GET | `/api/bowls` | `sort=top\|new\|protein&window=week\|all&family=&diet=&freeOf=peanut,sesame&cursor=`; 20 per page |
| M2 | GET | `/api/bowls/:id` | bowl with rating stats and the caller's rating if `X-Anon-Id` is sent |
| M2 | POST | `/api/bowls/:id/rating` | `{ stars, turnstile }` + `X-Anon-Id`; upsert |
| M2 | DELETE | `/api/bowls/:id` | admin; deletes the bowl, its ratings and `rating_daily` rows |
| M2 | GET | `/api/leaderboard` | `family=&window=week`, top 10 |
| M2 | GET | `/b/:id` | SPA shell with injected share meta |

The server validates every code with the shared codec (rejects unknown or retired codes, enforces selection rules) and derives name, protein family, diet, allergens and macros itself. It never trusts client-sent derived fields.

## D1 schema (sketch)

```sql
-- M1
CREATE TABLE events (
  day TEXT NOT NULL,              -- YYYY-MM-DD
  name TEXT NOT NULL,             -- M1 client: build_completed | share_image | share_link | image_saved | video_saved
                                  -- M2 server-side only: publish | rating
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (day, name)
);
CREATE TABLE limits (
  key TEXT NOT NULL,              -- HMAC(ip or IPv6 /64) + ':' + action
  hour INTEGER NOT NULL,          -- unix hour
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (key, hour)
);                                -- rows older than 48 h deleted by the daily cron
CREATE TABLE quota (
  day TEXT PRIMARY KEY,
  rows_written INTEGER NOT NULL DEFAULT 0,
  images_count INTEGER NOT NULL DEFAULT 0,  -- running total, copied forward
  images_bytes INTEGER NOT NULL DEFAULT 0
);
-- If the owner chooses D1 for images, they go in a separate D1 database (its own 500 MB),
-- with one table: images(key TEXT PRIMARY KEY, png BLOB NOT NULL, created_at INTEGER NOT NULL).
-- M2
CREATE TABLE bowls (
  id TEXT PRIMARY KEY,            -- short random id
  code TEXT NOT NULL UNIQUE,      -- canonical bowl code
  name TEXT NOT NULL,
  protein_family TEXT NOT NULL,   -- family of the first protein
  diet TEXT NOT NULL,             -- vegan | vegetarian | omni
  allergens INTEGER NOT NULL,     -- bitmask; "free of" filter = (allergens & mask) = 0
  kcal INTEGER NOT NULL,
  protein_g INTEGER NOT NULL,
  carbs_g INTEGER NOT NULL,
  fat_g INTEGER NOT NULL,
  rating_sum INTEGER NOT NULL DEFAULT 0,
  rating_count INTEGER NOT NULL DEFAULT 0,
  score REAL NOT NULL DEFAULT 3.5, -- Bayesian score, maintained on every rating write
  created_at INTEGER NOT NULL
);
CREATE TABLE ratings (
  bowl_id TEXT NOT NULL REFERENCES bowls(id),
  voter_hash TEXT NOT NULL,       -- HMAC of the anonymous id
  stars INTEGER NOT NULL CHECK (stars BETWEEN 1 AND 5),
  created_at INTEGER NOT NULL,
  updated_at INTEGER NOT NULL,
  PRIMARY KEY (bowl_id, voter_hash)
);
CREATE TABLE rating_daily (
  bowl_id TEXT NOT NULL REFERENCES bowls(id),
  day TEXT NOT NULL,
  sum INTEGER NOT NULL DEFAULT 0,
  count INTEGER NOT NULL DEFAULT 0,
  PRIMARY KEY (bowl_id, day)
);
CREATE INDEX bowls_score ON bowls(score DESC, id);
CREATE INDEX bowls_new ON bowls(created_at DESC, id);
CREATE INDEX bowls_protein ON bowls(protein_g DESC, id);
CREATE INDEX bowls_family_score ON bowls(protein_family, score DESC, id);
CREATE INDEX rating_daily_day ON rating_daily(day);
```

A rating write is one D1 batch: read the old stars (if any), upsert `ratings`, apply the delta to `bowls.rating_sum` / `rating_count` and recompute `score`, apply the delta to today's `rating_daily` row.

## Data model

All catalog data lives in typed TS modules under `src/data`, seeded from `docs/research.md`.

```ts
type Allergen = "peanut" | "treenut" | "sesame" | "soy" | "gluten" | "dairy" | "egg" | "fish" | "shellfish";
type Diet = "vegan" | "vegetarian" | "omni";
type Macros = { kcal: number; protein: number; carbs: number; fat: number; fiber: number };
type Form = "grain" | "chunk" | "slice" | "shred" | "round" | "floret";
type ProteinFamily = "poultry" | "beef" | "pork" | "seafood" | "soy-seitan" | "beans-legumes" | "eggs-dairy";

type Ingredient = {
  id: string;              // stable string key for UI and tests, e.g. "rice-jas"
  code: number;            // permanent numeric id used by the share codec
  name: string;
  step: "base" | "protein" | "veg";
  diet: Diet;
  allergens: Allergen[];
  family?: ProteinFamily;  // protein step only
  form: Form;
  palette: [string, string, string]; // fill, shade, highlight
  per100g: Macros;
  grocerySection: "produce" | "protein" | "pantry";
  retired?: boolean;
};

type SauceComponent = {
  id: string;
  code: number;
  name: string;
  slot: "base" | "heat" | "acid" | "sweet" | "aromatic";
  style?: "drizzle" | "dollop"; // required when slot === "base"
  color: string;
  colorWeight: number;     // influence on the mixed color
  amount: number;          // default amount, e.g. 0.25
  unit: "tsp" | "tbsp" | "cup" | "clove" | "piece";
  grams: number;           // weight of the default amount
  macros: Macros;          // for the default amount
  diet: Diet;
  allergens: Allergen[];
  grocerySection: "produce" | "protein" | "pantry";
  retired?: boolean;
};

type SaucePreset = { id: string; name: string; components: string[] }; // component ids

type Portion = "light" | "regular" | "extra";
type Pick = { id: string; portion: Portion };
type Sauce = string[];     // component ids
type Bowl = { base: Pick[]; protein: Pick[]; veg: Pick[]; sauces: Sauce[] };
```

## Codec

- Every ingredient and sauce component has a permanent numeric `code` in an append-only registry (`src/data/registry.ts`): never reorder, never reuse; retired items stay with `retired: true`. UI order is independent of codes. A test fails if any existing code changes.
- Codes are 1 byte (0 to 255) across ingredients and sauce components; going past 255 requires codec version 2. Max components per sauce: 9 (1 base + 2 heat + 2 acid + 1 sweet + 3 aromatics).
- Format: 1-byte codec version; then for each step (base, protein, veg) a pick count followed by each pick as its code plus a 2-bit portion (00 light, 01 regular, 10 extra; 11 invalid); then a sauce count, and for each sauce a component count plus component codes; base64url.
- Identity includes order: pick order (it sets wedge order and which base is on which half) and sauce order (sauce 2 draws over sauce 1) are part of the bowl. Only components within a sauce are sorted by code. The same bowl built in a different order is a different bowl and a different code; M2 publish is idempotent on the exact code.
- Presets are never stored; names are re-derived by the matcher, so renaming a preset is safe.
- Validation before decode: max 96 characters (the worst case, 8 picks and 2 nine-component sauces, is about 50; a test asserts the worst case fits), base64url alphabet only. Then: known codec version, every code in the registry, portions valid, selection rules met. Retired items still decode and render (they are only hidden from picking). Anything else is an invalid code.
- Invalid code behavior: the Worker returns 200 with the default OG tags; the SPA shows "This bowl hit the floor" with "Build your own". The site-health check uses a known valid code.
- No compression dependency.

## Illustration system

Art is code. Each `form` has one parametric SVG generator (for example `chunk(palette, seed)`), so one generator covers many ingredients through color and small shape variation. A seeded random (seed from the bowl code) keeps a bowl's look identical across reloads, share links and the export render. Each ingredient card shows a larger "hero" render of the same generator. Bowl, cup, squeeze bottle, spoon, steam and the 9 allergen icons are bespoke SVG.

## Tech stack

- Vite + React + TypeScript.
- GSAP core plus DrawSVGPlugin, Flip, `@gsap/react` (`useGSAP`).
- State: one `useReducer` bowl store in context. No external state library. Client routing: a small router for `/`, `/build`, `/s/:code`, `/bowls/:slug`, `/about`, `/my`, (M2) `/feed`, `/b/:id`.
- Cloudflare Worker (Wrangler) with the static assets binding for the built SPA and prerendered archetype pages; R2; D1; Turnstile. Routing: Hono or hand-rolled (builder's call).
  - `wrangler.jsonc` assets: `not_found_handling: "single-page-application"`, `html_handling: "auto-trailing-slash"` (so `/bowls/x` serves `/bowls/x/index.html`), and `run_worker_first: ["/s/*", "/b/*", "/img/*", "/api/*"]`. A daily cron trigger cleans the `limits` table. For `/s/` and `/b/`, the Worker fetches `index.html` through `env.ASSETS` and runs HTMLRewriter on it.
  - The Worker imports the same `src/data` and `src/lib` modules as the SPA (codec, catalog, macros, name generator), so derived values match exactly. Check the Worker bundle stays well under the 3 MB free limit and the `/s/` path under 10 ms CPU.
- GSAP is used under its standard no-charge license (all plugins included since 3.13); noted in `docs/credits.md`.
- `ART_VERSION` guard: a test hashes `src/art` and compares it to the hash recorded next to `ART_VERSION`; changing art without bumping the version fails CI.
- Shared TS modules (`src/data`, `src/lib`, `src/art`) imported by the SPA, the Worker, and the build scripts.
- Vitest for pure logic: codec round trip and canonical form, registry stability, sauce matcher, color mix, grams and portions, fraction rounding, macros, diet and allergen derivation, name determinism, Bayesian score. Worker tests with `@cloudflare/vitest-pool-workers` against local D1 and R2.
- Playwright smoke test: build a bowl, share link round trip, filters; M2 adds publish and rate.
- GitHub Actions: build, lint, test; deploy with `wrangler deploy` and D1 migrations.
- Turnstile uses Cloudflare's test keys locally and in CI.

## Performance and accessibility budget

- 60 fps on a mid-range phone during entrances; about 400 SVG nodes max in the bowl (verify in the spike).
- Animate only transform and opacity (plus DrawSVG stroke offset).
- Initial JS under 200 KB gzipped; video export and the image card code are lazy-loaded.
- Lighthouse mobile Performance and Accessibility at 90 or above.
- All cards and chips are buttons with visible focus rings and pressed state; all steps keyboard-reachable; popovers trap and return focus.

## Repo layout

```
slop-bowl-club/
  docs/research.md
  docs/credits.md
  docs/superpowers/specs/...
  src/
    data/        registry, catalog, sauces, presets, archetypes, name word lists, allergens
    lib/         codec, sauce matcher, color mix, grams, fractions, macros, diet, name generator, rng
    art/         form generators, bowl, cup, bottle, allergen icons, export render
    motion/      entrance/exit timelines per form, registry, replay
    audio/       sound engine
    components/  Bowl, ProteinMeter, StepTabs, FilterBar, IngredientCard, SauceStation,
                 Reveal, MacroPanel, AllergenTags, Legend, ShareSheet, GroceryList, MyBowls,
                 (M2) Feed, Spoons
    App.tsx
  worker/        index.ts (router, HTMLRewriter meta), api/, db/
  migrations/    D1 SQL migrations
  scripts/       prerender archetype pages; render archetype, fallback and OG images with @resvg/resvg-js; seed storage; sitemap
  tests/
  wrangler.jsonc
```

## Operations

- **Analytics:** Cloudflare Web Analytics (free, cookieless) for traffic, via its beacon script added manually (allowed in the CSP, deferred so it does not affect Lighthouse). Product events counted in the D1 `events` table by day and name only, no per-user data. The client batches events (max 20) and flushes once per page view with `navigator.sendBeacon` on `pagehide`. M2 `publish` and `rating` counts are incremented server-side, never from the client.
- **About page** (`/about`): what is stored (anonymous id in localStorage and its server-side HMAC, ratings, published bowls, cached images, other localStorage contents), Turnstile's role, no cookies and no accounts (the localStorage id is disclosed as browser storage), retention, how to request removal (a GitHub issue template on the public repo, so no email address is published); nutrition and allergen data are approximate; the allergen legend; credits.
- **Retention:** published bowls, ratings and images are kept until removed; rate-limit rows 48 h; events are daily aggregates only.
- **Monitoring:** the owner's free GitHub Actions site-health check (scheduled fetch of `/`, `/api/health`, a known `/s/` link; opens a site-down issue on failure; health also fails if Turnstile mode is `test` in production). Scheduled workflows pause after 60 days without repo activity, so Cloudflare usage notifications (free) are set as a second signal, and `/api/stats` shows quota usage.
- **Backups:** D1 Time Travel (7 days on the free plan) is the restore path. Migrations are backward-compatible (add columns, never drop in the same deploy) and applied before the Worker deploy, so a Worker rollback still works against the new schema.
- **Environments:** local (`wrangler dev`, local D1 and R2, Turnstile test keys), preview (`env.preview`: its own D1, R2 bucket and Turnstile widget), production. Never `wrangler dev --remote` against production bindings.
- **CI and deploy:** GitHub Actions deploys production only on push to `main`; preview deploys on PRs from branches in the repo, never from forks; the Cloudflare API token is scoped to this Worker, its D1 databases and its R2 bucket; no secrets are exposed to fork PRs.
- **Secrets:** Turnstile secret, admin secret, and the HMAC key are Wrangler secrets per environment, set from 1Password via `op` piped to `wrangler secret put`, never in the repo.

### Security and abuse

- **Turnstile verification:** invisible widget, one per environment. On siteverify the Worker checks `success`, `hostname` equals the environment's host, `action` equals the endpoint's action (`img`, `publish`, `rate`), and `cdata` equals the code or bowl id in the request. Tokens are single use (siteverify rejects replays).
- **Rate limits:** the Workers rate-limiting binding (60 s window, per location, best effort) is only a burst guard (about 10 writes per minute per client). Hourly limits use the D1 `limits` table keyed by HMAC of the IP (IPv6 by /64) plus action: images 30/h and 100/day, publishes 10/h, ratings 60/h, events batches 10/h. The free WAF rate-limiting rule adds an edge guard on `/api/*`.
- **Global caps (keep everything free):** image storage stops accepting new uploads at 30,000 objects or 4 GB (tracked in `quota`); after that, new bowls use fallback images. D1 writes: once the day's `rows_written` passes 60k, event writes are dropped first, then image uploads stop, keeping headroom for ratings and publishes. `/api/stats` reports these.
- **Admin endpoints** (`/api/stats`, admin deletes): secret in an `X-Admin-Key` header, compared in constant time, fail closed if the secret is unset, responses `Cache-Control: no-store`. Used from curl.
- **Headers:** set in the Worker for Worker-first routes and in the assets `_headers` file for static files. CSP: `default-src 'self'`; `script-src 'self' https://challenges.cloudflare.com https://static.cloudflareinsights.com`; `frame-src https://challenges.cloudflare.com`; `connect-src 'self' https://cloudflareinsights.com`; `img-src 'self' blob: data:`; `media-src 'self' blob:`; `style-src 'self' 'unsafe-inline'` (GSAP writes inline styles); `frame-ancestors 'none'`. Also `X-Content-Type-Options: nosniff` (always, including `/img`), `Referrer-Policy: strict-origin-when-cross-origin`.
- **Meta injection:** values injected by HTMLRewriter are derived from the catalog (never raw request input) and HTML-escaped anyway. `/s/` pages carry `noindex` (they are infinite); archetype pages are the indexable content.
- **Image cache versioning:** bumping `ART_VERSION` when the art changes makes old previews fall back until re-uploaded; old objects are deleted by a one-off script.

## Risks and spikes

- **Video export on iOS:** WebCodecs H.264 support and per-frame SVG rasterizing speed. See the spike in Video export.
- **SVG node count on low-end phones:** profile 6 wedges at Extra portions early; adjust the cap.
- **R2 enablement:** R2 needs a payment method on the Cloudflare account even on the free tier. If the owner does not want that, use the D1 blob fallback.

## Later (not in M1 or M2)

- Cooking notes per ingredient.
- Imperial units toggle (oz and cups).
- Remix with "remixed from" attribution.
- Bowl of the day daily challenge.
- Toppings step.
- Sauce portions.

## Build order (for the plan)

1. Catalog freeze, registry, codec, macros, grams, matcher, with the golden archetype test.
2. Art and motion spike: one form generator, wedges with Flip, goo, node count on a phone.
3. Builder UI (steps, cards, filters, bowl, meter, sauce station, Reveal).
4. Worker: assets routing, `/s/` meta, image cache, events (storage choice made before this step).
5. Sharing: export render, image cards, share actions, upload.
6. Landing, My bowls, meal prep, sound, archetype pages, about, monitoring.
7. Video export (its spike can run any time from step 2 on).
8. M2.

## Open decisions for the owner

- Name decided 2026-11-30: **Slop Bowl Club**. Domains `slopbowlclub.com` / `.app` / `.co` and handles @slopbowlclub on Instagram, TikTok and X were all unregistered on 2026-11-30; the owner registers and claims them. "Slop Bowl" alone was rejected: slopbowl.com is a live iOS app ("Slop Bowl", AI cooking assistant, registered 2025-03) and the @slopbowl handles are taken. No "SLOP BOWL" mark found in third-party trademark aggregators; a direct USPTO search was not completed. Until the domain is attached, the site runs on `slop-bowl-club.<account>.workers.dev`.
- Brand direction (logo, palette, voice). Does not block M1.
- Image storage: R2 (needs a payment method on the Cloudflare account; the global caps keep it inside the free tier) or a separate D1 database for blobs (500 MB, about 3,000 images at 150 KB, then fallbacks). Must be decided before build step 4. Recommendation: R2.

## Left to the builder

- Palette, typography and brand look within "bright, playful, appetizing, not grungy", until the owner decides.
- Exact easing curves and durations.
- Copy, microcopy, and the name word lists.
- The final sauce component list (about 40) within the slot rules, covering every preset.
