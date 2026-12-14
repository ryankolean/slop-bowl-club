# Slop Bowl Club: design

Date: 2026-11-30
Status: approved 2026-11-30 (after 4 review rounds: consistency, builder readiness, experience, security/ops). Revised 2026-12-01: ingredient art is photographic (stock and generated photo cutouts) instead of code-drawn SVG; the catalog now has a tagged ingredient list. Revised 2026-12-02 during factory setup: generated `ART_VERSION`, placement seed, generated per-asset credits, JPEG image column. Revised 2026-12-09 (T56) to the approved brand guide (`docs/brand/brand-guidelines.md`, sections 6 and 7): ingredient art is one generated painted style, and the bowl is plated, one whole portion per topping in its own spot on a ring, instead of wedges of dropped pieces.

## Intent

A playful "build your slop bowl" website. Slop bowls are the viral TikTok one-bowl meal: a carb base, a protein, vegetables, and a generous sauce. The site turns building one into a toy: every pick animates into a bowl of painted, appetizing food, the sauce is built from its own sub-ingredients, and the finished bowl is shareable on social media. People can publish bowls and rate each other's.

Why: a fun, viral-leaning side project. The owner wants to practice frontend development and build polished motion with GSAP, use the site personally for meal prep, then put it in a portfolio. No revenue goal, no accounts.

Success looks like:
- Building a bowl feels like playing, not filling in a form.
- The motion is smooth on a mid-range phone and is the thing people remark on.
- A finished bowl can be shared in two taps (link + image or video) and the link rebuilds the exact bowl.
- The repo and live site are portfolio-ready: clean code, readable README, fast load.

## Goals

M1 unless marked M2.

1. Four-step builder: Base, Protein, Veggies, Sauce, then a Reveal screen.
2. Chipotle-style ingredient view: each step shows a grid of ingredient cards, each with its own painted food art, name, macros for the selected portion, and allergen tags.
3. Top-down bowl of painted food that every pick animates into, choreographed with GSAP. Ingredients must look fresh and appetizing (see Ingredient art).
4. Sauce builder: sauce is composed from components (base, heat, acid, sweet, aromatics). Matching combos are recognized and named ("Spicy mayo"). Presets let a user start from a known sauce and tweak.
5. Reveal: generated bowl name, recipe with grams, sauce recipe with amounts, full macros, diet badge, allergen tags, and actions (see Reveal).
6. Share: link that encodes the bowl, image cards (story 1080x1920, square 1080x1080), Web Share API on mobile, per-bowl link previews.
7. "Surprise me": builds a random valid bowl or one of the archetypes, with the replay animation.
8. Diet and allergen support (see Diet and allergens).
9. My bowls: finished bowls can be saved to a "My bowls" list in localStorage (name, date, share code) and rebuilt in one tap. No account. An entry whose code no longer decodes shows greyed out with "Can't rebuild this one" and a remove button.
9a. Persistence: the in-progress bowl is mirrored to sessionStorage, so a reload mid-build restores it; a new tab starts fresh. All storage access goes through a wrapper that falls back to memory when storage throws (private mode).
10. Landing moment: on first load the hero bowl builds itself (a random archetype, about 3 s, skippable) under the headline, with actions "Build your bowl" and "Surprise me". The headline and buttons render first (they are the LCP element); the animation starts after first paint. Under reduced motion the hero shows the finished bowl. A returning visitor with saved bowls also sees "My bowls".
11. Portions: each base, protein and veg card has Light / Regular / Extra (0.5x / 1x / 1.5x), Chipotle style. Portion scales the one portion in the bowl (Light 0.7, Regular 1, Extra 1.15) and the macros, and is encoded in the share code.
12. Live protein meter: a bar under the bowl fills with total protein grams as picks are made (tick marks at 20 / 30 / 40 g), with kcal, carbs and fat as small counters beside it. Numbers count up with a GSAP tween.
13. Full macros: kcal, protein, carbs, fat, fiber for every bowl, computed from per-100 g data for ingredients and per-amount data for sauce components, scaled by portion and servings. Reveal shows a macro panel (stacked calorie-split bar for protein / carbs / fat, then grams per macro). Ingredient cards, share images, the video end card, archetype pages, and (M2) published bowl pages and feed cards show kcal / P / C / F. All labeled approximate. Source: USDA FoodData Central (cooked weights), cited per item in `src/data`.
14. Sound and haptics: short plop, thud, rustle, squelch and drizzle sounds per form via the Web Audio API; `navigator.vibrate(10)` on pick where supported. Defaults and the mute toggle are in Interaction details. Sounds are synthesized or CC0, licenses in `docs/credits.md`.
15. Limit feedback: trying to exceed a step's max (a 5th veg, a 3rd protein) wobbles the bowl, flashes the veg portions, and shows a short toast ("Bowl's full, chef"). Cards never go silently disabled.
16. Meal prep mode: on the Reveal, a servings stepper (1 to 7) scales every gram and sauce amount (macros stay per bowl, with a total line), and a "Grocery list" view rolls the bowl into a shopping list (grouped Produce, Protein, Pantry) with copy-to-clipboard. Servings is not part of the share code.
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
- Ingredient art is one generated painted style (hand-drawn, cel-shaded anime-style food), generated offline on the owner's machine; no stock photos and no mixing. Every asset's generator, prompt and settings are recorded (see Ingredient art). No paid generation.
- Mobile first. Must pass the owner's UI checks at 375 / 768 / 1280.

## Approaches considered

Rendering:

| Approach | Summary | Trade-off |
|---|---|---|
| **A. Layered 2D, GSAP-choreographed (chosen)** | Top-down bowl stage in SVG, each ingredient form has a scripted entrance (pour, drop, fan, drizzle). Revised 2026-12-01, then 2026-12-09 (brand guide): the layers are painted, generated cutouts, one whole portion per topping; sauce stays vector because its color is mixed live, painted to match the art. | Most GSAP practice and art-direction control. Polished, less chaotic. Generated art costs a local run and image weight. |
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

Low-fidelity wireframes for every M1 screen, the two M2 screens, and the mobile layout system live in [docs/wireframes/](../../wireframes/README.md): the flow diagram, a screen index mapped to sections of this doc, the HTML source and 2x PNG renders. Sections below link the screens they describe. Where a wireframe and this doc disagree, this doc wins and the wireframe gets fixed.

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
| [F01](../../wireframes/png/f01.png) | Mobile builder anatomy: zones and sizes | `/build` |
| [F02](../../wireframes/png/f02.png) | Grid scrolled: bowl collapses | `/build` |
| [F03](../../wireframes/png/f03.png) | Phone sizes and thumb reach | all |
| [F04](../../wireframes/png/f04.png) | Ingredient art: asset kit, bowl layers, portions | n/a |
| [W17](../../wireframes/png/w17.png) | Sauce step, before and after a sauce | `/build` |
| [W18](../../wireframes/png/w18.png) | Edit from the bowl (spot popover, filtered item) | `/build` |
| [W19](../../wireframes/png/w19.png) | Component states | n/a |
| [W20](../../wireframes/png/w20.png) | System states: loading, offline, no Web Share, toasts | any |
| [W21](../../wireframes/png/w21.png) | Gesture map | touch |
| [W22](../../wireframes/png/w22.png) | Motion storyboards: pick, Reveal, sauce | n/a |
| [T01](../../wireframes/png/t01.png) | Tablet portrait | `/build` |
| [D01](../../wireframes/png/d01.png) | Desktop sauce station | `/build` |
| [D02](../../wireframes/png/d02.png) | Desktop Reveal | `/build` |
| [D03](../../wireframes/png/d03.png) | Desktop landing and My bowls | `/`, `/my` |
| [D04](../../wireframes/png/d04.png) | Desktop hover and keyboard | `/build` |
| [N01](../../wireframes/png/n01.png) | Install to home screen | all |
| [N02](../../wireframes/png/n02.png) | Path to native apps (later) | n/a |

The product is mobile first: F01 to F03 set the phone layout rules that every screen follows, F04 sets how ingredient art is built and layered (amended by the brand guide: painted art, one portion per spot), T01 and D01 to D04 say how it stretches to tablet and desktop, and N01 to N02 cover installing it and the later native apps. The W frames are drawn at 375 x 760 and are not to scale for zone heights; F01 to F03 win.

Main path: W01 Landing, W02 to W05 builder steps (W04 filters and W12 legend as side sheets), W17 Sauce step and W06 sauce station, W07/W08 Reveal, then W09 share, W11 save or Remix back to W02. A shared link lands on W10; an archetype card goes W13 then into the builder prefilled.

## Experience

### Layout

Wireframes: [F01](../../wireframes/png/f01.png), [W02](../../wireframes/png/w02.png), [T01](../../wireframes/png/t01.png), [W14](../../wireframes/png/w14.png), [D01](../../wireframes/png/d01.png), [D02](../../wireframes/png/d02.png), [D03](../../wireframes/png/d03.png).

Mobile first. Mobile (375): bowl pinned at the top (about 40%, shrinking to about 28% after the first pick and to 112 px while the grid is scrolled; see Mobile layout) with the protein meter under it, step tabs, a step row with the Filters button, then the card grid scrolls below (2 columns). Tablet portrait (600 to 1023): the same zones, 3 columns, filter chips inline. Desktop (1024 and up): bowl and meter on the left (45% up to 1279, then half), sticky; step tabs, filter bar and a 3-column card grid on the right (4 columns at 1600 and up, content capped at 1440). On desktop the sauce station replaces the right pane instead of opening a sheet, all five slots show at once as rows, and the Reveal is two panes (bowl, name and actions left; recipe right, visible without scrolling at 1280 x 800). Header: logo, My bowls, mute toggle. About is linked from the landing footer and the bottom of My bowls.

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

Tabs jump to any step at any time; the bowl updates live. Next is disabled until the step's minimum is met (Base 1, Protein 1, Veggies 0, Sauce 1). Reveal unlocks once all minimums are met; from then on the action bar on every step also shows a "Reveal" text button left of Next. The Sauce step's own panel is a launch pad, not the station: an "Open sauce station" button, a row of quick-pick presets that add a sauce directly, and after a sauce, one summary card per sauce (Edit, Remove with Undo) plus "Add a second sauce". Its action bar reads "Reveal my bowl" ([W17](../../wireframes/png/w17.png)). "Edit bowl" on the Reveal returns to the tabs; the Reveal recomputes on return. Deselecting animates the item out.

### Bowl composition (top-down)

Wireframes: [W18](../../wireframes/png/w18.png).


Revised 2026-12-09 to the brand guide's plating (section 7, Plating): the bowl is plated, not filled.

- The bowl is a painted ceramic bowl, seen straight down, sitting on painted linen. Every layer below is a painted cutout except the sauce.
- The base fills the bowl to just below the rim: each base is generated in the bowl (one base-in-bowl image per base). Two bases split the bowl in halves, each image clipped to its half (first pick on the left) with a soft 4 px seam; the toppings ring sits over both.
- Each protein and each veg is one whole or neatly cut portion set in its own spot on a ring over the base, the way ramen toppings sit on the noodles: max 6 (2 protein + 4 veg). Toppings share the ring evenly: the first spot is at the top right, 60 degrees above three o'clock, then clockwise, proteins first, then veggies, each in pick order. Each portion turns to follow the rim and gets the shared soft portion shadow; portions may overlap a little at their edges, never stack. Fewer toppings get larger portions and a tighter ring: on a 200-unit bowl, portion size for 1 to 6 toppings is 96, 90, 82, 76, 70, 66 and the ring radius 36, 42, 46, 50, 52, 54. Spots re-flow with GSAP Flip when a topping is added or removed: the others glide to their new spots and sizes.
- Sauce goes on last (see Saucing below and the brand guide's "Saucing the bowl"): sauce 1 is one squeeze-bottle wave traveling level from left to right across the middle of the bowl; sauce 2 is the same wave, a little thinner (about three-quarters of the first bead's width) and with shorter waves (about four-fifths as tall), offset half a wave spacing (about 5% of the bowl's width) to the right and about 5% lower, so the two weave as a pair. A `dollop`-style sauce pools in the center instead. Sauce 2 draws over sauce 1.
- The bowl is also an editor: each spot, the base and each sauce line is a button. Tapping one outlines it and opens a popover with its name, grams, macros, the portion control, Swap (jumps to its step with the card in view) and Remove (Undo toast). An item a filter excludes gets a dashed red outline and a "!" badge on its spot. While the bowl is collapsed (grid scrolled), a tap on the bowl expands it first, since the spots are too small to hit.

### Animation choreography (by ingredient form)

Wireframes: [W22](../../wireframes/png/w22.png) (frame-by-frame timing for a pick, the Reveal and the sauce).


Each ingredient has a `form`. Each form has an entrance; the exit is the entrance reversed at 1.5x speed, ending in a fade. Revised 2026-12-09 (brand guide section 6, Set down rows): nothing is thrown or rained in. Each portion is set down in its spot, like a cook plating a bowl by hand, lands with a small settle and rests; each form gives the set down its own character. Easing is power2.out unless noted.

| Form | Catalog items | Entrance |
|---|---|---|
| grain | jasmine, brown and sushi rice, quinoa, couscous, lentils | a base fills the bowl: fade, scale 0.9 to 1 via a 0.94 squash, 450 ms; a grain topping (lentils) is set down |
| chunk | crispy potatoes, sweet potato, chicken breast, chicken thigh, ground beef, ground turkey, tofu, seitan, paneer, shrimp, tuna, pico de gallo | set down (lowered from 24 units above on the 200-unit bowl, scale 1.1 to 1, fade in, 380 ms) with a landing squash (scaleY 0.96 at 70%) |
| slice | steak, pork sausage, salmon, tempeh, eggs (halved), cucumber, avocado, snap peas, fajita peppers and onion | set down while the fan opens: scaleX 0.7 and -14 degrees to flat, 420 ms |
| shred | rice noodles, carrot, red cabbage, romaine, pickled red onion, kimchi | set down with a sway: -6, 4, 0 degrees, 520 ms, ease-out |
| round | black beans, chickpeas, cherry tomato, corn, edamame | rolls in from the rim with a quarter turn and settles, 450 ms |
| floret | broccoli | pops in from scale 0, back.out(1.4), 380 ms |

There are no pieces: each topping is one portion cutout (see Ingredient art), set whole in its spot. A seeded random gives it a small rotation and scale jitter, so no two bowls look stamped. A new topping is set down as the others finish gliding to their new spots.

Portion scales the one portion (Light 0.7, Regular 1, Extra 1.15) over about 250 ms: Light shows more base around it, Extra sits fuller with a deeper shadow. It stays one whole portion; nothing is added piece by piece. Light / Regular / Extra must be readable from the bowl alone.

Sauce (revised 2026-12-09, brand guide section 7, Saucing the bowl): sauce goes on after every portion has landed, as one squeeze-bottle wave in a single pass, level from left to right across the middle of the bowl, 1000 ms linear: upright strokes, about three and a half waves, long round turns, tallest mid-bowl and shorter toward the rim, stopping a clean margin inside it. The bottle tip rides the line at an even squeeze while it draws. The wave tips dip onto the portions on either side of the middle band without burying any. A second sauce follows the same way, thinner and with shorter waves, offset right and lower (see Bowl composition), and draws over sauce 1. Sauce is the one vector layer, since its color is a live mix of its components, and it is painted like the food art: a bead about 3% of the bowl's width that swells a little at the turns, starts with a small blob and tapers; a fine warm-brown line, the sauce color in two tones with one hard-edged darker band to the lower right, a few small crisp white shines on the upper left; a tight soft contact shadow and a faint soak into the rice. A wide mask stroke along the bead's center line reveals it (DrawSVG on the mask), so the bead can vary in width. A dollop drops, squashes to 0.8 and spreads (450 ms) and keeps its radial highlight. A light SVG goo filter (blur plus alpha threshold) makes the dollop look liquid; it applies to the static dollop only after its entrance finishes, never during the animation, never on a drizzle (it would erase the fine line and the shines), and is skipped on low-end devices (`navigator.hardwareConcurrency <= 4` or a measured frame drop).

Node budget: about 150 SVG nodes in the bowl, and about 8 `<image>` nodes (linen, bowl, one or two bases, one per topping): with no pieces, the cost is image decode and memory, not node count. Every image is decoded (`img.decode()`) before its entrance starts. The art and motion spike (build step 2) measured decode time, memory, GSAP Flip and the goo filter on a mid-range phone.

Global motion rules:
- Every entrance is a GSAP timeline kept in a registry by ingredient id, so the exit can reverse or kill it if the user deselects mid-animation.
- Rapid input: a new pick, removal, Portion change or step change first jumps any running entrance to its end, tail included; nothing waits on a tail (amended by T60, anime motion design section 2).
- Replay (shared link, Surprise me, landing): one master timeline, seekable, capped at about 4 s (per-item durations compress to fit). "Skip" and tap-anywhere jump to the end.
- Idle detail: a faint steam wisp loop above the bowl.
- `prefers-reduced-motion`: entrances become a 150 ms fade; full coverage in Interaction details.
- Screen readers: an `aria-live="polite"` region announces each change ("Added jasmine rice, regular"). The bowl has a text summary of its contents. Sauce color is never the only signal; sauce name and components are always shown as text.

### Sauce station

Wireframes: [W17](../../wireframes/png/w17.png), [W06](../../wireframes/png/w06.png), [D01](../../wireframes/png/d01.png).

The Sauce step opens a sauce station: a cup in the center, five slots around it, presets in a row above.

| Slot | Picks | Examples |
|---|---|---|
| Base | exactly 1 | mayo, Kewpie, Greek yogurt, sour cream, tahini, peanut butter, olive oil, soy sauce, honey, salsa verde |
| Heat | 0 to 2 | sriracha, gochujang, chipotle in adobo, chili crisp, Frank's, chili flakes |
| Acid | 0 to 2 | lime, lemon, rice vinegar, apple cider vinegar, pickle brine |
| Sweet | 0 to 1 | honey, brown sugar, maple, orange juice, ketchup |
| Aromatics | 0 to 3 | garlic, ginger, dill, cilantro, scallion, sesame oil, cumin, smoked paprika, mirin |

39 components in total (tagged in Catalog, Ingredient list). A component belongs to exactly one slot (honey appears as two components: "honey" base and "honey" sweet).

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

Category totals at Regular: base 150 g, protein 160 g (raised from 130 g by T08 so every archetype clears 450 kcal), veg 120 g, 40 g per sauce. Each category total is split equally across its picks, then each pick is scaled by its portion multiplier (Light 0.5, Regular 1, Extra 1.5). Example: two bases, one Extra: 75 g x 1.5 = 113 g and 75 g. Sauces are not portioned in v1.

Sauce recipes: each component has a default `amount` and `unit` plus its `grams`. The sauce's components are scaled together so they total 40 g; displayed amounts are rounded to kitchen-friendly fractions (1/4 tsp, 1/2 tbsp, 1/4 cup steps). Servings multiplies every amount and the grocery list. Macros always show one bowl, with a "2 servings = 1,224 kcal" line when servings is over 1.

### Diet and allergens

Wireframes: [W04](../../wireframes/png/w04.png), [W12](../../wireframes/png/w12.png), [W18](../../wireframes/png/w18.png).

- Every ingredient and sauce component has `diet` (`vegan`, `vegetarian`, `omni`) and `allergens`. A bowl's diet is the least permissive of its parts; its allergens are the union.
- Plant proteins are first-class: tofu, tempeh, seitan, black beans, chickpeas, lentils; vegetarian adds eggs and paneer.
- Allergens: Peanut, Tree nut, Sesame, Soy, Gluten, Dairy, Egg, Fish, Shellfish. Data notes "check labels" (store soy sauce usually contains wheat; Kewpie contains egg).
- **Tags:** each allergen has a fixed tag: custom SVG icon, short label, color. Color is never the only signal; in compact spots the tag shows the icon with the label as accessible name. Tags inside ingredient cards are decorative (a card is already one big tap target); the legend opens from a "?" at the end of each step row and beside every standalone tag row. A bowl with none shows "No major allergens".
- **Where tags appear:** ingredient and sauce-component cards, the Reveal (next to the share actions), share images and story cards, the video end card, archetype pages; (M2) published bowl pages and feed cards.
- **Legend:** a "What do these mean?" button beside every tag row opens a popover listing all 9 tags with a one-line description. The legend is also on `/about`. Share images include a compact legend strip under the tags so the image stands alone.
- **Filter bar (builder):** diet chips (All, Vegan, Vegetarian) and "Free of" allergen chips (one per allergen; "Free of gluten" doubles as gluten-free). Active filters hide cards that contain the excluded items, sauce components and presets included. Filters are saved in localStorage.
  - An item already in the bowl that a new filter excludes stays in the bowl; its spot and the allergen row show a warning ("Contains sesame, which you filtered out") with a one-tap remove.
  - Surprise me and the archetype picker respect active filters; if no archetype fits, Surprise me builds a random valid bowl from the filtered catalog.
  - If filters leave a step with no options (for example no sauce base), the grid shows "Nothing fits your filters" with a "Clear filters" button.
- (M2) **Feed filter:** the same chips filter the feed (combinable, AND). Tapping a tag on any bowl or card opens the feed filtered to bowls free of that allergen. In M1, tapping a tag opens the legend.
- In M1, allergens and diet are derived in the browser by the shared catalog module; in M2 the server derives them from the bowl code and stores an allergen bitmask.

## Interaction details

### Navigation and history

- Routes: `/` landing, `/build` builder (steps are in history state, not the path), `/s/:code` shared bowl, `/bowls/:slug` archetype, `/about`, `/my`. The logo always goes to `/`.
- Step changes use `replaceState`. Opening any sheet or popover (sauce station, filters, legend, spot popover) and opening the Reveal use `pushState`, so phone Back and the iOS edge swipe close the open sheet first, then returns from Reveal to the builder, then leaves the builder. On `/s/:code`, Back from the Reveal goes to the landing.
- Start over, Remove and Surprise me (on a Reveal) show an "Undo" toast for 5 s instead of a confirm dialog.
- Installed to the home screen (standalone display mode) there is no browser Back button, so the header shows a back arrow on every route except `/` ([N01](../../wireframes/png/n01.png)).

### Mobile layout (375)

Wireframes: [F01](../../wireframes/png/f01.png), [F02](../../wireframes/png/f02.png), [F03](../../wireframes/png/f03.png).

- Use `100dvh` and safe-area insets. The body never scrolls in the builder; the card grid is the only scroll container (`overscroll-behavior: contain`, so no pull-to-refresh or scroll chaining), which also keeps the iOS address bar still.
- Zones at 375 x 812: safe area, header 44, bowl zone, meter 40, step tabs 40, step row 40 (rule text, legend "?", Filters), grid, action bar 60 plus the bottom inset. Spacing scale 4 / 8 / 12 / 16 / 24 / 32; 16 px side gutters.
- Bowl zone: 40% of the viewport before the first pick, 28% after, 112 px while the grid is scrolled past 24 px (bowl on the left, a one-line contents summary on the right). Scrolling back to the top or changing step expands it. Caps: 360 / 260 on phones 430 to 599 wide. Short phones (under 700 tall): 36% / 24% / 96 and the step row merges into the tabs row. Under 360 wide: "SBC" logo mark, kcal and protein only on cards, step counter dropped once the Reveal button shows. Phone landscape: two panes, it only has to work.
- Layout changes never tween height or width: the layout snaps to the new size in one frame and the bowl art and grid play from their old boxes with transforms (FLIP, 250 ms). Cards reserve their portion row, so selection never changes card height.
- Filter chips collapse behind one "Filters" button with a count badge, opening a bottom sheet.
- The sauce station is a bottom sheet that fills the screen below a 120 px strip of the bowl: cup pinned at the top, presets row (sideways scroll), then slot tabs (Base, Heat, Acid, Sweet, Aromatics), then a chip grid for the active slot.
- Next / Add to bowl live in a sticky thumb-zone bar with `env(safe-area-inset-bottom)` padding. Toasts appear 12 px above that bar. Everything repeated per bowl (pick, portion, Next) sits in the bottom half of the screen.
- Touch targets are at least 44 px; at least 8 px between a card's body and its portion control.
- The legend opens as a bottom sheet on mobile and a popover on desktop. The Reveal recipe card has its own scroll container; the bowl stays pinned. No smooth-scroll library.

### Cards and portions

Wireframes: [W03](../../wireframes/png/w03.png), [W19](../../wireframes/png/w19.png).

- The card's top is the ingredient's painted hero, full bleed, on the same painted linen as the bowl so the grid and the bowl read as one table. Tap a card body to select or deselect it. Unselected cards show the grams they would get if added. A selected card shows a check, and its reserved bottom row cross-fades from allergen tags to a 3-segment portion control (Light / Regular / Extra), a radio group with arrow keys. Tapping a segment sets the portion; it never deselects.
- Portion change tweens the portion's scale in the bowl (about 250 ms) and ticks the macros; the live region says "Chicken breast, extra, 195 g".

### Motion vocabulary

Reused everywhere, transform and opacity only (layout changes snap and FLIP; see Mobile layout):
- Press: scale 0.96, 80 ms, on every button and card.
- Swap: outgoing fade 100 ms, incoming stagger 30 ms (max 8 items staggered, the rest appear together). Used for step changes and filter changes; GSAP Flip for filter reflow only when 12 or fewer cards move.
- Toast: slide up 200 ms, 2 s hold (5 s with Undo), slide down. One at a time, newest replaces oldest. The timer pauses while the toast is hovered or focused, and the last Undo also stays in the step row until the next change, so keyboard and screen-reader users can reach it.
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

Tags are a neutral pill with dark text and the icon; the allergen color is only a left border or dot, so text contrast is at least 4.5:1 and the icon at least 3:1 on every background, including the share images. Compact tags are at least 24 px. Standalone tag rows (Reveal, archetype, published bowl) are tappable and open the legend; tags inside cards are not separate targets. No hover-only tooltips.

### Sound

On by default, but audio starts only after the first user gesture. Where supported, `navigator.audioSession.type = "ambient"`, so iOS respects the silent switch. The mute toggle is 44 px, labeled "Sound on/off" with `aria-pressed`. Haptics follow the same toggle.

### Reduced motion (full coverage)

Fades only. Counters jump to their value, no type-in (the name just appears), no wobble (the toast still shows), no goo, no idle loop, replays jump to the end, hero shows the finished bowl. Video export is unaffected (it renders its own timeline).

### Gestures

Wireframes: [W21](../../wireframes/png/w21.png).

Everything works by tap alone. Sheets follow a drag on the handle and close when released past 30% of their height or flicked down; tapping the scrim closes them too (the sauce in progress is kept as a draft). Preset and family chip rows scroll sideways with an edge fade. Not used: swipe between steps (it fights the iOS back swipe and the sideways rows), long-press, pinch, shake. `touch-action: manipulation` turns off double-tap zoom so fast taps register. Haptics (`navigator.vibrate`) only exist on Android Chrome; iPhone Safari has none.

### Desktop and keyboard

Wireframes: [D04](../../wireframes/png/d04.png).

Hovering a selected card highlights its portion and hovering a portion highlights its card; cards lift 2 px on hover. Hover never carries information touch users lack. Each card grid is one tab stop (roving tabindex): arrows move, Space or Enter picks, Tab reaches the portion control. Shortcuts: 1 to 4 jump to a step, N next, R reveal (when ready), Esc closes a panel or popover, M toggles sound, ? shows the list. Shortcut hints appear only after the first key press. Single-letter shortcuts are ignored while typing and can be turned off from the list (WCAG 2.1.4).

### First visit

Wireframes: [W01](../../wireframes/png/w01.png), [W02](../../wireframes/png/w02.png).

- Step 1 shows a one-line prompt ("Pick a base. Watch it drop.") that fades after the first pick.
- If there is no input for about 4 s on step 1, the first card wiggles once (not under reduced motion).
- Visitors from a shared link: the Reveal is labeled "Someone's slop bowl" until they edit or save it, and the primary action is "Remix this bowl" (opens it in the builder), with "Build your own" beside it.

### Reveal action grouping

Wireframes: [W07](../../wireframes/png/w07.png).

Three rows, one primary: Share row (Share image as primary, Share link, Download, Save video); Keep row (Save to My bowls, (M2) Post to the Slop Feed); Bowl row (Edit bowl, Surprise me, Start over as a text link). Exception: on a shared bowl (`/s/`, not yet edited or saved), "Remix this bowl" is the primary and Share image becomes secondary.

### Empty, loading and error states

Wireframes: [W10](../../wireframes/png/w10.png), [W11](../../wireframes/png/w11.png), [W20](../../wireframes/png/w20.png).

- Loading: the shell paints the header and skeletons at their final sizes; no spinners in the builder. A card whose art fails keeps working with its dominant color and name.

- Share buttons show a short spinner if the image Blobs are not ready yet, then proceed.
- Web Share cancelled: nothing. Web Share or clipboard denied, export render failure, storage full: a toast with a short reason and Retry where it makes sense.
- Image upload and analytics failures are silent (logged to the console only).
- Fonts: text renders with a system fallback; the export render waits on `document.fonts.ready` (2 s timeout, then fallback font).
- My bowls empty state: the empty painted bowl, "Nothing yet", and "Build your bowl".
- Offline: no service worker in v1. While offline, a banner under the header (polite live region) says building still works; everything already loaded keeps working, including sharing the link and image. Only the link-preview upload waits and retries once back online.
- Video export failure: a toast with "Save image" and "Retry". Never downloads anything unasked.

## Catalog

Wireframes: [W13](../../wireframes/png/w13.png).

v1 size (trimmed from research to keep photo sourcing bounded):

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
- Sauce components: 39, listed with their tags in Ingredient list below. Presets: 20.
- Eggs and paneer use per-100 g macros like everything else; 1 large egg = 50 g, and portions are in grams.

### Ingredient list (tagged)

Wireframes: [F04](../../wireframes/png/f04.png).

The source of truth for `src/data`. Every item carries the same tags: **category** (the builder step it belongs to; each item is in exactly one), **group** (protein family or sauce slot), **food type** (what the item is), **prep** (how it is served), **form** (its animation, see Animation choreography), **diet**, **allergens** and **aisle** (grocery list section). The art brief says what the portion must show (written for piles and pieces; the briefs stand, and the portion is one arranged serving of them). Codes are assigned in table order at the catalog freeze (build step 1), ingredients first, then sauce components.

**Bases** (category: base)

| Item | id | Food type | Prep | Form | Diet | Allergens | Aisle | Art brief |
|---|---|---|---|---|---|---|---|---|
| Jasmine rice | `rice-jasmine` | grain | steamed | grain | vegan | none | pantry | fluffy white mound / small grain clusters |
| Brown rice | `rice-brown` | grain | steamed | grain | vegan | none | pantry | tan mound with visible grains / clusters |
| Sushi rice | `rice-sushi` | grain | seasoned | grain | vegan | none | pantry | glossy sticky mound / sticky clumps |
| Crispy potatoes | `potato-crispy` | tuber | roasted | chunk | vegan | none | produce | golden cubes, crisp edges / single cubes |
| Sweet potato | `sweet-potato` | tuber | roasted | chunk | vegan | none | produce | caramelized orange cubes / single cubes |
| Quinoa | `quinoa` | grain | simmered | grain | vegan | none | pantry | fluffy mixed-color mound / clusters |
| Rice noodles | `noodle-rice` | noodle | boiled | shred | vegan | none | pantry | loose glossy nest / single strands |
| Couscous | `couscous` | grain | steamed | grain | vegan | gluten | pantry | fluffy pale mound / clusters |

**Proteins** (category: protein)

| Item | id | Group | Food type | Prep | Form | Diet | Allergens | Aisle | Art brief |
|---|---|---|---|---|---|---|---|---|---|
| Chicken breast | `chicken-breast` | poultry | poultry | grilled | chunk | omni | none | protein | grill-marked cubes / single cubes |
| Chicken thigh | `chicken-thigh` | poultry | poultry | seared | chunk | omni | none | protein | browned, glossy bite-size pieces / single pieces |
| Ground turkey | `turkey-ground` | poultry | poultry | browned | chunk | omni | none | protein | browned crumbles / small crumbles |
| Ground beef | `beef-ground` | beef | red meat | browned | chunk | omni | none | protein | browned crumbles / small crumbles |
| Steak | `steak` | beef | red meat | seared, sliced | slice | omni | none | protein | fanned slices with pink centers / single slices |
| Pork sausage | `sausage-pork` | pork | pork | seared | slice | omni | none | protein | browned coins / single coins |
| Salmon | `salmon` | seafood | fish | roasted | slice | omni | fish | protein | flaky fillet pieces / single flakes |
| Shrimp | `shrimp` | seafood | shellfish | sauteed | chunk | omni | shellfish | protein | pink curled shrimp / single shrimp |
| Tuna | `tuna` | seafood | fish | raw (poke) | chunk | omni | fish | protein | deep red poke cubes / single cubes |
| Tofu | `tofu` | soy-seitan | soy | crispy | chunk | vegan | soy | protein | golden cubes / single cubes |
| Tempeh | `tempeh` | soy-seitan | soy | pan-fried | slice | vegan | soy | protein | browned slabs / single slabs |
| Seitan | `seitan` | soy-seitan | wheat gluten | seared | chunk | vegan | gluten | protein | seared strips / single strips |
| Black beans | `beans-black` | beans-legumes | legume | simmered | round | vegan | none | pantry | glossy beans / single beans |
| Chickpeas | `chickpeas` | beans-legumes | legume | roasted | round | vegan | none | pantry | golden roasted chickpeas / single chickpeas |
| Lentils | `lentils` | beans-legumes | legume | simmered | grain | vegan | none | pantry | green-brown mound / small clusters |
| Eggs | `eggs` | eggs-dairy | egg | jammy, halved | slice | vegetarian | egg | protein | halved jammy eggs / single halves |
| Paneer | `paneer` | eggs-dairy | cheese | seared | chunk | vegetarian | dairy | protein | browned cubes / single cubes |

**Veggies** (category: veg)

| Item | id | Food type | Prep | Form | Diet | Allergens | Aisle | Art brief |
|---|---|---|---|---|---|---|---|---|
| Cucumber | `cucumber` | vegetable | raw | slice | vegan | none | produce | half-moons / single half-moons |
| Avocado | `avocado` | fruit | raw | slice | vegan | none | produce | fanned slices / single slices |
| Snap peas | `snap-peas` | legume pod | raw | slice | vegan | none | produce | bias-cut pods / single pods |
| Fajita peppers and onion | `fajita-veg` | vegetable | charred | slice | vegan | none | produce | charred strips, mixed colors / single strips |
| Shredded carrot | `carrot` | root vegetable | raw | shred | vegan | none | produce | bright orange shreds / small tufts |
| Red cabbage | `cabbage-red` | brassica | raw | shred | vegan | none | produce | purple shreds / small tufts |
| Romaine | `romaine` | leafy green | raw | shred | vegan | none | produce | crisp chopped ribbons / single ribbons |
| Pickled red onion | `onion-pickled` | allium | pickled | shred | vegan | none | produce | bright pink rings / single rings |
| Kimchi | `kimchi` | fermented vegetable | fermented | shred | omni | fish, shellfish | produce | red-glazed cabbage / single leaves |
| Cherry tomato | `tomato-cherry` | fruit | raw | round | vegan | none | produce | glossy halves / single halves |
| Corn | `corn` | grain vegetable | charred | round | vegan | none | produce | charred kernels / kernel clusters |
| Edamame | `edamame` | legume | steamed | round | vegan | soy | produce | shelled bright green beans / single beans |
| Broccoli | `broccoli` | brassica | roasted | floret | vegan | none | produce | florets with charred tips / single florets |
| Pico de gallo | `pico` | fresh salsa | raw | chunk | vegan | none | produce | diced tomato, onion, cilantro / small spoonfuls |

Kimchi is tagged as traditional kimchi (made with fish sauce and salted shrimp), so the vegetarian and vegan filters hide it and fish and shellfish warnings show. A vegan kimchi could be added later as its own item.

**Sauce components** (category: sauce; group = slot)

Sauce station chips show a painted ramekin of each component, seen straight down. The sauce in the cup and the bowl is drawn as vector, painted to match.

| Component | id | Slot | Style | Diet | Allergens | Aisle | Used by presets |
|---|---|---|---|---|---|---|---|
| Mayo | `s-mayo` | base | drizzle | vegetarian | egg | pantry | gochujang mayo, yum yum, chipotle mayo, garlic aioli |
| Kewpie mayo | `s-kewpie` | base | drizzle | vegetarian | egg | pantry | spicy mayo |
| Greek yogurt | `s-yogurt` | base | dollop | vegetarian | dairy | protein | tzatziki, yogurt ranch, buffalo ranch |
| Sour cream | `s-sour-cream` | base | dollop | vegetarian | dairy | protein | chipotle crema |
| Tahini | `s-tahini` | base | drizzle | vegan | sesame | pantry | lemon tahini |
| Peanut butter | `s-peanut-butter` | base | drizzle | vegan | peanut | pantry | peanut sauce |
| Olive oil | `s-olive-oil` | base | drizzle | vegan | none | pantry | cilantro lime |
| Soy sauce | `s-soy` | base | drizzle | vegan | soy, gluten | pantry | teriyaki, gochujang glaze, honey garlic, sesame ginger, orange glaze, chili crisp lime |
| Honey (base) | `s-honey-base` | base | drizzle | vegetarian | none | pantry | hot honey |
| Salsa verde | `s-salsa-verde` | base | dollop | vegan | none | pantry | salsa verde |
| Sriracha | `s-sriracha` | heat | | vegan | none | pantry | spicy mayo, peanut sauce |
| Gochujang | `s-gochujang` | heat | | vegan | soy, gluten | pantry | gochujang mayo, gochujang glaze |
| Chipotle in adobo | `s-chipotle` | heat | | vegan | none | pantry | chipotle mayo, chipotle crema |
| Chili crisp | `s-chili-crisp` | heat | | vegan | soy | pantry | chili crisp lime |
| Buffalo hot sauce | `s-buffalo` | heat | | vegan | none | pantry | buffalo ranch |
| Chili flakes | `s-chili-flakes` | heat | | vegan | none | pantry | hot honey |
| Jalapeno | `s-jalapeno` | heat | | vegan | none | produce | |
| Lime | `s-lime` | acid | | vegan | none | produce | spicy mayo, chipotle mayo, chipotle crema, peanut sauce, chili crisp lime, cilantro lime, salsa verde |
| Lemon | `s-lemon` | acid | | vegan | none | produce | garlic aioli, tzatziki, lemon tahini |
| Rice vinegar | `s-rice-vinegar` | acid | | vegan | none | pantry | gochujang mayo, yum yum, gochujang glaze, honey garlic, sesame ginger, orange glaze |
| Apple cider vinegar | `s-cider-vinegar` | acid | | vegan | none | pantry | hot honey |
| Pickle brine | `s-pickle-brine` | acid | | vegan | none | pantry | yogurt ranch |
| Honey | `s-honey` | sweet | | vegetarian | none | pantry | chipotle crema, peanut sauce, teriyaki, gochujang glaze, honey garlic, sesame ginger, cilantro lime |
| Brown sugar | `s-brown-sugar` | sweet | | vegan | none | pantry | |
| Maple syrup | `s-maple` | sweet | | vegan | none | pantry | |
| Orange juice | `s-orange-juice` | sweet | | vegan | none | produce | orange glaze |
| Ketchup | `s-ketchup` | sweet | | vegan | none | pantry | yum yum |
| Garlic | `s-garlic` | aromatic | | vegan | none | produce | 14 presets |
| Ginger | `s-ginger` | aromatic | | vegan | none | produce | peanut sauce, teriyaki, sesame ginger, orange glaze |
| Dill | `s-dill` | aromatic | | vegan | none | produce | tzatziki, yogurt ranch, buffalo ranch |
| Cilantro | `s-cilantro` | aromatic | | vegan | none | produce | cilantro lime, salsa verde |
| Scallion | `s-scallion` | aromatic | | vegan | none | produce | |
| Sesame oil | `s-sesame-oil` | aromatic | | vegan | sesame | pantry | gochujang mayo, gochujang glaze, sesame ginger |
| Cumin | `s-cumin` | aromatic | | vegan | none | pantry | chipotle crema |
| Smoked paprika | `s-paprika` | aromatic | | vegan | none | pantry | yum yum |
| Mirin | `s-mirin` | aromatic | | vegan | none | pantry | teriyaki |
| Onion powder | `s-onion-powder` | aromatic | | vegan | none | pantry | yogurt ranch, buffalo ranch |
| Grated cucumber | `s-cucumber` | aromatic | | vegan | none | produce | tzatziki |
| Sesame seeds | `s-sesame-seeds` | aromatic | | vegan | sesame | pantry | |

39 components: 10 base, 7 heat, 5 acid, 5 sweet, 12 aromatic. Soy sauce is a base, so soy-forward glazes use it as their base and stay within the slot rules.

Preset recipes (component ids without the `s-` prefix):

| Preset | Components |
|---|---|
| Spicy mayo | kewpie, sriracha, lime |
| Gochujang mayo | mayo, gochujang, rice-vinegar, sesame-oil, garlic |
| Yum yum | mayo, ketchup, rice-vinegar, garlic, paprika |
| Chipotle mayo | mayo, chipotle, lime, garlic |
| Garlic aioli | mayo, lemon, garlic |
| Chipotle crema | sour-cream, chipotle, lime, honey, garlic, cumin |
| Tzatziki | yogurt, lemon, garlic, dill, cucumber |
| Yogurt ranch | yogurt, pickle-brine, dill, garlic, onion-powder |
| Buffalo ranch | yogurt, buffalo, dill, garlic, onion-powder |
| Lemon tahini | tahini, lemon, garlic |
| Peanut sauce | peanut-butter, sriracha, lime, honey, ginger, garlic |
| Teriyaki | soy, honey, mirin, ginger, garlic |
| Gochujang glaze | soy, gochujang, rice-vinegar, honey, sesame-oil, garlic |
| Honey garlic | soy, honey, rice-vinegar, garlic |
| Sesame ginger | soy, rice-vinegar, honey, sesame-oil, ginger |
| Orange glaze | soy, orange-juice, rice-vinegar, ginger |
| Hot honey | honey-base, chili-flakes, cider-vinegar |
| Chili crisp lime | soy, chili-crisp, lime |
| Cilantro lime | olive-oil, lime, honey, cilantro, garlic |
| Salsa verde | salsa-verde, lime, cilantro |

A matcher test asserts every preset resolves to its own name. Allergens on packaged components (chili crisp, gochujang, kimchi) vary by brand; the About page already says allergen data is approximate.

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
- **Link previews:** the Worker uses HTMLRewriter on `/s/<code>` (and, M2, `/b/<id>`) to inject `og:title` (bowl name), `og:description` (ingredients, kcal / P / C / F, allergens; rating if published) and `og:image` = `/img/v<ART_VERSION>/<code>.jpg`. It decodes the code with the shared codec, so `/s/` needs no database read. `ART_VERSION` is a shared constant.
- **Unique-bowl image cache (owner's idea):** each unique bowl's 1200x630 preview is rendered once in a browser and stored, keyed by art version and code. Timing: when the Reveal mounts (after its intro animation, in an idle callback), the browser first checks a localStorage list of codes it already uploaded (skip if present), then `HEAD /img/v<ART_VERSION>/<code>.jpg`. HEAD returns 404 when no stored image exists (GET serves the fallback image, HEAD never does). On 404 it renders the preview, gets a Turnstile token on demand (`turnstile.execute`, invisible widget, no user gesture needed), and uploads (`PUT /api/img/v<ART_VERSION>/<code>`; the Worker rejects a version that is not the current `ART_VERSION`, so a stale bundle cannot store old art under a new key). This happens before the user usually reaches Share, so the first crawler hit almost always finds the real image. If a share beats the upload, the platform may cache the fallback; accepted. Storage: R2 or the D1 blob table (decided before the Worker task starts). `/img/...` serves from storage with `Cache-Control: public, max-age=31536000, immutable` (the Cache API is not used; it is a no-op on `workers.dev`). If nothing is stored, it serves one of 8 pre-rendered fallback images (one per protein family plus a generic one, short cache), generated at build time by a Node script from the art module.
- **Upload guards:** Turnstile token verified (action `img`, `cdata` = code); code valid per Codec and canonical (re-encoding the decoded bowl must give the same string); JPEG (magic bytes, exactly 1200x630 from the frame header, quality about 80), max 200 KB; first write wins via an atomic conditional write (no overwrite); limits and global caps in Security and abuse. Previews are JPEG because the art is painted and full color; if a render is still over the cap, it is re-encoded once at lower quality, then skipped and the fallback serves. Admin `DELETE /api/img/v:ver/:code`. Accepted risk: the server cannot verify the pixels match the bowl; bounded by the caps, admin delete, and the archetype seeding below.
- **Archetype images are seeded, not uploaded:** at deploy, a build script renders the 12 archetype previews (and the 8 fallbacks and archetype page OG images) in Node with `@resvg/resvg-js` (art inlined as data URIs, the same as the browser export) from the same art module, and writes them to storage. Those keys are on a deny list for `PUT`, so nobody can replace them.
- **Image cards:** story 1080x1920 and square 1080x1080: bowl, name, ingredients, kcal / P / C / F, allergen tags with legend strip, site URL printed on the image. Rendered when the Reveal mounts and held as Blobs, so share actions are synchronous inside the user gesture.
- **Share actions:**
  - "Share image": if `navigator.canShare({ files: [png] })`, share the story PNG with `text` = name + URL (some apps, such as Instagram stories, drop the text; the URL printed on the image covers that). Otherwise (most desktop browsers) it opens a small share sheet, a popover on desktop, with the link, Copy link, Download square, Download story and Save video ([W20](../../wireframes/png/w20.png)). Where files can be shared, "Save video" shares the MP4 to the share sheet instead of downloading (that is how it reaches the iPhone camera roll) and is labeled "Share video".
  - "Share link": `navigator.share({ title, url })` where available, else copy to clipboard with a toast.
  - Both are separate buttons so neither path hides the other.
- **Default OG:** the home page has a branded OG image and description.

### Export render

One mechanism for everything turned into pixels: an offscreen (hidden, `aria-hidden`) DOM copy of the bowl SVG in "export mode": same art components and the same GSAP timeline code, but no goo filter, no CSS-dependent styling, inline attributes only. Art images in export mode are inlined as data URIs (an SVG loaded as an image cannot fetch external files), taken from the already-decoded asset cache. To get a bitmap: serialize with `XMLSerializer`, wrap in a Blob URL, decode with `Image.decode()` (or `createImageBitmap`), `drawImage` to a canvas, then draw text and tags on the canvas with the site font loaded via `document.fonts`. Images use the timeline's end state; video frames seek the paused export timeline. Motion is never defined twice.

### Video export

"Save video" (lazy-loaded): seek the export copy's master replay timeline at 30 fps, rasterize each frame as above onto a 1080x1920 canvas, encode with WebCodecs `VideoEncoder` (H.264) into MP4 via a small muxer (such as `mp4-muxer`). Fallback: play the timeline in real time and record the canvas with `MediaRecorder`, using whatever container the browser supports (MP4 on Safari, WebM elsewhere). Structure (about 6 s): a 0.5 s hook frame (the finished bowl with its name, so swipers see the payoff first), then the build replay, then a 1.5 s end card (name, kcal / P / C / F, allergen tags, URL). Feature-detected; hidden when neither path works. A cancellable progress ring shows during encoding.

Spike (runs in parallel with M1 UI work, since nothing else depends on it): on an iPhone 12-class device, 180 frames encode in 10 s or less and the file uploads and plays in Instagram and TikTok. Images make each rasterized frame heavier; if per-frame SVG rasterizing is the bottleneck, draw the image layers straight onto the canvas from the decoded images (positions read from the same timeline) and rasterize only the vector sauce layer. If WebCodecs fails on iOS, use the MediaRecorder MP4 path there.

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
| M1 | GET | `/img/v:ver/:code.jpg` | stored image or protein-family fallback |
| M1 | HEAD | `/img/v:ver/:code.jpg` | 200 if stored, 404 if not (never the fallback) |
| M1 | PUT | `/api/img/v:ver/:code` | JPEG body, Turnstile token header; guarded as in Sharing |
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
-- with one table: images(key TEXT PRIMARY KEY, jpg BLOB NOT NULL, bytes INTEGER NOT NULL, created_at INTEGER NOT NULL).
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
type FoodType = "grain" | "tuber" | "noodle" | "poultry" | "red meat" | "pork" | "fish" | "shellfish" | "soy"
  | "wheat gluten" | "legume" | "legume pod" | "egg" | "cheese" | "vegetable" | "root vegetable" | "brassica"
  | "leafy green" | "allium" | "fruit" | "grain vegetable" | "fermented vegetable" | "fresh salsa";

type Ingredient = {
  id: string;              // stable string key for UI and tests, e.g. "rice-jas"
  code: number;            // permanent numeric id used by the share codec
  name: string;
  step: "base" | "protein" | "veg";
  diet: Diet;
  allergens: Allergen[];
  family?: ProteinFamily;  // protein step only
  foodType: FoodType;      // what the item is
  prep: string;            // how it is served: "steamed", "roasted", "raw (poke)", ...
  form: Form;
  // art comes from the generated manifest (src/art/manifest.ts), keyed by id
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

type Img = { src: string; w: number; h: number };  // WebP, 2x
type ArtEntry = {
  id: string;              // ingredient or sauce component id
  hero: Img;               // card art: composited on painted linen
  portion?: Img;           // a topping's one arranged portion cutout, set whole in its spot
  base?: Img;              // a base generated in the bowl, filling it
  dominant: string;        // average color, used for the loading placeholder
  credit: { kind: "stock" | "generated"; source: string; author?: string; license: string; prompt?: string };
};

type Portion = "light" | "regular" | "extra";
type Pick = { id: string; portion: Portion };
type Sauce = string[];     // component ids
type Bowl = { base: Pick[]; protein: Pick[]; veg: Pick[]; sauces: Sauce[] };
```

## Codec

- Every ingredient and sauce component has a permanent numeric `code` in an append-only registry (`src/data/registry.ts`): never reorder, never reuse; retired items stay with `retired: true`. UI order is independent of codes. A test fails if any existing code changes.
- Codes are 1 byte (0 to 255) across ingredients and sauce components; going past 255 requires codec version 2. Max components per sauce: 9 (1 base + 2 heat + 2 acid + 1 sweet + 3 aromatics).
- Format: 1-byte codec version; then for each step (base, protein, veg) a pick count followed by each pick as its code plus a 2-bit portion (00 light, 01 regular, 10 extra; 11 invalid); then a sauce count, and for each sauce a component count plus component codes; base64url.
- Identity includes order: pick order (it sets spot order and which base is on which half) and sauce order (sauce 2 draws over sauce 1) are part of the bowl. Only components within a sauce are sorted by code. The same bowl built in a different order is a different bowl and a different code; M2 publish is idempotent on the exact code.
- Presets are never stored; names are re-derived by the matcher, so renaming a preset is safe.
- Validation before decode: max 96 characters (the worst case, 8 picks and 2 nine-component sauces, is about 50; a test asserts the worst case fits), base64url alphabet only. Then: known codec version, every code in the registry, portions valid, selection rules met. Retired items still decode and render (they are only hidden from picking). Anything else is an invalid code.
- Invalid code behavior: the Worker returns 200 with the default OG tags; the SPA shows "This bowl hit the floor" with "Build your own". The site-health check uses a known valid code.
- No compression dependency.

## Ingredient art

Wireframes: [F04](../../wireframes/png/f04.png).

Decided 2026-12-01, revised 2026-12-09 to the approved brand guide (`docs/brand/brand-guidelines.md`, section 7, which holds the style block, prompts and the full checklist): ingredients are hand-drawn, cel-shaded anime-style food, generated, cut out and layered into the bowl. One generated style themes the whole site; stock photos and paint never sit side by side. The goal is unchanged: every bowl looks like something you would want to eat. The bowl and the cards sit on the same painted linen, with one consistent soft shadow, like real objects on a table.

Asset kit per ingredient (one image per item, plus its hero):
- **Hero:** composited, not generated: the portion cutout (or a sauce ramekin) scaled to fill the square on a crop of the painted linen; a base's hero is a crop from inside the rim of its base-in-bowl image.
- **Portion** (toppings): one arranged portion cutout, set whole in its spot on the bowl's ring and scaled for Light / Regular / Extra.
- **Base** (bases): one base-in-bowl image, the base filling the painted bowl, cut out with the bowl.

There are no piles, no pieces and no atlas: the bowl is composed from whole portions (Bowl composition).

Shared assets: the painted ceramic bowl (top-down), the painted linen tile, the sauce cup and squeeze bottle, and one painted ramekin per sauce component. Steam, the 9 allergen icons and all sauce liquid stay vector.

Art direction (every asset passes all of these before it ships; the brand guide's fixed visual rules are the full list):
- Straight top-down angle (90 degrees), so portions, the base and the bowl line up. No 3/4 angles.
- Light from the upper left on every asset; no cast shadows in the art, and the app draws one shared shadow.
- Fresh and appetizing: rich, warm, natural painted color, crisp shine marks where the food is wet or oily. Nothing grey, wilted, dried out or overcooked.
- Only the ingredient itself: no hands, utensils, packaging, logos, text, or garnish that is not part of the item.
- Painted color, warm and consistent by prompt; the normalization pass still runs.
- Clean cutout edges with no halo, checked on cream, ink and the accent color.
- Generated at 768 px for portions, bases and sauce gear, 1024 px for the empty bowl and linen.

Source: **generated only**, with FLUX.1-schnell (Apache-2.0, commercial use of output allowed) run locally on the owner's machine (D-ImageGen). Generation happens offline while building assets, never in the app. Each generated asset records its model, quantization, steps, size, seed, full prompt and date.

Every asset has a kit sidecar `src/art/kits/<id>/kit.json` with its generator, prompt and generation record (model, quantization, steps, size, seed, date and the pipeline choices). `src/art/manifest.ts` (see `ArtEntry` in Data model) and the per-asset credits (`src/art/credits.json`, shown on `/about` and in `dist/credits.txt`) are generated from the sidecars at build time (revised 2026-12-02 so that parallel art tasks never edit one shared file). Original files stay out of the repo (the generation record reproduces them); the repo holds only processed outputs.

**Placeholders (in the repo now).** Until the processed kits exist, `src/art/placeholders/` holds one 640x640 WebP per ingredient plus the bowl and linen (uncut Wikimedia Commons photos, credited in `docs/credits.md`), and `src/art/placeholders/sauces/<id>.svg` holds a labeled bottle per sauce component (generated by `scripts/art/placeholder-bottles.mjs`). The wireframes use them. The app may use them as heroes and sauce chips during the build; they never pass the art checklist and are replaced item by item as real kits land.

Pipeline (`scripts/art/`): original, then background removal (flood-fill cutout on the flat ground), then color normalization, trim, resize, then WebP export at 2x with a 1x variant, then heroes composited on the linen, then the manifest with sizes and dominant colors. The pipeline is rerunnable from the originals.

Placement and determinism: positions are the fixed spots on the ring (Bowl composition). A seeded random (seed from the item id and its spot, revised 2026-12-02 from "the bowl code" because a partial bowl has no code and a whole-code seed would reshuffle every portion on each pick) picks only a small rotation and scale jitter for the one portion, so a bowl looks identical across reloads, share links and the export render.

Size budget (2x WebP): hero 320 px square, 25 KB or less; portion cutout 384 px, 45 KB or less; base-in-bowl image 640 px, 60 KB or less; bowl 60 KB or less; linen tile 20 KB or less. About 70 KB per ingredient, never loaded at once: a step's heroes load with the step (lazily below the first two rows), and an ingredient's portion or base preloads in idle time once its card is on screen. A pick whose portion or base is not decoded yet waits up to 300 ms, then plays with a dominant-color placeholder that swaps in when ready. A card whose art fails shows its dominant color and the name.

## Tech stack

- Vite + React + TypeScript.
- GSAP core plus DrawSVGPlugin, Flip, `@gsap/react` (`useGSAP`).
- State: one `useReducer` bowl store in context. No external state library. Client routing: a small router for `/`, `/build`, `/s/:code`, `/bowls/:slug`, `/about`, `/my`, (M2) `/feed`, `/b/:id`.
- Cloudflare Worker (Wrangler) with the static assets binding for the built SPA and prerendered archetype pages; R2; D1; Turnstile. Routing: Hono or hand-rolled (builder's call).
  - `wrangler.jsonc` assets: `not_found_handling: "single-page-application"`, `html_handling: "auto-trailing-slash"` (so `/bowls/x` serves `/bowls/x/index.html`), and `run_worker_first: ["/s/*", "/b/*", "/img/*", "/api/*"]`. A daily cron trigger cleans the `limits` table. For `/s/` and `/b/`, the Worker fetches `index.html` through `env.ASSETS` and runs HTMLRewriter on it.
  - The Worker imports the same `src/data` and `src/lib` modules as the SPA (codec, catalog, macros, name generator), so derived values match exactly. Check the Worker bundle stays well under the 3 MB free limit and the `/s/` path under 10 ms CPU.
- GSAP is used under its standard no-charge license (all plugins included since 3.13); noted in `docs/credits.md`.
- `ART_VERSION` is generated at build time: the first 8 hex characters of a SHA-256 over every input to a rendered preview: `src/art/**` (excluding generated files), `src/data/**`, the color-mix, name and placement modules, the token constants and the fonts. Any art change produces a new version automatically, and the SPA and the Worker come from one build, so they always agree. (Revised 2026-12-02 from a hand-bumped number with a hash test, which made parallel art PRs conflict.)
- Shared TS modules (`src/data`, `src/lib`, `src/art`) imported by the SPA, the Worker, and the build scripts.
- Vitest for pure logic: codec round trip and canonical form, registry stability, sauce matcher, color mix, grams and portions, fraction rounding, macros, diet and allergen derivation, name determinism, Bayesian score. Worker tests with `@cloudflare/vitest-pool-workers` against local D1 and R2.
- Playwright smoke test: build a bowl, share link round trip, filters; M2 adds publish and rate.
- GitHub Actions: build, lint, test; deploy with `wrangler deploy` and D1 migrations.
- Turnstile uses Cloudflare's test keys locally and in CI.

## Performance and accessibility budget

- 60 fps on a mid-range phone during entrances; about 150 SVG nodes max in the bowl; no image decodes during an entrance (verify in the spike).
- Ingredient art within the size budget in Ingredient art; art images never block first paint or the LCP element.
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
    art/         manifest (generated), processed art, spot placement, sauce drawing, allergen icons, export render
    motion/      entrance/exit timelines per form, registry, replay
    audio/       sound engine
    components/  Bowl, ProteinMeter, StepTabs, FilterBar, IngredientCard, SauceStation,
                 Reveal, MacroPanel, AllergenTags, Legend, ShareSheet, GroceryList, MyBowls,
                 (M2) Feed, Spoons
    App.tsx
  worker/        index.ts (router, HTMLRewriter meta), api/, db/
  migrations/    D1 SQL migrations
  scripts/       art pipeline (art/); prerender archetype pages; render archetype, fallback and OG images with @resvg/resvg-js; seed storage; sitemap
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
- **Image cache versioning:** `ART_VERSION` changes automatically whenever any input to a rendered preview changes (art, catalog data, color mix, names, tokens, fonts). Old previews then fall back until they are re-uploaded, and old objects are deleted by a one-off script.

## Risks and spikes

- **Video export on iOS:** WebCodecs H.264 support and per-frame SVG rasterizing speed. See the spike in Video export.
- **SVG node count on low-end phones:** profile 6 spots at Extra portions early; adjust the cap.
- **R2 enablement:** R2 needs a payment method on the Cloudflare account even on the free tier. If the owner does not want that, use the D1 blob fallback.

## Install and native apps

Wireframes: [N01](../../wireframes/png/n01.png), [N02](../../wireframes/png/n02.png).

M1 is a website that installs to the home screen. It ships a web app manifest (name "Slop Bowl Club", short_name "Slop Club", display standalone, start_url `/?src=app`, brand theme and background colors, 192 / 512 / maskable icons, portrait preferred but not locked). An install card appears on My bowls only after a second saved bowl, never on first visit or as a popup; "Not now" hides it for 30 days. Android Chrome uses the saved `beforeinstallprompt`; iPhone gets a 3-step "Add to Home Screen" sheet. Verify during the build whether Chrome still needs a service worker for the install prompt; if so, ship a minimal one.

Native iOS and Android apps are later and would wrap the same build with Capacitor rather than a rewrite. To keep that cheap, M1 puts platform features behind small adapters: share, download, haptics, storage, back handling, deep links and audio session. In a native shell these map to the native share sheet, Save to Photos, the Haptics plugin (iPhone included), the Preferences plugin, the Android back button, Universal Links / App Links for `/s/:code`, and a native ambient audio session. Video export runs as-is in the webview but its spike must be re-run there. Store risk: Apple rejects apps that are only a website (guideline 4.2), so native share, haptics, saving to Photos and offline launch are what make the case. Decide after M1 has real users.

## Later (not in M1 or M2)

- Cooking notes per ingredient.
- Imperial units toggle (oz and cups).
- Remix with "remixed from" attribution.
- Bowl of the day daily challenge.
- Toppings step.
- Sauce portions.
- Offline relaunch (service worker caching the app shell), then the native iOS and Android apps (see Install and native apps).

## Build order (for the plan)

1. Catalog freeze, registry, codec, macros, grams, matcher, with the golden archetype test.
2. Art and motion spike: the art pipeline on 3 ingredients (one stock, one generated, one grain base), wedges with Flip, piece drops, goo, decode time and memory on a phone. Then source and process the full catalog against the art checklist.
3. Builder UI (steps, cards, filters, bowl, meter, sauce station, Reveal).
4. Worker: assets routing, `/s/` meta, image cache, events (storage choice made before this step).
5. Sharing: export render, image cards, share actions, upload.
6. Landing, My bowls, meal prep, sound, archetype pages, about, monitoring.
7. Video export (its spike can run any time from step 2 on).
8. M2.

## Open decisions for the owner

- Name decided 2026-11-30: **Slop Bowl Club**. Domains `slopbowlclub.com` / `.app` / `.co` and handles @slopbowlclub on Instagram, TikTok and X were all unregistered on 2026-11-30; the owner registers and claims them. "Slop Bowl" alone was rejected: slopbowl.com is a live iOS app ("Slop Bowl", AI cooking assistant, registered 2025-03) and the @slopbowl handles are taken. No "SLOP BOWL" mark found in third-party trademark aggregators; a direct USPTO search was not completed. Until the domain is attached, the site runs on `slop-bowl-club.<account>.workers.dev`.
- Brand direction (logo, palette, voice). Does not block M1.
- Image generator for the assets stock cannot cover: must be free and allow commercial use of its output. Needed before build step 2 finishes.
- Image storage: R2 (needs a payment method on the Cloudflare account; the global caps keep it inside the free tier) or a separate D1 database for blobs (500 MB, about 2,500 images at 200 KB, then fallbacks). Must be decided before build step 4. Recommendation: R2.

## Left to the builder

- Palette, typography and brand look within "bright, playful, appetizing, not grungy", until the owner decides.
- Exact easing curves and durations.
- Copy, microcopy, and the name word lists.
- Which generated seed is used for each item, within the art checklist.
