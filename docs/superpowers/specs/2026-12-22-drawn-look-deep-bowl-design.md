# Drawn look and deep bowl: design

**Date:** 2026-12-22. **Status:** approved by the owner, 2026-12-22.
**Owner direction:** 2026-12-22, after rejecting a painted landscape backdrop. The owner saw mockup 2 ([desktop](2026-12-22-assets/mockup-desktop.jpg), [phone](2026-12-22-assets/mockup-phone.jpg)) and asked for this document.
**Changes:** brand guide principle and sections 3, 5, 6, 7, 8, 9 and 12; the design spec's Bowl composition, Animation choreography, Ingredient art and Sharing passages; contracts C6, C7 and C8; every bowl renderer; every component's frame; most visual baselines.

Sections marked **(owner)** record what the owner asked for. Everything else is a proposal, and the choices most worth checking are listed under Calls made while writing.

## Intent (owner)

Two things are wrong with the site today:

- **The bowl is flat.** It is seen from straight above, so it reads as a 2D diagram. It should look almost like a rendered object in a video game: the camera slightly above the bowl, looking over the food, with real depth and the bottom of the bowl visible.
- **Only the food is drawn.** The interface around it is plain web UI. Every element and component should belong to the same hand-drawn animated-film world as the food.

The page itself stays simple and clean. There is no scenery.

## Goals

1. One bowl, seen from slightly above, with its side wall and foot visible, everywhere a bowl appears: builder, landing, Reveal, recipe pages, My bowls, feed, published and shared pages, share cards, link previews and video.
2. Any combination still works: 1 or 2 bases, 1 or 2 proteins, 0 to 4 veggies, 1 or 2 sauces, three portion sizes, all changing live.
3. Every component is drawn: ink outline with a slight wobble, flat fill, one hard-edged shade.
4. Text stays crisp, readable and in the existing typeface.
5. Nothing gets slower to use. All current performance and accessibility gates hold.

## Non-goals

- A bowl that spins, tilts or follows the pointer. The camera is fixed.
- A 3D engine or 3D models.
- New features, steps, copy, ingredients, sounds or page structure, except pictures for the landing page's popular bowls.
- A new logo, palette, typeface or voice. The wedge mark stays as it is.
- Dark mode.

## Anti-goals

These make it a failure even if it technically works:

- Scenery, painted backdrops, paper texture or decorative props on any page. **(owner)**
- Food that looks like stickers standing on rice: no contact shadow, no rice in front of it, floating above the surface.
- Wobbly or distorted text, or outlines that look jagged rather than hand-drawn.
- A mix of old and new cameras on the live site.
- Naming a studio, film, director or artist in the repo, prompts, sidecars or copy (brand guide, unchanged).

## Constraints

- Free tiers only, no new service. Art is generated on the owner's Mac, one image at a time (145 to 220 seconds each, measured 2026-12-22).
- Transform and opacity only for motion, plus stroke draw-on. No SVG filter on anything that animates.
- Bowl: about 150 SVG nodes at most outside `<defs>`. Initial JS under 200 KB gzip. Lighthouse Performance and Accessibility at 0.9 or above on the six URLs in `lighthouserc.json`.
- `src/art` geometry stays pure and shared, so the live bowl, replay, cards, link previews and video draw the same bowl.
- Share codes, saved bowls and the catalog do not change. Old links open in the new look.
- C6, C7 and C8 change, so those PRs carry `contract-change`. Approval of this document is the owner's approval for the changes listed under Contract changes, and no others. Contract tests are updated to the new rules, never weakened.

## Approaches

| Approach | What | Trade-off | Verdict |
|---|---|---|---|
| A. Layered depth | One painted deep bowl. Base, toppings and sauce are separate drawn layers placed on a tilted ellipse, stacked back to front, with contact shadows, rice in front and the bowl's lip over the food | Keeps the drawn style, the live editing and most existing art. The camera cannot move | **Chosen.** It is what mockup 2 shows |
| B. Real 3D | Three.js bowl and about 80 modelled items with a cel shader | Could rotate. Needs a model per item, breaks the JS budget, is heavy on phones, and loses the hand-painted line. The original spec rejected 3D for the same reasons | Rejected |
| C. Whole bowls pre-painted | Generate each finished bowl as one picture | Best single images. Impossible for live building, since the combinations run into the millions | Rejected |

## The bowl

### Camera and geometry

The camera looks down at about 33 degrees above horizontal, so a circle on the rice becomes an ellipse 0.54 as tall as it is wide. The projection has no perspective: a portion is the same size at the back and the front, which keeps glides between spots simple.

The canvas stays `0 0 1000 1000`, so zones, cards and page layouts keep their sizes. Values as built (`src/art/types.ts`), tuned from mockup 2:

| Part | Value in the 1000 canvas |
|---|---|
| Inner rim ellipse | center (500, 420), radii 400 by 215 |
| Bowl image | about 850 wide, foot at y 900 |
| Table shadow | flat ellipse, center (525, 868), radii 293 by 52 |
| Topping ring center | (500, 470), y offsets multiplied by 0.54 |
| Portion width at Regular, for 1 to 6 toppings | 400, 396, 360, 330, 295, 280 |
| Ring radius, for 1 to 6 toppings | 0, 164, 190, 203, 213, 230 |

With 5 toppings the food is about a sixth narrower than in mockup 2, so the back row stays visible when every portion is Extra. It is still about a quarter wider than on today's site.

The ring center sits lower than the rim center because a spot is now the point where the portion **rests**, not its middle.

### Spots

- Spots still share a ring evenly and run clockwise in the current order: proteins first, then veggies, each in pick order.
- The first spot moves from a fixed 30 degrees to `180 / n` degrees, clockwise from the back. This makes every layout symmetrical, and an odd count always has one portion front and center. A single topping sits at the ring's center.
- `x = 500 + r sin θ` and `y = 470 - 0.54 r cos θ`.
- Portions stand upright. They no longer turn to follow the rim, since a standing portion turned sideways looks fallen over. Seeded jitter becomes ±2 degrees of tilt, and size jitter stays ±4%.
- Portion size (Light 0.7, Regular 1, Extra 1.15) scales around the resting point, so a portion never lifts off the rice.
- **Limits, tested for 1 to 6 toppings at Extra with maximum jitter:** each portion's contact shadow stays inside the inner rim ellipse; no portion's image crosses the canvas edge; the bowl's front lip hides none of a portion; every portion stays at least 65% visible with all portions at Regular, and at least 40% visible with all at Extra. Visibility is measured on an ellipse fitted to the portion's image box, not on the box itself. The values above meet the visibility and shadow limits in a geometry check with portions 0.75 as tall as wide.
- These limits replace today's rule that neighbors overlap by at most 10%.
- The radii and sizes are fine-tuned inside those limits, then approved by the owner at gate 1.

### Layers, back to front

1. **Table shadow:** one flat ellipse. It replaces the linen, which goes away everywhere.
2. **Bowl:** one new painted empty bowl, showing the inside back wall, the outside wall and the foot. It is also the empty state.
3. **Base:** the food surface as a shallow mound inside the rim, slightly below the lip so some inner wall shows. Two bases split left and right with the existing soft seam.
4. **Toppings, sorted by resting y.** For each: a contact shadow, the portion, then a thin strip of the base in front of its foot, so it sits in the rice and not on it. Where the bowl has two bases, the strip uses the base under that spot.
5. **Sauce** (see Sauce).
6. **Steam:** as now, moved to rise from the back of the food.
7. **Effects:** as now, live bowl only.

The food layers share one clip: open above the rim's widest line, and following the inner rim ellipse below it. That puts the bowl's front lip in front of the food without a second bowl image.

Shadows are flat, hard-edged ellipses in warm brown at low opacity, like the cel shading in the art. No blur, so they are cheap to animate and the video renderer can draw them.

### Editing in the bowl

- Tap, hover, popover, Swap, Remove, Undo, the filter badge and keyboard use all keep working as specified.
- Layer ids stay `wedge-<n>` by pick order. Only the drawing order changes to back to front, and it also sets which portion wins a tap where two overlap.
- Tab order follows drawing order. The bowl's text summary and the live announcements stay in pick order.
- Adding or removing a topping can reorder the drawing. The reorder happens as the glide starts, and keyboard focus must survive it.
- The hit area and outline change from a circle to a rounded shape fitted to the portion's image box. The outline colors and the dashed filtered style are unchanged. The hit area is at least 44 by 44 px in the open and picked bowl zones at 375 wide. Hit areas may overlap and the front portion wins, but at Regular each keeps a square that nothing covers: at least 24 by 24 px with 1 to 4 toppings, and at least 18 by 18 px with 5 or 6.

## Sauce

**Not designed yet (owner, 2026-12-22).** Sauce is a large part of the product and gets its own research, examples and approval before it is built. The release waits for it.

What the owner has set:

- Sauce looks fluid, has substance and looks rich to eat, drawn in the same style as the food.
- Sauces differ by **viscosity**, meaning how well they hold their shape. There are three levels, thin to thick. A ketchup-like sauce holds its shape; a thin one runs.
- The research takes several rounds and ends in at least three concrete examples covering different sauces across the three levels.

**Until then** the `drawn-look` branch shows today's wave and dollop laid onto the tilted surface (y offsets multiplied by 0.54), as a stand-in. It is not a proposal and never ships.

## Motion

The hand-set, stepped timing from the 2026-12-11 design stays, including its 700 ms and 600 ms limits, still beat, skip-to-end and reduced-motion fade. Only the moves that assumed a top-down view change:

| Form | Change |
|---|---|
| All toppings | Contact squash and scale happen around the resting point. The shadow stays on the rice while the portion comes down to it, and appears on contact |
| Chunk, shred | No other change: lowering from above now reads correctly |
| Slice | Slides in from 8 u behind its spot with the 6 degree tilt, instead of along the old fan axis |
| Round | The quarter turn becomes a tilt from -10 degrees to 0, arriving from the nearer side of the bowl. A 90 degree turn would show the heap on its side |
| Floret | Grows from the resting point |
| Base | Rises from 14 u below its place to level while scaling from 0.94, so it looks like the bowl filling |
| Reflow | Glides along straight lines between spots. No turning |
| Effects | Contact ticks sit along the front of the portion's foot. The full-bowl lines and Reveal sparkles follow the rim ellipse |
| Sauce | Designed with the sauce look |

## Art

Every existing topping was tilted to the new camera on one sheet ([tilt sheet](2026-12-22-assets/tilt-sheet.jpg)) and judged by eye.

| Result | Items |
|---|---|
| **Keep, tilted** (19) | avocado, black beans, broccoli, red cabbage, carrot, chicken breast, chicken thigh, chickpeas, corn, edamame, fajita veg, lentils, pico, romaine, salmon, snap peas, steak, tempeh, ground turkey |
| **Use mockup 2's new art** (3) | ground beef, cucumber, kimchi |
| **Repaint** (9): reads as laid flat | eggs, pickled onion, paneer, sausage, seitan, shrimp, tofu, cherry tomatoes, tuna |
| **Bases, keep** (4): crop the food from inside the rim and squash it | jasmine, brown and sushi rice, couscous |
| **Bases, repaint** (4): too sparse or chunky when squashed | rice noodles, crispy potatoes, sweet potato, quinoa |

- Mockup 2 also has new-angle eggs. They need a cleaner cutout or a new seed. The mockup's source images, seeds and prompts are on the owner's Mac in `~/slop-bowl-art/scenes`. Chicken breast, carrot and cucumber have painted shadows to remove.
- **New shared art:** the empty bowl, and one empty ramekin at the new angle. The 39 sauce chips keep their art: the sauce surface is cropped from the current ramekin, squashed and set into the new shell. Any chip that fails review gets its own repaint.
- **Volume:** 14 subjects (8 toppings, 4 bases, bowl, ramekin), 15 if eggs need a new seed. At three seeds each that is 42 to 45 images, or about 2 to 3 hours of generation, before rerolls and review.
- **Prompts:** the style block changes only its camera and shading words, to "Three-quarter view from slightly above, camera tilted down about 35 degrees" and "rounded solid volume". Prompts, seeds and settings are recorded in each sidecar as today.
- **Tilt is baked by the pipeline**, not applied in the browser. The pipeline gains a recorded `tilt` step (vertical scale, default 0.8), and each kit still ships one ready-to-place image, trimmed so its bottom edge is the resting line.
- **Heroes** have a transparent ground, and cards supply the background. A topping's hero is its portion. A base's hero is a small deep bowl filled with that base, composited by the pipeline from the new bowl. The linen kit is deleted.
- **Base images** become the food surface alone, without a bowl.
- **Budgets:** the empty bowl rises to 960 px and 80 KB at 2x, since it is now the largest thing on screen. Other budgets stay.
- **Pass list:** the guide's list, plus: the resting edge is clean, no painted cast shadow, the item reads at 72 px, and it sits convincingly beside its neighbors in a six-topping bowl.

## Components

### The drawn frame

Mockup 2 drew its outlines with a live distortion filter. It leaves jagged spots and costs paint time on every card, so the real version uses **pre-drawn frames**: small SVG files with a hand-wobbled outline, flat fill and one hard-edged shade at the lower right, applied with CSS `border-image` in nine slices. Corners keep their shape at any size and edges stretch.

- A script generates the frames from the design tokens and a fixed seed, and the files are committed. A check fails if they are out of date.
- Three wobble variants per shape, assigned by position, so neighboring cards do not match.
- Shapes: card, pill, sheet (top corners only), circle, meter track and meter fill.
- The frame sits behind the content. Text, icons and food are never filtered or distorted.
- A plain CSS border and background sit underneath, for forced-colors mode and while a frame loads. Frames never change an element's size.

### States

| State | Look |
|---|---|
| Rest | ink outline, paper fill, lower-right shade |
| Pressed | existing 0.96 scale |
| Selected | gochujang outline, slightly thicker, pale warm fill, drawn check badge |
| Disabled | outline and text at the current disabled strength, no shade |
| Focus | the existing crisp 2 px blue ring, outside the frame, never wobbled |
| Error or filtered | danger color outline, with the existing text or badge |

### What changes where

| Component | Drawn treatment |
|---|---|
| Buttons, portion control, servings stepper | pill frame; the primary button keeps gochujang and white text, plus one small shine mark |
| Ingredient card | card frame, whole food visible on the card's own paper, no linen. The art area goes from 2:1 to 4:3 so nothing is cropped, which makes a card about 40 px taller at 375 wide |
| Filter chips, tags, legend | pill frame. Allergen color stays a dot or left border, never a fill |
| Step tabs | brush-stroke underline on the active step |
| Protein meter | drawn track and fill, hand-drawn ticks. Fill stays gochujang, so a crossed white tick keeps its 5.46:1 contrast |
| Sheets, popovers, toasts, offline banner, install card, share sheet, skeletons | card, sheet or pill frame. Toast keeps its ink fill |
| Sauce station | cup and bottle redrawn in vector at the new angle, with chips from the new ramekin |
| Icons | one set redrawn with a slightly uneven 2 px ink stroke, including allergen icons, spoons and header icons |
| Reveal, recipe card, macros, grocery list | card frame. No other layout change |
| Loading mark and logo | unchanged |

Zone heights, tap sizes, spacing, grid columns and breakpoints do not change. Card height does, as above.

### Pages

| Page | Change beyond components |
|---|---|
| Landing | new hero bowl. The 12 popular-bowl text links become cards with a picture and the same name and link |
| Builder, shared bowl | new bowl. No surface behind it |
| Recipe, published | the flat colored-disc bowl becomes the painted bowl |
| My bowls, feed | small painted bowls in each row or card. The empty states show the painted empty bowl |
| About, not found, offline | components only |

Landing and recipe pictures are rendered to WebP at build time by the existing Node renderer. My bowls, feed and published pages draw the static SVG bowl using 1x art, and list rows mount it only near the viewport. Until then, a row shows a simple vector bowl at the new camera angle.

## Sharing

- Story, square, preview and link images, plus the video, use the same new geometry on plain cream with the table shadow. The linen disc goes away. The layout, text and tags are unchanged. The video end card stays on ink.
- The art version is a hash of the art and geometry, so new preview URLs appear on their own.
- The video renderer draws layers itself. It must learn the shared group clip and the new drawing order, and it loses its linen fade code.

## Contract changes

| Contract | Change |
|---|---|
| C6 | camera constants; `Spot.x` and `y` become the resting point; `rot` is a small tilt; `spotLayout` start angle, radii and sizes; back-to-front drawing order; `surface` becomes the table shadow; heroes are transparent; `linen` leaves the shared ids; `base` is the food surface without a bowl; an optional 1x `src` on the art image type, for list rows; the visibility limits replace the 10% overlap rule; the pipeline `tilt` record; the bowl budget |
| C7 | round, slice and base entrances; all origins at the resting point. Signatures and labels are unchanged |
| C8 | new tokens only: `--c-line` `#3d2614` (outline, 12.6:1 on the page), `--c-card-shade` `#eadcc2`, `--c-accent-shade` `#96300f`, `--c-selected` `#fff3e4`. No existing value changes |

The state store, share codes, API and component props do not change.

**Retired contract tests.** Five tests in `tests/contract/art.test.ts` state facts this design ends. Each is replaced by a test of the new rule, in the PR that changes the rule:

- the bowl's coordinate constants;
- the ring's sizes, radii and 30 degree start;
- portions inside the floor with 8 units of lip;
- neighbors overlapping by at most 10%;
- the shared art ids, which include `linen`.

The `contract-guard` check fails whenever a contract test is removed or retitled, even with the `contract-change` label. The guard stays as it is. The owner merges past that one red check after confirming that only these five tests are gone: once on `drawn-look`, if the branch is protected, and once on the final PR to `main`.

## Checks

- **Unit and contract:** the spot limits above, drawing order, resting-point scaling, same bowl in live and export renders, node budget at the largest bowl.
- **End to end:** tapping each of six portions opens the right popover; keyboard focus survives a reorder; rapid taps; replay end state; card and video export.
- **Visual:** all affected baselines regenerated in CI, with a new fixture set for 1 to 6 toppings, both base counts and both sauce styles. Fixtures keep placeholder art, which gets the new geometry too.
- **By eye:** 375, 768 and 1280 on every page, plus bowls at 72 px. The evaluator agent grades each UI PR.
- **Accessibility:** axe, keyboard, forced colors, reduced motion, and contrast for each new color pair.
- **Speed:** Lighthouse gates, no decode during an entrance, and an emulated mid-range phone run compared with today's site.

## Build order

Every PR targets a shared branch, `drawn-look`, not `main`. Merging to `main` deploys to production, and this avoids a live site with two cameras. CI and previews already run for pull requests to any branch. One final PR brings `drawn-look` to `main`, and `main` is merged into it weekly. The owner merges, as usual.

| Step | What | Needs |
|---|---|---|
| 1. Guide and proof | brand guide 2.0 and spec amendments. A review page with real geometry: 1 to 6 toppings, the frame set and the empty bowl | approval of this document |
| **Gate 1** | **Bowl layouts and frames approved.** The owner delegated this on 2026-12-22: the builder decides against mockup 2, keeps the alternatives, and the owner reviews afterwards | 1 |
| 2. Frames and components | tokens, frame generator, icons, all components | gate 1 |
| 3. Art | repaints, tilts, transparent heroes, ramekin chips | gate 1, 4 |
| 4. Bowl | geometry, layers, live bowl, editing, hero | gate 1 |
| 5. Motion | new entrances, reflow, effects | 4 |
| 6. Sauce | research and examples, then the approved look, live and animated | 4 and the owner's sauce approval |
| 7. Sharing | cards, link images, video | 4, 6 |
| 8. Pages | landing cards, recipe, lists, empty states | 2, 4 |
| 9. Release | full checks on the final preview | all |
| **Gate 2** | **Owner approves the preview, then merges to `main`** | 9 |

Steps 2 and 4 can run side by side. Step 3 (T65) follows step 4's camera and layers (T62). Each step becomes one or more tasks from T61 on, with an Owns list and a Jira ticket. The open dependency update, [PR 123](https://github.com/ryankolean/slop-bowl-club/pull/123), is separate.

**Rollback:** revert the final merge. No stored data changes.

## Left to the builder

- Exact ring radii and sizes, inside the limits.
- Frame path generation and slice sizes.
- The shape of the rice strip in front of a portion.
- The vector placeholder bowl for list rows.
- How the static bowl is shared between pages.
- How the plan divides steps into tasks.

## Calls made while writing (owner to check)

1. **The table linen goes away**, in the bowl, on cards and on share images. Mockup 2 had none, and it fits "simple, clean".
2. **Red stays the meter color.** Mockup 2 showed orange, but white ticks on orange fail the contrast rule (2.63:1). The primary button also keeps the current red, slightly deeper than the mockup's.
3. **The logo stays top-down.** It is a mark, not a picture of the bowl.
4. **Everything launches at once** from a shared branch, rather than piece by piece.
5. **Popular bowls on the landing page get pictures.** This is the one addition to a page.
6. **Sauce chips reuse their art** inside one new ramekin, instead of 39 repaints.
7. **The camera is fixed.** No tilt or spin on touch.
8. **Five- and six-topping bowls use slightly smaller portions** than the mockup, so nothing at the back is buried.
9. **Ingredient cards get about 40 px taller on a phone**, so the food is shown whole. That puts fewer cards on screen at once.
10. **The owner merges past the contract guard** for the five retired tests, instead of loosening the guard.
