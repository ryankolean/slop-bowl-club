# Anime plating and set-down motion: design

**Date:** 2026-12-11. **Status:** draft for owner approval. **Owner decision:** approach 1 (anime set-down with a plating refresh), 2026-12-11.
**Changes:** brand guide sections 6 (Motion character) and 7 (Plating), contracts C6 (placement) and C7 (entrances), the bowl renderer, the entrances, and every visual baseline that shows the bowl.

## Intent

The painted kits have shipped (PRs 113 and 116): every ingredient is hand-drawn Japanese animated-film food. The bowl around them still moves like a generic web app. A topping fades in and shrinks over 380 ms of smooth easing, then sits on top of the rice without contact. The owner wants each pick to feel like someone setting a topping on a bowl of ramen, animated the way hand-drawn anime animates, with the small, satisfying feedback of Japanese cooking games. The art and the motion should read as one piece of work.

## Goals

1. **Set-down reads as hand placing in anime timing.** Stepped drawings ("on 2s" and "on 3s"), one-drawing contact squash, a short still beat after landing. Every food form gets its own character.
2. **Plating reads as a ramen bowl.** Portions sit in the rice, not on it. They lean toward the center, overlap their neighbors a little like shingles, and never cross the rim. The table under the bowl fades into the page.
3. **Feedback in the art's own line.** On contact, small tick marks in the art's warm-brown line color. A single glint on glossy food. A puff when the base lands. One bigger beat when the bowl is full, and on the Reveal.
4. **Never slower to build.** Any new pick or tap jumps the running entrance to its end. A set-down's move, from start to `settle`, lasts at most 700 ms. The tail after it (jiggle, still beat, glint) adds at most 600 ms, and it never blocks input. Repeated picks vary slightly so they never look stamped.

## Non-goals

- No new art generation, and no change to kit images.
- No flight from the tapped card into the bowl (approach 3, rejected).
- No new sounds. The existing pick sound fires on the `land` label, the contact drawing.
- No effects in the exports. The card and the OG image draw the static plated bowl with the new geometry. The video keeps playing the build through `buildReplay`, so it gets the new stepped set-downs. `draw.ts` draws only the art layers, never the effects layer, so the video shows no ticks, glints or puffs. No flag is needed.

## Anti-goals

These make it a failure even if it technically works:

- Rubbery, Western cartoon bounce, jelly squash over 8%, or looping bounce.
- Screen shake, confetti, full-screen flashes, or any flash above 0.6 opacity.
- Effects that cover the food, or that outlast the beat (no lingering particles).
- A long or unskippable animation between picks.
- Anything that copies a named game's characters, praise lines, medals or interface.

## Constraints

- Transform and opacity only, plus stroke draw-on for line effects (repo motion rules). No SVG blur filters on the animated layers: they stall mobile WebKit.
- GSAP core only, no new dependency. Stepped timing uses GSAP's built-in `steps(n)` ease.
- Reduced motion is unchanged: every entrance is a 150 ms fade, with no effects, steam or overshoot.
- Replay stays one master timeline under the 4 s cap (spec). The effects are part of each entrance's timeline, so replay plays them too.
- C6 and C7 change, so the PRs carry `contract-change`. This document is the owner's approval for those changes. No contract test is weakened.
- Every changed visual baseline is regenerated in CI and explained in its PR.
- The size budget holds: initial JS stays under 200 KB gzip.

## Approaches

| Approach | What | Trade-off | Verdict |
|---|---|---|---|
| 1. Anime set-down | Stepped drawings, one-drawing contact squash, line-art ticks, glint, plating refresh | Matches the hand-drawn art. Cheap on phones, since held drawings mean fewer repaints. Needs a stepping helper. | **Chosen** |
| 2. Smooth game-feel arc | Smooth curves, bounce, ripple, sparkle bursts | Polished, but it is the generic mobile-game look and fights the art | Rejected |
| 3. Fly from the card | The card's food flies into the bowl | Clearest metaphor, but three layouts need three flight paths, and it competes with the step change | Rejected |

## The design

### 1. Timing: drawings, not curves

At 24 fps, "on 2s" means a new drawing every 83 ms (12 per second), and "on 3s" means one every 125 ms (8 per second). Anime changes rate inside one move: travel steps on 2s, contact is a single drawing, and the settle steps on 3s. The snap comes from leaving out in-betweens.

A helper in `src/motion/` (name left to the builder) builds the normal eased tweens into a paused timeline. It then drives that timeline's progress with `ease: steps(n)`, where n is the duration times the drawing rate. The easing curve still sets where each drawing lands. The stepping only decides when the picture changes. Use one stepped driver per phase. Never use `gsap.ticker.fps()`, which would throttle everything.

### 2. Set-downs by form

These replace the "Set down" rows of the guide's Durations and easing table. "u" is one unit of the guide's 200-unit bowl (`RING.unit`).

| Form | Character | Recipe |
|---|---|---|
| chunk (chicken, potatoes, tofu, shrimp, tuna, ground meats, paneer, pico, seitan) | Chopsticks place | Starts at scale 1.12, 8 u above, fully transparent. Fades in during the first drawing, then lowers to its spot over 250 ms, `power2.in`, on 2s. Contact: scaleX 1.04, scaleY 0.96 for one drawing. Settles with `back.out(1.4)` over 160 ms, smooth. |
| slice (steak, salmon, eggs, avocado, cucumber, tempeh, sausage, snap peas, fajita veg) | Fan lay | Starts 8 u back along the fan axis at -6 degrees and slides flat in 3 drawings on 3s (375 ms). Overshoots 1 degree, then settles in 2 drawings. No squash: rigid slices do not compress. |
| shred (cabbage, carrot, romaine, pickled onion, kimchi, rice noodles) | Nest drop | Lowers on 2s with a sway of -6, 4, 0 degrees, the sway on 3s (about 500 ms). Contact: a 2% squash for one drawing. |
| round (beans, chickpeas, corn, edamame, cherry tomatoes) | Pour and settle | Arrives from the rim side of its spot, 20 u, with a quarter turn, on 2s (about 420 ms). Contact jitter: x ±1 u for 2 drawings. |
| floret (broccoli) | Pop | Grows from 0.01 to 1.08, then 1, with `back.out(1.4)` on 2s (380 ms). |
| grain (bases) | Scoop | The base settles into the bowl from 0.94, plus a 3% squash on 3s (450 ms). The puff on contact is described in section 3. |

**Soft items jiggle.** Eggs, tofu and paneer add a jiggle after contact: scaleY 1.03, then 0.99, then 1, on 3s (375 ms). A list in `src/motion/` names them; forms do not change.

**The still beat (ma).** After the settle, a 150 ms hold before any glint. It is inside the timeline, so replay keeps it.

**Variation.** Each entrance gets a seeded ±8% duration change and a ±4 degree start rotation. The seed comes from the item and the spot, the same as `placePortion`, so the live bowl and the replay match.

**Labels.**
- `land` is the contact drawing.
- `settle` is where the move ends, at most 700 ms in.
- `end` comes after the tail.

Replay compression and the C7 duration tests use `end`.

**Input.** A new pick, removal, Portion change or step change while an entrance is running jumps it to `end` first (`progress(1)`). Nothing blocks input. This replaces the spec's "jumps to 90% progress" rule (Global motion rules). T60 amends that line of the spec and C7 `play` to match.

### 3. Effects in the art's line

The effects live on a new layer above the portions, inside each topping's `spot` group so they follow it. They are vector, drawn in the art's warm-brown line color as a new token, with the stroke width of the kit outlines at bowl scale. They are never exported.

- **Contact ticks:** 3 to 5 short strokes radiating from the portion's outer edge (the side away from the bowl center). They draw on in 80 ms on the contact drawing, then fade over 120 ms. Exact geometry is left to the builder.
- **Glint:** a small four-point white star with a thin brown outline, on glossy items only (eggs, salmon, tuna, chicken thigh, steak, avocado, cherry tomatoes; the list lives in `src/motion/`). It appears after the still beat and scales 0, 1, 0 over 200 ms on 3s, once per entrance.
- **Base puff:** on the base's contact drawing, 3 small cream puff curls at the rim. They rise 6 u and fade over 300 ms on 3s.
- **Bowl full:** when a veg pick brings the veg step to its limit (4), a ring of 6 short focus lines around the rim draws on and fades over 160 ms, then 2 extra steam wisps rise. Reaching the protein limit does not trigger it. It plays once per pick that reaches the limit.
- **Reveal:**
  - It keeps its existing beats: name typing at 35 ms a letter, the 300 ms slam, and the recipe card rising 40 px.
  - New before the typing, a 450 ms opening:
    - a 150 ms hold;
    - the bowl scales 1, 1.04, 1 with a ±3 degree wobble over 300 ms;
    - 6 four-point sparkles around the rim pop at a 40 ms stagger, inside those 300 ms.
  - The opening and the slam are each under the spec's 600 ms signature-beat limit.

### 4. Plating refresh (C6)

- **Tucked into the rice.** Each portion gets a tight contact shadow: a darker, low-opacity ellipse under its lower-right edge, in bowl space so the light stays upper left. This replaces the soft drop shadow. The base's rim area may slightly overlap the portion's outer edge. The builder chooses how, as long as no blur filter animates.
- **Inside the bowl.** The limit is the food's edge inside the lip (`BOWL.floor`, 400 in viewBox units), not the bowl's outer rim. A portion may overhang onto the lip by at most 8 viewBox units' worth of its bounding circle (about 1.7 u), as ramen toppings sometimes rest on the lip.
  - Today's ring reaches the outer rim, so portions get smaller. Fewer toppings keep larger portions, so a 1 to 3 topping bowl still looks generous.
  - A geometry test pins the limit at Extra (1.15) with maximum jitter, for 1 to 6 toppings.
  - The exact numbers are left to the builder. The owner judges the look on the T59 preview.
- **Shingled.** Neighbors may overlap up to about 10% of a portion's size, never more. Spots draw clockwise, so each portion sits over the one before it.
- **Toward the center.** Portions keep turning to follow the rim, so their long edge faces the center.
- **Table fades into the page.** The linen under the bowl gets a soft radial fade at its edges (a static mask, not animated), so there is no hard square edge against the cream page.
- **Label.** The "Your bowl" summary beside the bowl wraps instead of truncating (BuilderLayout).
- The export, share card, OG image and video use the same geometry, without effects.

### 5. Docs and demos

- **Brand guide:**
  - Section 6, Motion character: "set down like a cook plating ramen, timed like hand-drawn animation". This replaces "Nothing is thrown" and the overshoot whitelist with this document's rules.
  - Durations and easing table: the new numbers.
  - Section 7, Plating: the new ring rules.
  - Version 1.7.
- **`examples/index.html`:** the set-down demos use the new recipes and effects, with a Show reduced motion toggle. The owner reviews this page before any site code changes.
- **Art catalog:** rebuilt with `node docs/brand/tools/catalog.mjs`, now that cumin and paprika have kits.

### 6. Work split

Three PRs, in order:

1. **T58, guide and demo** (docs only): this document, the guide sections, the demos and the catalog rebuild. Gate: the owner approves the demo page.
2. **T59, plating** (C6 `contract-change`): ring geometry, contact shadow, linen fade, label wrap, export geometry, bowl baselines.
3. **T60, motion** (C7 `contract-change`): stepping helper, per-form set-downs, effects layer, still beat, variation, skip-to-end, bowl-full beat, Reveal, baselines.

Each task gets a plan row, an Owns list and a Jira ticket under SUMMIT-450 now. T58 gets its full step plan now. T59 and T60 get theirs after the owner approves the demo page, because that review may change the numbers.

T60's Owns list includes:
- the spec's Global motion rules line on rapid taps;
- C7 `play`;
- the Reveal component's motion;
- the effects layer.

`draw.ts` stays out of T60, since the video draws no effects.

## Left to the builder

- The stepping helper's name and API.
- Tick, glint and puff geometry.
- The exact ring numbers, within the rim and overlap rules.
- How the base overlaps a portion's outer edge.
- The new line-color token's name and value, matched to the kit outlines.

## Calls made while writing (owner to check)

Settled by the coordinator after the builder check, not by the owner:

1. The 700 ms cap covers the move to `settle`. The tail (jiggle, still beat, glint) comes after it, at most 600 ms.
2. The video keeps playing the build with the new set-downs, but without effects.
3. Portions stay inside the food's edge, with a small overhang allowed onto the lip. Portions get smaller, which is judged on the T59 preview.
4. "Bowl full" fires when the veg step reaches its limit, not the protein step.
5. Skip-to-end replaces the spec's jump-to-90% rule. T60 amends that spec line.
6. The Reveal keeps its typing, slam and card rise, and gains a 450 ms opening.
