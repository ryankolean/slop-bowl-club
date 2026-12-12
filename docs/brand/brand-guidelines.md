# Slop Bowl Club: brand guidelines

**Version:** 1.7, 2026-12-12 (anime set-down motion and ramen plating added to 1.6 of 2026-12-11). Owner intake answers from 2026-12-07; values measured or computed as stated. Companion files in this folder: `examples/index.html` (live include and leave-out mockups, and every creative element animated with its timing; open it in a browser), `site/brand.json` (tokens), `brand-hub.json` (logos, voice, imagery, rules), `brand-hub/index.html` (the built, interactive hub: open it in a browser), `assets/logos/*.svg`, `tools/logos.mjs` (rebuilds the logos).

This guide drives two later tasks: restyling the site (font tokens, logo, components, share cards) and generating every ingredient image in two overnight local runs. It changes no code itself. Where it sets something the spec left to the builder (palette, type, easing and durations: spec, Left to the builder) it says so; where it changes something the spec decided, it is listed under Departures.

## Principle

**A quiet kitchen around loud food.** The food is the spectacle: every ingredient is drawn in one style, hand-drawn Japanese animated-film food, rich and a little better than real, and plated like a ramen bowl: whole portions, each in its own spot. Everything around it is calm: rice-paper cream, soy-brown ink, one terracotta accent, one rounded typeface, a mark taken from the product's own mechanic.

Three anchors carry the brand:

| Anchor | What | Source |
|---|---|---|
| **The plated bowl** | One generated hand-drawn style for all food, the bowl, the table and the sauce gear; each topping a whole portion in its own spot, like a ramen bowl | Owner, intake Q1; plating direction 2026-12-07 |
| **The wedge mark** | The bowl seen from above as a glyph: six wedges for the six topping spots around the base | The builder's own layout (spec, Bowl composition) |
| **Cozy deadpan** | Short, warm, dry copy that never judges food | Owner, intake Q2; repo rule "never shames anyone's food choices" |

Intake answers (owner, 2026-12-07): art style hand-drawn Japanese animated-film food, then plated like a ramen bowl rather than chopped; voice cozy deadpan; type M PLUS Rounded 1c only; color keep warm cream and terracotta; logo top-down wedge bowl.

## Examples

`examples/index.html` is the visual half of this guide. Open it in a browser (it uses the logo files next to it).

- **Part one, include and leave out:** eight pairs, each a mockup of what ships next to a mistake that is easy to make, with the reasons: landing hero, selected ingredient card, allergen tags, copy in the moment, story share card, decoration, Reveal screen, feed card.
- **Part two, creative elements and how they move:** a live demo for every moving element, each with its trigger, motion, timing, easing and reduced-motion behavior: loading mark, press and select, step change, idle steam, picks by ingredient form (grain, chunk, slice, shred, round, floret), portion, sauce drizzle and dollop, protein meter pop, "Named it" stamp, Reveal, limit wobble and toast, share card.
- **Show reduced motion** switches every demo to what reduced-motion users get.
- **Example art:** the style-test images the demos use, with prompts.
- **Art catalog:** every kit the site ships, grouped by step, loaded straight from `src/art/kits/` (Imagery, Art catalog).
- **Element inventory:** what each element is made from (painted, vector, tokens) and whether it moves.

Food in the demos is the painted example art from the style test. Sauce liquid, steam and icons stay vector.

## 1. Color

### Tokens, mapped onto contract C8

C8 token names are frozen; values may change. **No color, space, shape or motion values change**: the existing palette already fits the brand and passes contrast. The only token values that change are `--f-display` and `--f-body` (Typography). The brand hub uses Summit role names; this table is the bridge, and `brand.json`'s `accent` is the same gochujang as C8 `--c-accent`, so mapping by name is safe.

| C8 token | Value | brand.json role | Name | Role |
|---|---|---|---|---|
| `--c-surface` | `#f6f1e7` | `bg` | Rice paper | Page, the table under the bowl |
| `--c-card` | `#fffdf8` | `card` | Steamed rice | Cards, sheets, popovers, recipe card, inside of the mark |
| `--c-ink` | `#2a2118` | `fg` | Soy | All text, bowl names, logo, icon strokes |
| `--c-ink-2` | `#5f5346` | `muted` | Weak soy | Macros, grams, captions |
| `--c-accent` | `#b8401a` | `primary`, `accent` | Gochujang | The one action color: primary button, active step, selected ring, links, meter fill |
| `--c-accent-ink` | `#ffffff` | `onPrimary` | | Text and icons on gochujang |
| `--c-focus` | `#1d5fd1` | `focus` | | Focus rings only; blue so it never reads as food |
| `--c-danger` | `#b3261e` | `danger` | | Errors, the dashed outline on a filtered-out portion |
| `--c-allergen-*`, `--c-diet-*` | unchanged | | | Allergen and diet tags, per the spec's tag-contrast rule |
| (art only, no token) | `#e8a33d` | `yolk` | Yolk | Mark wedges, illustration |
| (art only, no token) | `#4f7d3a` | `leaf` | Scallion | Mark wedges, illustration |
| `--c-art-line` (new in 1.7; T60 adds it to `tokens.css`) | `#7a4f1e` | `artLine` | Soy glaze | Motion effects only: contact ticks, glint outline, focus lines. Never text or UI |

Yolk and scallion have no C8 token on purpose: they are never UI colors, never text and never a background for text. They live in the logo SVGs and the art.

**Roles.** Cream is the default ground. Card is for anything that lifts off the table. Ink is every word. Gochujang appears once per screen as the primary action, plus selection and links. The painted food supplies all other color; the UI adds none.

### Contrast (WCAG 2.1, computed)

AA needs 4.5:1 for normal text, 3:1 for large text (24 px, or 18.66 px bold).

| Foreground | Background | Ratio | AA normal |
|---|---|---|---|
| ink `#2a2118` | surface `#f6f1e7` | 14.03 | pass |
| ink | card `#fffdf8` | 15.54 | pass |
| ink-2 `#5f5346` | surface | 6.63 | pass |
| ink-2 | card | 7.35 | pass |
| accent `#b8401a` (links) | surface | 4.93 | pass |
| accent | card | 5.46 | pass |
| accent-ink `#ffffff` | accent | 5.55 | pass |
| surface (reversed logo) | accent | 4.93 | pass |
| surface | ink | 14.03 | pass |
| focus `#1d5fd1` | surface | 5.17 | pass (3:1 needed) |
| danger `#b3261e` | surface | 5.81 | pass |
| card `#fffdf8` | accent (crossed meter tick) | 5.46 | pass (3:1 needed) |

### Forbidden pairs

| Foreground | Background | Ratio | Rule |
|---|---|---|---|
| yolk | surface | 1.92 | Never as text, a line or an icon |
| white | yolk | 2.16 | Never. No text of any color on yolk |
| accent | ink | 2.85 | Never. On ink, use surface text |
| scallion `#4f7d3a` | surface | 4.31 | Not text; fine as a mark wedge |
| white | surface or card | about 1.1 | Never |

## 2. Typography

### One family: M PLUS Rounded 1c

OFL, by the M+ Fonts Project, on Google Fonts. Rounded terminals, Japanese-designed, continues the current `ui-rounded` token. One family for everything; hierarchy comes from weight and size only.

| Use | Weight |
|---|---|
| Wordmark (outlined in the logo files), bowl names, landing headline, Reveal name slam | 900 Black |
| Section and step titles, card names | 800 ExtraBold |
| Buttons, tabs, numbers in the meter, labels | 700 Bold |
| Emphasis in body, popover values | 500 Medium |
| Body, helper text, macros | 400 Regular |

**Self-host** (the CSP blocks font CDNs, open decision D9). The full family is about 3.5 MB per weight because of the Japanese glyphs: ship **Latin subsets only** as WOFF2 (Basic Latin, Latin-1, punctuation, the degree and multiplication signs), about 20 to 30 KB per weight, and load 400, 700, 800 and 900 up front (card names use 800 on the builder's first paint); 500 loads on use. `font-display: swap`, with the fallbacks below so layout does not jump. These two values are the only C8 value change: update `src/styles/tokens.css` and `tokens.ts` together (the fixtures contract test keeps them equal). The Google Fonts stylesheet the brand hub and the examples page load is for those documents only; the site never loads a font from a CDN.

```css
--f-display: "M PLUS Rounded 1c", ui-rounded, "SF Pro Rounded", system-ui, sans-serif;
--f-body:    "M PLUS Rounded 1c", ui-rounded, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
--f-mono:    ui-monospace, "SF Mono", Menlo, Consolas, monospace; /* unchanged: share codes only */
```

### Scale (C8 `--t-*`, values unchanged)

| Token | Size | Use | Weight | Line height |
|---|---|---|---|---|
| `--t-6` | 32 | Reveal bowl name, landing headline | 900 | 1.05, tracking -0.01em |
| `--t-5` | 22 | Step titles, sheet titles | 800 | 1.15 |
| `--t-4` | 15 | Body (400), buttons (700), card names (800) | 400 / 700 / 800 | 1.4 |
| `--t-3` | 13 | Macros, grams, helper | 400 | 1.35 |
| `--t-2` | 12 | Tags, captions | 700 | 1.2 |
| `--t-1` | 11 | Legal, credits | 400 | 1.3 |

A larger desktop headline is not set here: if the restyle wants one, it adds a token through a contract change, never a raw size in a component. Numbers in the meter and macros use `font-variant-numeric: tabular-nums` so count-up tweens do not wobble.

### Rules

- Solid ink type, always. No outlines, gradients, food-filled letters or shadows on type.
- Sentence case everywhere, including buttons. No all-caps labels.
- No second typeface, no italics (the family has none; never fake them).

## 3. Space, shape and surface

- Space, zones, targets: C8 values unchanged (4 px base, 44 px tap minimum).
- Corners: `--r-card` 12 px for cards and sheets, `--r-pill` for buttons, tags and the step row. The rounded type and rounded corners are the same idea; keep everything soft-cornered.
- Shadow: one, `--shadow-table`, light from the upper left. Every painted asset is generated with the same light, so the app's single shadow and the art agree.
- Surface: flat cream in the UI. The painted linen appears in two places only, as the spec's "one table": under the bowl, and in the top of each ingredient card behind the hero food. Never behind text or across the page.

## 4. The motif: the wedge bowl

The mark is the bowl the builder makes, seen from above and reduced to a glyph: a soy rim, six wedges with constant-width gaps for the six topping spots, the base as negative space in the middle. Wedges run clockwise from the top in the builder's own order: two protein wedges in gochujang, then four veg wedges alternating scallion and yolk. The art never uses wedges: in the bowl itself each topping is a whole portion set in its spot (Imagery, Plating). The wedge is the mark's shorthand for that, the way a logo simplifies what it stands for.

It is the only decorative device:

- Favicon and app icon (the color mark).
- Section heads on the about page and archetype pages: the one-color mark at 20 px, left of the title.
- Loading, outside the builder only: on a share button whose image is not ready (the spec's "short spinner"), and on route loads such as the feed. The one-color mark, wedges filling clockwise, one per 120 ms; reduced motion shows the static one-color mark with the word "Loading". The builder never shows it: the spec gives the builder skeletons and dominant-color placeholders.
- The share card corner and the video end card.

Never add other motifs, patterns or textures to the UI.

## 5. Components (restyle direction)

- **Primary button:** gochujang fill, white 700 label, pill. Press: scale 0.96, 80 ms (C8 motion). One per screen.
- **Secondary button:** card fill, ink 700 label, 1.5 px ink-2 border at 30% opacity, pill.
- **Ingredient card:** card fill, 12 px radius, the top square is the painted food on painted linen, full bleed (spec, Cards and portions), name in 800, grams and macros for the selected portion in 400 ink-2. Selected: 2 px gochujang ring plus a small check in a gochujang circle in the corner. Never a gochujang fill on a card.
- **Step tabs:** ink-2 labels, the active one ink with a gochujang underline bar.
- **Protein meter:** track in ink at 10%, fill in gochujang, ticks at 20 / 30 / 40 g in ink-2. A crossed tick turns card-white over the fill (5.46:1) and pops for the signature beat.
- **Tags:** neutral card pill, ink 700 label, the allergen color as a left border or a dot only (spec, Allergen tag contrast).
- **Toast:** ink fill, cream text, pill, bottom center.
- **Focus:** 2 px `--c-focus` ring, 2 px offset, on every interactive element.

## 6. Motion character

**Set down like a cook plating ramen, timed like hand-drawn animation.** Each portion is placed in its spot by an unseen hand, lands with one small contact drawing, holds still for a beat, then rests. Nothing is thrown or rained in. No looping bounce, spin or strobe. The idle steam is the only loop. Design and reasoning: `docs/superpowers/specs/2026-12-11-anime-plating-motion-design.md`.

- **Drawings, not curves.** Set-downs move in held drawings, the way hand-drawn anime does: travel changes the picture every 83 ms ("on 2s", 12 a second), settles every 125 ms ("on 3s", 8 a second). The easing curve still decides where each drawing lands; the stepping only decides when the picture changes. The snap comes from leaving out in-betweens. Everything else on the site (press, toasts, meter, step changes) stays smooth.
- **Contact is one drawing.** At most an 8% squash, held for a single drawing. Rigid food (slices) does not squash. Soft food (eggs, tofu, paneer) adds a short jiggle after contact.
- **The still beat (ma).** After a portion settles, 150 ms of stillness before any glint. Stillness is what makes the motion read.
- **Never slower to build.** A set-down's move lasts at most 700 ms. Its tail (jiggle, still beat, glint) adds at most 600 ms and never blocks input. Any new pick, removal, Portion change or step change first jumps a running set-down to its end. This replaces the spec's "jumps to 90% progress" rule; T60 amends the spec.
- **No two picks stamped alike.** Each set-down gets a seeded ±8% duration and ±4 degree start rotation, seeded from the item and its spot, so a replay matches the live build.
- **Feedback in the art's own line.** Effects are drawn in the art line color `--c-art-line` (#7a4f1e: a warm brown a step darker than the median kit outline, #8e5f1d, so it reads on white rice), at the stroke width of the kit outlines at bowl scale. They are vector, sit above the portions, follow their spot, never cover food, never outlast their beat and are never exported. No screen shake, confetti, full-screen flash or flash above 0.6 opacity.
- **Overshoot is allowed only on:** the floret pop, the chunk settle, the slice's 1 degree overshoot, the soft jiggle, the base scoop, the card check pop, the meter tick pop, the "Named it" stamp, the Reveal opening and the Reveal name slam. The three signature beats (meter pop, stamp, name slam) and the Reveal opening stay under 600 ms (spec).
- Reduced motion: every entrance is a 150 ms fade, with no effects, no steam, no wobble and no overshoot; the hero shows the finished bowl; the loading mark is static. This is a requirement, not a preference.
- Transform and opacity only (plus stroke draw-on for sauce and line effects), per the repo's motion rules. No SVG blur filter on an animated layer.
- The spec sets the vocabulary (press, swap, toast, error, signature beats, reduced motion) and leaves exact easing and durations to the builder (spec, Left to the builder). The table below sets them, and `examples/index.html` runs exactly these numbers.
- Easing: smooth entrances `power2.out`; exits are the entrance reversed at 1.5x speed, ending in a fade (spec).

### Durations and easing

`S` = set by the spec. `G` = set by this guide where the spec leaves it open.

| Element | Motion | Duration and easing | Source |
|---|---|---|---|
| Press | scale 0.96 and back | 80 ms | S |
| Card check | pop 0 to 1.15, settle at 1 | 200 ms, power2.out | G |
| Step or filter change | out: fade; in: fade and rise 8 px, 30 ms stagger, max 8 staggered | out 100 ms (S); in 200 ms, power2.out (G) | S, G |
| Base (grain): scoop | settles into the bowl from scale 0.94 with a 3% squash; base puff on contact | 450 ms on 3s | G |
| Chunk: chopsticks place | starts at scale 1.12, 8 u above, transparent; fades in on the first drawing, lowers to its spot; contact scaleX 1.04, scaleY 0.96 for one drawing; settles | lower 250 ms, power2.in, on 2s; settle 160 ms, back.out(1.4), smooth | G |
| Slice: fan lay | starts 8 u back along the fan axis at -6 degrees, slides flat in 3 drawings, overshoots 1 degree, settles in 2 drawings; no squash | 375 ms on 3s, then 2 drawings | G |
| Shred: nest drop | lowers with a sway of -6, 4, 0 degrees; contact squash 2% for one drawing | about 500 ms; lower on 2s, sway on 3s | G |
| Round: pour and settle | arrives from the rim side of its spot, 20 u, with a quarter turn; contact jitter x ±1 u for 2 drawings | about 420 ms on 2s | G |
| Floret: pop | grows 0.01 to 1.08, then 1 | 380 ms, back.out(1.4), on 2s | G |
| Soft jiggle (eggs, tofu, paneer) | after contact: scaleY 1.03, 0.99, 1 | 375 ms on 3s (tail) | G |
| Still beat | hold after the settle, before any glint | 150 ms (tail) | G |
| Contact ticks | 3 to 5 short strokes of `--c-art-line` radiating from the portion's outer edge; draw on at the contact drawing, then fade | 80 ms draw, 120 ms fade | G |
| Glint (eggs, salmon, tuna, chicken thigh, steak, avocado, cherry tomatoes) | one four-point white star, thin `--c-art-line` outline; scale 0, 1, 0, once | 200 ms on 3s, after the still beat (tail) | G |
| Base puff | 3 cream curls at the rim rise 6 u and fade | 300 ms on 3s | G |
| Bowl full | when a veg pick brings veg to its limit (4): 6 focus lines around the rim draw on and fade, then 2 steam wisps rise; not on the protein limit | 160 ms, then the wisps | G |
| Rapid input | a running set-down jumps to its end before the next pick, removal, Portion or step change | instant | G (replaces the spec's 90% rule) |
| Reflow | other portions glide to their new spots and sizes (GSAP Flip); the new one is set down as they finish | 300 ms, power2.out | S (Flip), G |
| Portion change | the portion scales (Light 0.7, Regular 1, Extra 1.15); the contact shadow scales with it | about 250 ms (S), power2.out | S, G |
| Drizzle | one squeeze-bottle wave in a single pass, level across the middle of the bowl; the bottle tip rides the line at an even squeeze while it draws; a second sauce follows the same way, a little thinner (about three-quarters of the first bead's width) and with shorter waves (about four-fifths as tall), offset half a wave spacing (about 5% of the bowl's width) to the right and about 5% lower | 1000 ms, linear | G |
| Dollop | drop, squash to 0.8, spread | 450 ms, power2.out | G |
| Meter | count-up and fill | 400 ms, power2.out | G |
| Meter tick pop | scale 1.6 and back, tick turns card-white | 420 ms, back.out | G |
| "Named it" stamp | scale 1.6 to 1 at -6 degrees, 2 px shake, hold, fade | 220 ms in, back.out; 1.5 s hold | G |
| Reveal | opening: 150 ms hold, then the bowl scales 1, 1.04, 1 with a ±3 degree wobble while 6 four-point sparkles pop around the rim at a 40 ms stagger; then the name types 35 ms per letter and slams 1.25 to 1; the recipe card rises 40 px | opening 450 ms (wobble 300 ms on 2s); slam 300 ms back.out; card 350 ms | G |
| Limit wobble | rotate -4, 4, -2, 0 degrees; veg portions flash once | 360 ms | G |
| Toast | slide up, hold, slide down | 200 ms; 2 s hold, 5 s with Undo | S |
| Loading mark | wedges fill clockwise, 120 ms apart | 200 ms each, power2.out | G |
| Steam | 3 wisps, cream, peak 75% opacity, rise 16 px, 1 s apart | 3 s loop | G |
| Share sheet card | rise 24 px and fade in | 250 ms, power2.out | G |
| Replay | whole build as one master timeline | 4 s cap (S) | S |
| Video end card | name, macros, allergen tags and site URL on ink; holds at the end of the about 6 s video | 1.5 s hold | G |
| Reduced motion | fade | 150 ms | S |

## 7. Imagery and art direction

### The style

**Hand-drawn Japanese animated-film food.** Think of the food scenes in a cozy hand-drawn animated feature: drawn and cel-painted, not photographed and not airbrushed. Every piece has a fine warm-brown outline. Color is flat, in two tones: a base and one clearly darker, hard-edged shadow shape to the lower right. Highlights are a few small, crisp white shine marks on anything wet or oily, never a speckle of gloss. Shapes are simple and countable: a pile is many separate pieces, not one lump. Color is rich, warm and natural, never neon. Portions look generous and fresh. Appetizing first, cute second.

Fixed visual rules for every asset:

1. **Straight top-down** (90 degrees), so portions, the base and the bowl line up. No 3/4 views.
2. **Light from the upper left**, soft daylight, highlights on the upper-left of every form, shade to the lower right.
3. **No cast shadows** in the art. The app draws `--shadow-table`.
4. **Only the ingredient.** No hands, utensils, packaging, text, logos, plates (except the bowl asset) or garnish that is not the item.
5. **Isolated on a flat plain background** for anything that gets cut out (portions, the base in its bowl, sauce gear), so background removal is clean.
6. **Same palette temperature:** warm, slightly golden whites; never cold blue-grey food. The one exception is the shadow tone on white food (rice, tofu faces), which may be a pale cool grey, as in classic cel shading.
7. **Clean edges:** no halo after cutout, checked on cream, ink and gochujang.

### Plating: composed, not chopped

The bowl is plated, not filled. Owner direction (2026-12-07): the eater mixes the bowl, so the bowl does not need to arrive chopped and mixed. Each ingredient appears as **one whole or neatly cut portion placed with intent**, the way the toppings of a bowl of ramen sit in their own spots on the noodles: a seared thigh sliced into strips and laid in a row, a fan of avocado, a bunch of three florets, a tidy nest of cabbage, a neat heap of beans.

- **The base fills the bowl** to just below the rim, and is generated in the bowl (one image per base). Two bases split the floor in halves, as the spec says: each base image is clipped to its half (first pick on the left) with a soft 4 px seam, and the toppings ring sits over both.
- **Each topping has its own spot.** Toppings share a ring evenly around the base: the first spot at the top right, 60 degrees above three o'clock (on purpose: the mark's wedges start at the top because the mark is a glyph), then clockwise, proteins first and veggies after, in pick order. Each portion turns to follow the rim, so its long edge faces the center.
- **Tucked into the rice, not sitting on it.** Each portion gets a tight contact shadow: a darker, low-opacity ellipse under its lower-right edge, in bowl space so the light stays upper left whatever the portion's turn. It replaces the soft drop shadow. The rice may lap slightly over a portion's outer edge.
- **Inside the bowl.** The limit is the food's edge inside the lip (`BOWL.floor`, 400 of the 1000 viewBox, 80 of the 200-unit bowl), not the bowl's outer rim. A portion may rest on the lip by at most 8 viewBox units of its bounding circle (1.6 on the 200-unit bowl), as ramen toppings sometimes do. This holds at Extra (1.15) with maximum jitter.
- **Shingled.** Neighbors may overlap by up to about 10% of a portion's size, never more. Spots draw clockwise, so each portion sits over the one before it. Never stacked.
- **Spacing grows with fewer toppings.** One to six toppings get larger portions and a tighter ring as they are fewer, so a two-topping bowl still looks generous. On the 200-unit bowl the ring radius by topping count 1 to 6 stays 36, 42, 46, 50, 52, 54. Portion size becomes the largest that keeps the Extra portion inside the floor: 76, 66, 59, 52, 49, 46 (was 96, 90, 82, 76, 70, 66). These are proposed by the demo page; T59 confirms them on the live preview.
- **The table fades into the page.** The linen under the bowl fades at its edges with a static radial mask, so it never shows a hard square edge against the cream page.
- **The "Your bowl" label** beside the bowl wraps instead of truncating.
- **Sauce goes on last, as one squeeze-bottle wave across the bowl,** like ketchup on an omelette. The bowl must look delicious and composed when the sauce lands; the saucing rule below says how.
- **Never** a sauce that floats over the food like a flat sticker, a thick dark outline, sharp zigzag corners, back-and-forth rows, a loose scribble, a single straight stroke, or two sauces tangled across each other.

#### Saucing the bowl

Sauce is the last thing on and the first thing the eye reads, so it follows a fixed rule. Every bowl, any toppings:

1. **When:** after every portion has landed and settled, never before or during. The bowl is finished food first; the sauce dresses it.
2. **Path:** one continuous line in a single pass, traveling level from left to right across the middle of the bowl. The strokes stay upright (steep up and down), about three and a half waves, every turn a long round curve (tops a little tighter than bottoms), with a slight forward lean. The waves are tallest mid-bowl and shorter toward the rim, and the line stops a clean margin inside the rim.
3. **What it crosses:** the wave tips dip onto the portions on either side of the middle band, so the sauce dresses the protein and touches the veg, but never buries a portion: no more than about half of the line lies on any one portion, and some rice shows on both sides of it. Do not rotate the wave to dodge portions; a rotated wave reads as a lightning bolt.
4. **Weight:** a generous bead, about 3% of the bowl's width. It swells a little at the turns, where the hand slows, starts with a small blob and tapers where the squeeze stops. It thins a little where it rides over a portion.
5. **Painted like the food:** the sauce follows the art style, not a plain tube. A fine warm-brown line, the sauce color in two tones with one hard-edged darker band to the lower right, and a few small crisp white shine marks on the upper-left side. The shines break where the line climbs a portion's edge.
6. **Resting on the food:** the line steps up where it climbs onto a portion, sits on a tight soft contact shadow, and soaks faintly into the rice at its edge. No wide or floating shadow.
7. **A second sauce** runs the same way, level, a little thinner (about three-quarters of the first bead's width) and with shorter waves (about four-fifths as tall), offset half a wave spacing (about 5% of the bowl's width) to the right and about 5% lower, so the two lines weave as a pair and the second fills open rice instead of tangling over the first. It draws over sauce 1.
8. **A dollop sauce** pools in the center instead of drizzling.
9. **Check it** at full size and as a 72 px thumbnail: the bowl reads as balanced, the protein stays visible, and the sauce looks glossy and wet, not flat.
- **Never** chopped bits scattered across the bowl, wedge-shaped piles, toppings hidden under each other, or a garnish that is not one of the picked items.

**Never name a studio, film, director or artist** in a prompt, in kit sidecars or in public copy. The repo is public, and the goal is our own style described by its traits, not a lookalike of someone else's. The style block below describes the look in plain visual terms.

### Calibrated against reference stills

The style block was tuned by direct comparison, not from memory. On 2026-12-07 the first style block (soft painted shading, no line work) was generated and laid side by side with official promotional stills of food scenes from hand-drawn Japanese animated features (a bowl of ramen seen from above, bacon and eggs in a pan, a fish pie, a market feast). The stills were viewed for comparison only: they are not in the repo, not shared and never given to the generator.

| Trait in the reference stills | First style block produced | Fixed in the current block by |
|---|---|---|
| Fine warm-brown outline around every piece and its inner details | No line work; soft airbrushed edges | "fine thin warm-brown line art" |
| Flat cel fills: a base tone and one hard-edged darker shadow shape | Smooth gradients, digital-painting look | "flat cel shading in two tones with a clearly darker warm shadow on the lower right"; "no realism, no texture noise" |
| A few small, sharp white shine marks | Glossy speckle over the whole surface | "small crisp white shine marks on oily and wet surfaces" |
| Simple, countable shapes | Shapes blurred into one lump | "simple rounded shapes"; FRAMING names the count and the cut ("sliced into six neat strips"), see Plating |
| Rich, natural food color with a visible seared side | Pale, flat color (after line work was added) | "rich warm natural food colors"; prep words in `{food}` ("deep golden-brown caramelized edges") |
| No faces on food | One test drew a face on a chicken piece | "no faces, no text" |

Re-run this comparison whenever the model, quantization or style block changes.

### Departures from the spec

The spec (2026-12-01 revision) calls for photographic art, stock first. This guide replaces that with one generated style. The first art PR amends every spec passage that assumes photographs, in the same PR that lands the first kit:

| Spec section | What it says now | Amend to |
|---|---|---|
| Intent, Goals 2 and 3 | "real-looking food", "food photo", "photographed food" | painted food, painted art |
| Constraints | "Ingredient art is photographic: free stock photos first" | one generated painted style, no stock |
| Approaches considered | photographic art as the chosen approach | painted generated art |
| Bowl composition | "a photographed ceramic bowl", "photo cutout"; "each protein and each veg gets its own wedge"; the base "fills the bowl floor as a mound" | painted bowl and cutouts; each topping is one whole portion in its own spot on a ring (Plating), and "wedge" becomes "spot" in the editor rules (tap, outline, popover, the filter badge and Flip reflow are unchanged); the base fills the bowl, generated in the bowl |
| Animation choreography | per-form entrances drop 4 to 6 piece cutouts per ingredient, then fade the wedge's pile in under them; Portion scales the piece count; node budget counts piece images | each form's entrance sets one portion down in its spot with that form's character (the Set down rows in Motion); Portion scales the one portion; no pieces, so about 8 `<image>` nodes in the bowl; sauce sits next to paint (drizzle styling per Saucing the bowl) |
| Bowl composition: sauce | "Sauce 1 drizzles on one diagonal; sauce 2 on the opposite diagonal"; the bottle "swoops across the bowl"; drizzles are styled with a dark edge stroke, a live-color stroke and a thin offset white highlight | sauces follow "Saucing the bowl": sauce 1 is one squeeze-bottle wave traveling level across the middle of the bowl; sauce 2 is the same wave, a little thinner (about three-quarters of the first bead's width) and with shorter waves (about four-fifths as tall), offset half a wave spacing (about 5% of the bowl's width) to the right and about 5% lower; the bottle tip follows the line; the drizzle is painted like the food art (fine warm-brown line, two-tone cel shade, a few crisp shines) and rests on the food (steps up onto portions, contact shadow, faint soak into the rice), revealed by a wide mask stroke along its centre line; the goo filter applies to the dollop only, because on a drizzle it would erase the fine line and the shines; the dollop is unchanged |
| Cards and portions | "hero photo, full bleed, on the same linen surface" | painted hero on painted linen (the rule stands, the medium changes) |
| Empty, loading and error states | "the empty bowl photo" | the empty painted bowl |
| Catalog: ingredient table | "Photo brief" column | "Art brief" (the briefs stand) |
| Catalog: sauce components | "a photo of each component (a small ramekin...)" | a painted ramekin per component |
| Sharing | previews are JPEG "because they are photographic" | JPEG because the art is painted and full color (format unchanged) |
| Ingredient art | photographs, stock first, true color, 1,500 px minimum, photographed bowl and linen | the rows below |

| Ingredient art says | This guide says | Why |
|---|---|---|
| Photographs of real food, cut out | Hand-drawn, cel-shaded anime-style food, generated, cut out | Owner wants one generated style that themes the whole site |
| Free stock photos first, generated only where stock fails | Generated only. No stock, no mixing | Stock and paint side by side breaks the style |
| True color, color normalized across photographers | Painted color, warm and saturated, consistent by prompt; normalization pass still runs | One generator and one style block replace cross-shoot normalization |
| At least 1,500 px across the subject | Generated at 768 px for portions, bases and sauce gear, 1024 px for the empty bowl and linen; final sizes are 320 to 384 px at 2x (640 for the bowl and base) | A portion is about a third of the bowl on screen; 768 px is ample and twice as fast |
| Asset kit: hero, pile, and 4 to 6 piece cutouts in an atlas | One portion cutout per topping, and one base-in-bowl image per base. No piles, no pieces, no atlas | Plating: the bowl is composed from whole portions |
| Placement and determinism: a seeded random "picks piece frames, positions, rotations and scale jitter" | Positions are the fixed spots on the ring (Plating). The seed (item id and spot) picks only a small rotation and scale jitter for the one portion. There are no piece frames | Plating: one portion per spot |
| Size budget: "pile 360 px, 45 KB or less; pieces atlas 35 KB or less" | Portion cutout 384 px, 45 KB or less; base-in-bowl image 640 px, 60 KB or less. Hero, bowl and linen budgets are unchanged | No piles or pieces; the base is generated in the bowl |
| Goal 11: Portion changes "piece count and mound scale" | Portion scales the one portion (Light 0.7, Regular 1, Extra 1.15) | No pieces |
| Goal 15 and Accessibility hover: limit feedback "flashes the wedges"; hovering a card "highlights its wedge" | The veg portions flash; hovering a selected card highlights its portion, and hovering a portion highlights its card | The bowl has spots, not wedges |
| Hero: a top-down close crop of a full serving | Hero is composited, not generated: the portion cutout scaled to fill the square on a crop of the painted linen | Keeps card and bowl on one table (spec, Cards) and saves 39 generations |
| Bowl: photographed ceramic bowl. Surface: softly textured linen | Painted ceramic bowl and painted linen, same style | One style everywhere |
| Kit sidecar with source, author, license or generator and prompt | Unchanged, and must include model, quantization, steps, size, seed and the full prompt | Reproducible reruns |

Unchanged from the spec: sauce liquid, steam and allergen icons stay vector; the dollop's styling (radial highlight) and its goo filter; top-down, upper-left light, no hands or utensils, the generation pipeline, and the hero, bowl and linen size budgets. Two copy strings also come straight from the spec: "This bowl hit the floor" with "Build your own", and "Nothing yet" with "Build your bowl".

### Generator setup

- **Model:** FLUX.1-schnell (Apache-2.0, commercial use of output allowed), run locally on the owner's M1 Pro 16 GB (owner decision 2026-12-07, replacing Workers AI). Runner: mflux 0.24 with the 4-bit community weights `mflux-community/flux-1-schnell-mflux-q4` (9.6 GB; peak MLX memory 16.8 GB, so close other heavy apps).
- **Measured speed (2026-12-07):** 110 to 170 s per 1024 px image and about 70 to 145 s per 768 px image, model load included, one process per image.
- **Settings:** 4 steps, guidance 0 (schnell is distilled and ignores CFG and negative prompts), sizes in multiples of 16.
- **Exclusions are written as positive statements** ("alone on a plain flat background") because negative prompts do nothing on schnell.
- **Seeds:** fixed per asset and recorded. Generate 3 seeds per prompt, pick one, record all three.
- **Prompt length:** keep each full prompt to about 150 words. T5 reads 256 tokens on schnell (about 1.3 to 1.5 tokens a word, so 200 words would truncate), and CLIP reads only the first 77 tokens. Count every style-test prompt with the T5 tokenizer and record the count.

### Prompt template

Every prompt is `FRAMING` (with the subject filled in) followed by the fixed `STYLE` block. The subject goes first so CLIP's 77 tokens see the food; STYLE (about 70 words) fits inside T5's 256. Only FRAMING changes per asset.

```text
STYLE = "Classic hand-drawn anime food illustration from a 1990s Japanese animated
film. Fine thin warm-brown line art, flat cel shading in two tones with a clearly
darker warm shadow on the lower right of each piece, simple rounded shapes, rich warm
natural food colors, small crisp white shine marks on oily and wet surfaces. Flat
painted look, no texture noise, no realism, no faces, no text. Seen from directly
above, flat top-down view. No cast shadow."
```

| Asset | FRAMING | Size |
|---|---|---|
| **Portion** (one per topping: the bowl spot and the card hero) | "{arranged portion}, alone on a plain flat light grey background." | 768 x 768 |
| **Base in the bowl** (one per base) | "One round ceramic bowl with a warm off-white glaze and a thin soy-brown rim line, filled to just below the rim with {base}, smooth even surface, centered, alone on a plain flat light grey background." | 768 x 768 |
| **Bowl** (empty states) | "One empty round ceramic bowl with a warm off-white glaze and a thin soy-brown rim line, centered, alone on a plain flat light grey background." | 1024 x 1024 |
| **Linen surface** | "A seamless texture of plain warm cream woven linen fabric seen close up, filling the entire frame edge to edge, very subtle fine weave lines, evenly lit, completely empty, nothing on it." | 1024 x 1024, made seamless in post |
| **Sauce cup** (station) | "One empty round clear glass mixing cup, centered, alone on a plain flat light grey background." | 768 x 768 |
| **Sauce ramekin** (one per component, the station chip) | "One small round ceramic ramekin filled with {sauce component}, centered, alone on a plain flat light grey background." | 768 x 768 |
| **Squeeze bottle** | "One empty clear plastic squeeze bottle with a pointed red cap lying flat, centered, alone on a plain flat light grey background." | 768 x 768 |

Heroes are not generated: the pipeline composites each portion cutout, scaled to fill about 85% of the square, onto a crop of the linen tile. Ramekin chips are composited onto linen the same way. A base's card hero is a crop of its base-in-bowl image.

`{arranged portion}` is written per item from the catalog's art brief (the spec's "Photo brief" column) as **one whole or neatly cut serving, arranged the way a careful cook would place it**: name the count, the cut and the arrangement, then the prep that makes it appetizing. "One seared chicken thigh, sliced across into six neat strips laid in a slightly fanned overlapping row, deep golden-brown caramelized edges"; "Seven thin slices of ripe avocado fanned out in a neat overlapping arc like a hand of cards". Never "pieces", "chunks", "scattered" or a loose "heap of" (a "neat" or "rounded heap" is fine): those produce the chopped look the Plating rules forbid. The forms still matter for motion: chunk items are sliced or cut whole pieces in a row, slice items a fan, shred items a nest, round items a neat heap, florets a small bunch.

The prompt asks for a light grey ground, but in this style the model paints a near-white cream ground regardless. That is fine: cutout does not rely on the ground color. It flood-fills from the image border through ground-colored pixels and painted cast shadows (the ground color scaled down evenly), and stops at the fine brown outline that closes every piece, so white rice, pale tofu tops and the bowl glaze stay solid. ML segmentation (rembg, isnet-general-use) was tried first and left pale food half-transparent, so it is not used. `tools/process_examples.py` is the reference implementation.

### Run plan

The 78 catalog entries in `tests/contract/registry.lock.json` are 39 ingredients and 39 sauce components. Each ingredient needs one image: a portion for a topping, or a base-in-bowl image for a base (39 prompts; the hero is composited). Each sauce component needs one ramekin (39). Shared assets are the empty bowl, linen, sauce cup and squeeze bottle (4). That is 82 prompts. At the measured 2 to 2.5 minutes each, one seed of everything runs in about 3 hours; generate one seed, review, and reroll only failures with the next seed (in the example set the empty bowl took a second seed, and the linen needed a stronger framing, a crop and color normalization).

1. **Style test** (2026-12-07): the 11 prompts below. The owner approved the sheet; quantization and the style block are locked.
2. **Run 1** (2026-12-09): every portion, base, ramekin and shared asset, seed 1. 73 passed review.
3. **Review and cull:** each checked against the Plating rules and the pass list; failures flagged for reroll.
4. **Run 2** (2026-12-10): 7 rerolls on seed 2. Salmon and steak passed. The linen (cookies in the corners), sauce cup, cumin and paprika failed; the linen keeps its style-test proof and the sauce cup is drawn in vector instead (`SauceStation/Cup.tsx`).
5. **Run 3** (2026-12-11): cumin and paprika on seeds 3 and 4, plus eggs, red cabbage, carrot and romaine, whose run 1 cutouts kept a white paper disc or lost a piece (see Lessons).
6. **Pipeline** (`npm run art:pipeline`): cutout, normalize, trim, hero and chip compositing onto linen, WebP 2x and 1x, manifest. No atlas: there are no pieces. PR 113 shipped 75 kits on 2026-12-11.

### Lessons from the runs

Add these to the pass list for any reroll or new item.

- **Multi-piece portions keep every piece.** Four eggs, a row of shrimp and a fan of tuna are several separate shapes. The cutout keeps every shape at least 15% the size of the largest and drops only crumbs (`scripts/art/pipeline/cutout.mjs`, `mainParts`). Check the count on the sheet: a portion that lost a piece fails.
- **No paper, plate or board under a portion.** Shredded and leafy items (red cabbage, carrot, romaine) sometimes come back on a white paper disc. The outline closes around it, so the cutout keeps it, and it shows as a white halo in the bowl. Check every portion composited on a dark color, not on cream, where white hides.
- **No lettering on ramekins.** Spice ramekins can bake in a label ("CUMIN"). Reroll any image with letters, even faint ones.
- **The rim stays clean.** A splatter over a ramekin rim fails; it reads as a mess, not as sauce.
- **Seamless textures need checking at the tile edge.** The linen reroll put cookies in its corners. Tile it 2 by 2 before accepting it.

### Style-test prompts

Each line below is the full FRAMING; append the STYLE block verbatim. Subjects follow the spec's art briefs. Together they cover every form, the hardest cutouts (white rice on a white glaze, pale tofu, dark beans) and the shared assets. These are exactly the prompts behind the example art.

1. Base, grain (white on cream): "One round ceramic bowl with a warm off-white glaze and a thin soy-brown rim line, filled to just below the rim with fluffy steamed white jasmine rice, smooth even surface, centered, alone on a plain flat light grey background."
2. Chunk, sliced: "One seared chicken thigh, sliced across into six neat strips laid in a slightly fanned overlapping row, deep golden-brown caramelized edges, alone on a plain flat light grey background."
3. Chunk, light on cream: "Five crispy fried tofu slabs with golden-brown crisp sides and pale cream tops, laid in a neat overlapping row, alone on a plain flat light grey background."
4. Slice, whole fillet: "One whole roasted salmon fillet portion, pink-orange flesh with pale fat lines and a lightly browned top, alone on a plain flat light grey background."
5. Floret: "Three whole roasted broccoli florets with charred tips nestled together in a neat small bunch, alone on a plain flat light grey background."
6. Slice, fan: "Seven thin slices of ripe avocado fanned out in a neat overlapping arc like a hand of cards, bright green outer edge and pale yellow-green flesh, alone on a plain flat light grey background."
7. Shred: "One neat tidy nest of finely shredded purple red cabbage, alone on a plain flat light grey background."
8. Round (dark): "One small neat rounded heap of glossy simmered black beans, alone on a plain flat light grey background."
9. Bowl: as in the table.
10. Linen surface: as in the table.
11. Ramekin: "One small round ceramic ramekin filled with glossy red gochujang paste, centered, alone on a plain flat light grey background."

**Pass when:** all eleven read as one artist's work side by side on cream, and match the reference-stills traits above (outline, two-tone cel fill, small shine marks); each portion reads as one whole, intentionally arranged serving, not chopped bits; food looks good enough to want; light comes from the upper left; no text, hands, utensils or stray props survive the cutout; cutouts on 1, 3 and 8 have clean edges on cream, ink and gochujang; the composited bowl (1 with 2 and 5 set in their spots) looks plated; every prompt's T5 token count is under 256.

### Example art

`examples/index.html` (section "Example art") shows every image this guide uses as an example, generated with the template above and processed into WebP, with the model, quantization, steps, size, seed, seconds and full prompt for each; `examples/art/credits.json` holds the same record. The demos (cards, the plated sample bowl, the placing entrances, portion, sauce, step change) all use this art. It is a sample, not the catalog: the 11 style-test prompts plus the squeeze bottle and sauce cup, and the three composited card heroes.

To rebuild it: `python3 -I tools/generate_examples.py ~/slop-bowl-art/brand-examples` (reads `tools/examples-art.json`, skips images that exist), then `python3 -I tools/process_examples.py ~/slop-bowl-art/brand-examples/raw` (cutout, trim, compose heroes, write the gallery; needs numpy, scipy and Pillow). Seed picks live in `tools/examples-picks.json`. Originals stay outside the repo.

### Art catalog

`examples/index.html` (section "Art catalog") shows every kit the site ships, grouped as the builder groups them: bases (base in the bowl and its card hero), proteins and veggies (portion and card hero on linen), sauce components (ramekin chip) and the shared bowl and linen. Each card shows the item id, seed, size, date and the framing half of its prompt. Images load from `src/art/kits/` and are never copied, so the catalog always matches the site. An item still on a placeholder says so.

Rebuild it after any kit lands or changes: `node docs/brand/tools/catalog.mjs`. It reads the catalog order from `src/data` and each `kit.json`.

## 8. Iconography

- **Allergen and diet icons stay vector** (spec), redrawn to match the type: 24 px grid, 2 px rounded strokes, round caps and joins, ink on a neutral pill, the allergen color as a left border or a dot. No painted icons, no filled color icons.
- UI icons (back, share, undo, sound, close) use the same stroke style. One icon set, drawn or chosen once (an OFL or MIT rounded line set), never mixed.
- Sauce liquid and steam are vector and live-colored; the drizzle is drawn in vector to look painted (Saucing the bowl), and the dollop keeps the spec's radial highlight.

## 9. Share card, OG and video end card

One layout family, built by the existing export render. Content follows the spec (Sharing, Image cards): bowl, name, ingredients, kcal / P / C / F, allergen tags with the legend strip, and the site URL printed on the image.

- **Ground:** cream surface. The painted bowl on a disc of the painted linen, with `--shadow-table`.
- **Name:** M PLUS Rounded 1c Black in ink, centered, up to two lines, about 7% of the card width.
- **Ingredients:** one line in 400 ink-2, base, protein and veg in pick order, then the sauce names.
- **Numbers:** kcal / P / C / F in 700 on one line, "approx." in 400 ink-2.
- **Allergens:** the vector tags in a row, then the legend strip (icon and word for each tag shown).
- **Footer:** the horizontal lockup bottom-left; the full URL, host and path, bottom-right in 700 ink-2. Never just the path.
- **Story 1080 x 1920:** bowl in the upper half, then name, ingredients, numbers, allergens, footer. **Square 1080 x 1080:** bowl left half, the same stack right half. **OG 1200 x 630:** bowl left, name and numbers right, no allergen strip (the link preview text carries allergens). **Video end card:** the story layout on ink with the reversed stacked lockup in place of the footer lockup and cream text.
- Default home OG: the stacked lockup beside a painted archetype bowl, tagline "Build your bowl."

## 10. Logo

Files in `assets/logos/`, built by `tools/logos.mjs` (wordmark outlined from M PLUS Rounded 1c Black).

| File | Use |
|---|---|
| `logo-horizontal.svg` | Default lockup on cream or card |
| `logo-horizontal-reverse.svg` | On ink or gochujang |
| `logo-horizontal-mono.svg` | One ink |
| `logo-stacked.svg`, `logo-stacked-reverse.svg` | The video end card, the default home OG, social avatars and banners. Share cards use the horizontal lockup |
| `mark.svg`, `mark-mono.svg`, `mark-reverse.svg` | Mark alone |
| `favicon.svg` | Replaces `public/favicon.svg` in the restyle task |

- Wordmark: "Slop Bowl Club", title case, Black, tracking -0.01em. Mark height is 2.4 times the cap height; the gap is a third of the mark.
- Clear space: a quarter of the mark's diameter on every side. Minimum: mark 16 px, horizontal lockup 120 px wide, stacked 72 px wide.
- Never recolor, reorder, rotate or stretch the wedges; never put the lockup on a painted image; never outline or shadow it.

## 11. Voice

**Cozy deadpan.** A calm friend at the counter who has seen every bowl and judges none.

### Rules

- Short. Buttons are verbs ("Add to bowl", "Share link", "Surprise me").
- Jokes are dry and land in the last word. One per screen at most.
- Food words over app words: "bowl", "chef", "spoon", not "item", "user", "submission".
- Never shame portions, calories, macros or choices. Numbers are "about" and "approx."
- No exclamation pile-ups, all caps, emoji or hashtags. One exclamation mark per screen at most, and only on a signature beat ("Named it!").
- Generated bowl names keep the slop nouns (Goblin, Gremlin, Hustle, Situation, Slop) and stay kind.

### Do and don't

| Context | Write | Avoid |
|---|---|---|
| Fifth veg | Bowl's full, chef. | Error: you can only select 4 vegetables! |
| Landing | Build your bowl. | Welcome to the ultimate bowl-building experience! |
| Bad share link | This bowl hit the floor. [Build your own] | Invalid share code. Please try again. |
| Preset match | Named it: Spicy mayo. | Congratulations! You've unlocked Spicy Mayo! |
| Empty My bowls | Nothing yet. [Build your bowl] | You haven't created any bowls. Get started now! |
| Big bowl | About 980 kcal. A big bowl. | Whoa, that's way too many calories. |
| Share text | The Gochujang Goblin. 46 g protein. Rebuild it here: [link] | Check out my AMAZING healthy bowl!! #slop |

## 12. Do and don't

**Do**

- One gochujang primary action per screen.
- Bowl names and headlines in Rounded Black, solid ink.
- Let the painted food be the only big color on screen.
- Plate the bowl: each topping one whole or neatly cut portion in its own spot, like a ramen bowl.
- Finish with sauce by the saucing rule: one level wave across the middle, painted like the food, resting on it.
- Use the wedge mark as the only decorative device.
- Keep allergen icons vector, on neutral pills.
- Build every prompt from the style block and record the seed.
- Honor reduced motion everywhere.

**Don't**

- Any text on yolk or scallion, white text on cream, gochujang text on ink.
- Stock photos or a second illustration style next to the paint.
- Studio, film or artist names in prompts, sidecars or copy.
- Food-filled letters, UI textures (paper, linen behind text, grain overlays), outlined wordmarks.
- Recolored, rotated or reordered wedges in the mark.
- Chopped bits scattered across the bowl, or toppings clipped into wedge-shaped piles.
- Sauce that floats like a flat sticker, has a thick dark outline, buries a portion, or tangles with a second sauce; sharp zigzag corners, back-and-forth rows, a loose scribble, or a single straight stroke.
- Food shaming, exclamation pile-ups, emoji.
- A second typeface, or faked italics.

## 13. Hand-offs

Every decision in this guide is made. These are the tasks it feeds, in order:

1. **Style test** (Imagery, Style-test prompts): the example art is that sheet, generated from exactly those prompts. The owner's approval of it in this guide's review locks the style block and the plating rules before the full run.
2. **Site restyle:** self-host the Latin subsets and set `--f-display` and `--f-body` in `tokens.css` and `tokens.ts` (the only token value change; closes D9), swap in `favicon.svg` and the lockup, restyle components per section 5, the share card per section 9. Color, space, shape and motion token values stay. Visual baselines will change; the PR explains each one.
3. **Art runs** (SUMMIT-468, 483 to 486): amend every spec section in the Departures list (Bowl composition and Animation choreography change the builder's layout and entrances, so the bowl and motion tasks pick up the amended text), run 1, rerolls, then the pipeline.
4. **Open decisions:** D10 (brand direction) is answered by this guide; D-ImageGen becomes "FLUX.1-schnell, local, owner's Mac" per the 2026-12-07 decision. Update `docs/factory/open-decisions.md` in the restyle task.
