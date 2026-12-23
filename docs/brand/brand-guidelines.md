# Slop Bowl Club: brand guidelines

**Version:** 2.0, 2026-12-22 (the drawn look and deep bowl). Companion files in this folder: `examples/index.html` (mockups and motion demos), `site/brand.json` (tokens), `brand-hub.json` (logos, voice, imagery, rules), `brand-hub/index.html` (the built, interactive hub), `assets/logos/*.svg`, `tools/logos.mjs` (rebuilds the logos).

This guide holds the rules for the site's look, motion, art and voice. The [drawn look design](../superpowers/specs/2026-12-22-drawn-look-deep-bowl-design.md) holds the numbers for the camera, the bowl and the frames, and wins where the two disagree.

## Principle

**A quiet kitchen around loud food.** The food is the spectacle: every ingredient is drawn in one style, hand-drawn Japanese animated-film food, rich and a little better than real, and plated like a ramen bowl in one deep bowl seen from slightly above. Everything around it belongs to the same drawn world and stays calm: rice-paper cream, soy-brown ink, one terracotta accent, one rounded typeface, a mark taken from the product's own mechanic. The page is simple and clean. There is no scenery.

Three anchors carry the brand:

| Anchor | What | Source |
|---|---|---|
| **The deep bowl** | One hand-drawn bowl with real depth, seen from slightly above; each topping a whole portion in its own spot | Owner, 2026-12-07 and 2026-12-22 |
| **The drawn frame** | Every component is drawn: ink outline with a slight wobble, flat fill, one hard-edged shade | Owner, 2026-12-22 |
| **Cozy deadpan** | Short, warm, dry copy that never judges food | Owner, intake Q2; repo rule "never shames anyone's food choices" |

Intake answers (owner, 2026-12-07): art style hand-drawn Japanese animated-film food, then plated like a ramen bowl rather than chopped; voice cozy deadpan; type M PLUS Rounded 1c only; color keep warm cream and terracotta; logo top-down wedge bowl.

## Examples

`examples/index.html` holds mockups and demos for this guide. Open it in a browser (it uses the logo files next to it).

**The page shows version 2.0:** the deep bowl, the drawn frames and the finished art, with the tokens and frames loaded from `src/styles`. The sauce demo runs the site's own pour code. Where the page and this guide differ, this guide wins.

- **Part one, include and leave out:** eight pairs, each a mockup of what ships next to a mistake that is easy to make, with the reasons: landing hero, selected ingredient card, allergen tags, copy in the moment, story share card, decoration, Reveal screen, feed card.
- **Part two, creative elements and how they move:** a live demo for every moving element, each with its trigger, motion, timing, easing and reduced-motion behavior: loading mark, press and select, step change, idle steam, picks by ingredient form (grain, chunk, slice, shred, round, floret), portion, the five sauce pours, protein meter pop, "Named it" stamp, Reveal, limit wobble and toast, share card.
- **Show reduced motion** switches every demo to what reduced-motion users get.
- **Example art:** the finished pictures the page uses, with prompts.
- **Art catalog:** every kit the site ships, grouped by step, loaded straight from `src/art/kits/` (Imagery, Art catalog).
- **Element inventory:** what each element is made from (painted, vector, tokens) and whether it moves.

Food in the demos is the finished art from `src/art/kits`.

## 1. Color

### Tokens, mapped onto contract C8

C8 token names are frozen; values may change. The palette already fits the brand and passes contrast: no existing color, space, shape or motion value changes. The drawn frames add four color tokens. The brand hub uses Summit role names; this table is the bridge, and `brand.json`'s `accent` is the same gochujang as C8 `--c-accent`, so mapping by name is safe.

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
| `--c-art-line` | `#7a4f1e` | `artLine` | Soy glaze | Motion effects only: contact ticks, glint outline, focus lines. Never text or UI |
| `--c-line` | `#3d2614` | | | The drawn outline (12.6:1 on the page) |
| `--c-card-shade` | `#eadcc2` | | | The hard-edged shade on a card or paper fill |
| `--c-accent-shade` | `#96300f` | | | The hard-edged shade on a gochujang fill |
| `--c-selected` | `#fff3e4` | | | The pale warm fill of a selected control |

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
- Corners: `--r-card` 12 px for cards and sheets, `--r-pill` for buttons, tags and the step row. The rounded type and rounded corners are the same idea; keep everything soft-cornered. Drawn frames follow these shapes.
- Shadow: light comes from the upper left, in the art and in the UI alike. A drawn frame carries one hard-edged shade at its lower right. Where a component needs to lift off the page, it uses `--shadow-table`. Under food and under the bowl, shadows are flat, hard-edged ellipses in warm brown at low opacity, with no blur.
- Surface: flat cream. The painted linen is gone everywhere. No scenery, painted backdrops, paper texture or decorative props on any page.

## 4. The motif: the wedge bowl

The mark is the bowl the builder makes, seen from above and reduced to a glyph: a soy rim, six wedges with constant-width gaps for the six topping spots, the base as negative space in the middle. Wedges run clockwise from the top in the builder's own order: two protein wedges in gochujang, then four veg wedges alternating scallion and yolk. The art never uses wedges: in the bowl itself each topping is a whole portion set in its spot (Imagery, Plating). The wedge is the mark's shorthand for that, the way a logo simplifies what it stands for.

It is the only decorative device. The drawn frames (Components) are the shape of the UI, not a motif.

- Favicon and app icon (the color mark).
- Section heads on the about page and archetype pages: the one-color mark at 20 px, left of the title.
- Loading, outside the builder only: on a share button whose image is not ready (the spec's "short spinner"), and on route loads such as the feed. The one-color mark, wedges filling clockwise, one per 120 ms; reduced motion shows the static one-color mark with the word "Loading". The builder never shows it: the spec gives the builder skeletons and dominant-color placeholders.
- The share card corner and the video end card.

Never add other motifs, patterns or textures to the UI.

## 5. Components

Every component is drawn: an ink outline with a slight wobble, a flat fill and one hard-edged shade at the lower right. The design holds the [frames](../superpowers/specs/2026-12-22-drawn-look-deep-bowl-design.md#the-drawn-frame), the [states](../superpowers/specs/2026-12-22-drawn-look-deep-bowl-design.md#states) and [what changes on each component](../superpowers/specs/2026-12-22-drawn-look-deep-bowl-design.md#what-changes-where). The brand rules:

- One primary button per screen.
- Never a gochujang fill on a card.
- The allergen color is a dot or a left border, never a fill.
- The focus ring is crisp, never wobbled.
- A frame never filters or distorts text, icons or food, and never changes an element's size.

## 6. Motion character

**Set down like a cook plating ramen, timed like hand-drawn animation.** Each portion is placed in its spot by an unseen hand, lands with one small contact drawing, holds still for a beat, then rests. Nothing is thrown or rained in. No looping bounce, spin or strobe. The idle steam is the only loop. Design and reasoning: `docs/superpowers/specs/2026-12-11-anime-plating-motion-design.md`, with the moves for the deep bowl in the [drawn look design](../superpowers/specs/2026-12-22-drawn-look-deep-bowl-design.md#motion).

Every squash, scale and grow happens around the portion's resting point, so a portion never lifts off the rice. Its contact shadow stays on the rice while the portion comes down, and appears on contact. In the table, u is one unit of a bowl 200 units wide.

- **Drawings, not curves.** Set-downs move in held drawings, the way hand-drawn anime does: travel changes the picture every 83 ms ("on 2s", 12 a second), settles every 125 ms ("on 3s", 8 a second). The easing curve still decides where each drawing lands; the stepping only decides when the picture changes. The snap comes from leaving out in-betweens. Everything else on the site (press, toasts, meter, step changes) stays smooth.
- **Contact is one drawing.** At most an 8% squash, held for a single drawing. Rigid food (slices) does not squash. Soft food (eggs, tofu, paneer) adds a short jiggle after contact.
- **The still beat (ma).** After a portion settles, 150 ms of stillness before any glint. Stillness is what makes the motion read.
- **Never slower to build.** A set-down's move lasts at most 700 ms. Its tail (jiggle, still beat, glint) adds at most 600 ms and never blocks input. Any new pick, removal, Portion change or step change first jumps a running set-down to its end.
- **No two picks stamped alike.** Each set-down gets a seeded ±8% duration and ±4 degree start rotation, seeded from the item and its spot, so a replay matches the live build.
- **Feedback in the art's own line.** Effects are drawn in the art line color `--c-art-line` (#7a4f1e: a warm brown a step darker than the median kit outline, #8e5f1d, so it reads on white rice), at the stroke width of the kit outlines at bowl scale. They are vector, sit above the portions, follow their spot, never cover food, never outlast their beat and are never exported. No screen shake, confetti, full-screen flash or flash above 0.6 opacity.
- **Overshoot is allowed only on:** the floret pop, the chunk settle, the slice's 1 degree overshoot, the soft jiggle, the card check pop, the meter tick pop, the "Named it" stamp, the Reveal opening and the Reveal name slam. The three signature beats (meter pop, stamp, name slam) and the Reveal opening stay under 600 ms (spec).
- Reduced motion: every entrance is a 150 ms fade, with no effects, no steam, no wobble and no overshoot; the hero shows the finished bowl; the loading mark is static. This is a requirement, not a preference.
- Transform and opacity only (plus stroke draw-on for sauce and line effects), per the repo's motion rules. No SVG filter on anything that animates.
- The spec sets the vocabulary (press, swap, toast, error, signature beats, reduced motion) and leaves exact easing and durations to the builder (spec, Left to the builder). The table below sets them, and `examples/index.html` runs exactly these numbers.
- Easing: smooth entrances `power2.out`; exits are the entrance reversed at 1.5x speed, ending in a fade (spec).

### Durations and easing

`S` = set by the spec. `G` = set by this guide where the spec leaves it open.

| Element | Motion | Duration and easing | Source |
|---|---|---|---|
| Press | scale 0.96 and back | 80 ms | S |
| Card check | pop 0 to 1.15, settle at 1 | 200 ms, power2.out | G |
| Step or filter change | out: fade; in: fade and rise 8 px, 30 ms stagger, max 8 staggered | out 100 ms (S); in 200 ms, power2.out (G) | S, G |
| Base (grain): fill | rises from 14 u below its place to level while scaling from 0.94, like the bowl filling; base puff as it arrives | 450 ms on 3s | G |
| Chunk: chopsticks place | starts at scale 1.12, 8 u above, transparent; fades in on the first drawing, lowers to its spot; contact scaleX 1.04, scaleY 0.96 for one drawing; settles | lower 250 ms, power2.in, on 2s; settle 160 ms, back.out(1.4), smooth | G |
| Slice: slide in | starts 8 u behind its spot with a 6 degree tilt, slides flat in 3 drawings, overshoots 1 degree, settles in 2 drawings; no squash | 375 ms on 3s, then 2 drawings | G |
| Shred: nest drop | lowers with a sway of -6, 4, 0 degrees; contact squash 2% for one drawing | about 500 ms; lower on 2s, sway on 3s | G |
| Round: pour and settle | arrives from the nearer side of the bowl, 20 u, tilting from -10 degrees to 0; contact jitter x ±1 u for 2 drawings | about 420 ms on 2s | G |
| Floret: pop | grows from its resting point, 0.01 to 1.08, then 1 | 380 ms, back.out(1.4), on 2s | G |
| Soft jiggle (eggs, tofu, paneer) | after contact: scaleY 1.03, 0.99, 1 | 375 ms on 3s (tail) | G |
| Still beat | hold after the settle, before any glint | 150 ms (tail) | G |
| Contact ticks | 3 to 5 short strokes of `--c-art-line` along the front of the portion's foot; draw on at the contact drawing, then fade | 80 ms draw, 120 ms fade | G |
| Glint (eggs, salmon, tuna, chicken thigh, steak, avocado, cherry tomatoes) | one four-point white star, thin `--c-art-line` outline; scale 0, 1, 0, once | 200 ms on 3s, after the still beat (tail) | G |
| Base puff | 3 cream curls at the rim rise 6 u and fade | 300 ms on 3s | G |
| Bowl full | when a veg pick brings veg to its limit (4): 6 focus lines around the rim ellipse draw on and fade, then 2 steam wisps rise; not on the protein limit | 160 ms, then the wisps | G |
| Rapid input | a running set-down jumps to its end before the next pick, removal, Portion or step change | instant | G (replaces the spec's 90% rule) |
| Reflow | other portions glide in straight lines to their new spots and sizes (GSAP Flip), with no turning; the new one is set down as they finish | 300 ms, power2.out | S (Flip), G |
| Portion change | the portion scales around its resting point (Light 0.7, Regular 1, Extra 1.15); the contact shadow scales with it | about 250 ms (S), power2.out | S, G |
| Sauce: thick, squeezed | squeezed on along its line under a falling strand, a bead swelling at each low turn; the stack sinks to 0.975 of its height and comes back | 640 ms: squeeze 420 ms even, settle sine.inOut; smooth | G |
| Sauce: thick, spooned | three spoonfuls drop 130 ms apart; each squashes to 0.74 as it lands and presses the ones below to 0.94; the peak is pulled up last | 640 ms: falls power2.in, settles sine.inOut; smooth | G |
| Sauce: medium (honey too) | spreads from where it lands, then five drips let go one by one; with room beside the topping, one runs on into a pool that grows | 680 ms: spread power2.out, drips sine.inOut, pool power2.out; smooth | G |
| Sauce: thin | splashes flat, runs down at once, spreads into a pool, and the stain soaks in last | 600 ms: splash and pool power3.out, runs sine.inOut; smooth | G |
| Sauce on the base alone | lands in the middle and levels out | its look's time; power2.out, thin power3.out | G |
| Sauce when a topping moves | glides with its topping in the same reflow; if its topping goes, it glides to its next one; it is not poured again | the reflow's 300 ms or the portion change's 250 ms, power2.out | G |
| Sauce when a new topping takes it | stays where it is, or on its old topping, until the new one lands, then glides over | 300 ms from the landing, power2.out | G |
| Sauce between base and topping | the new shape fades in over the old one, which goes once it is covered, so some sauce always shows | with the glide | G |
| Two sauces at once | the second starts while the first still drips | 300 ms apart | G |
| Sauce change | the new sauce is poured over the old one, which fades once it is covered | the new look's time | G |
| Meter | count-up and fill | 400 ms, power2.out | G |
| Meter tick pop | scale 1.6 and back, tick turns card-white | 420 ms, back.out | G |
| "Named it" stamp | scale 1.6 to 1 at -6 degrees, 2 px shake, hold, fade | 220 ms in, back.out; 1.5 s hold | G |
| Reveal | opening: 150 ms hold, then the bowl scales 1, 1.04, 1 with a ±3 degree wobble while 6 four-point sparkles pop around the rim ellipse at a 40 ms stagger; then the name types 35 ms per letter and slams 1.25 to 1; the recipe card rises 40 px | opening 450 ms (wobble 300 ms on 2s); slam 300 ms back.out; card 350 ms | G |
| Limit wobble | rotate -4, 4, -2, 0 degrees; veg portions flash once | 360 ms | G |
| Toast | slide up, hold, slide down | 200 ms; 2 s hold, 5 s with Undo | S |
| Loading mark | wedges fill clockwise, 120 ms apart | 200 ms each, power2.out | G |
| Steam | 3 wisps, cream, peak 75% opacity, rising 16 px from the back of the food, 1 s apart | 3 s loop | G |
| Share sheet card | rise 24 px and fade in | 250 ms, power2.out | G |
| Replay | whole build as one master timeline | 4 s cap (S) | S |
| Video end card | name, macros, allergen tags and site URL on ink; holds at the end of the about 6 s video | 1.5 s hold | G |
| Reduced motion | fade | 150 ms | S |

## 7. Imagery and art direction

### The style

**Hand-drawn Japanese animated-film food.** Think of the food scenes in a cozy hand-drawn animated feature: drawn and cel-painted, not photographed and not airbrushed. Every piece has a fine warm-brown outline. Color is flat, in two tones: a base and one clearly darker, hard-edged shadow shape to the lower right. Highlights are a few small, crisp white shine marks on anything wet or oily, never a speckle of gloss. Shapes are simple, countable and solid: rounded volume with real depth, and a pile is many separate pieces, not one lump. Color is rich, warm and natural, never neon. Portions look generous and fresh. Appetizing first, cute second.

Fixed visual rules for every asset:

1. **One camera:** a three-quarter view from slightly above, tilted down about 35 degrees. Food seen straight down reads as flat and fails.
2. **Light from the upper left**, soft daylight, highlights on the upper left of every form, shade to the lower right.
3. **No cast shadows** in the art. The app draws them.
4. **Only the ingredient.** No hands, utensils, packaging, text, logos, plates (except the bowl asset) or garnish that is not the item.
5. **Isolated on a flat plain background** for anything that gets cut out, so background removal is clean.
6. **Same palette temperature:** warm, slightly golden whites; never cold blue-grey food. The one exception is the shadow tone on white food (rice, tofu faces), which may be a pale cool grey, as in classic cel shading.
7. **Clean edges:** no halo after cutout, checked on cream, ink and gochujang.
8. **Tilt is baked by the pipeline**, never applied in the browser. Each kit ships one ready-to-place image, trimmed so its bottom edge is the resting line.

### Plating: composed, not chopped

The bowl is plated, not filled. The eater mixes the bowl, so it does not need to arrive chopped and mixed. Each ingredient appears as **one whole or neatly cut portion placed with intent**, the way the toppings of a bowl of ramen sit in their own spots on the noodles.

- **One deep bowl**, everywhere a bowl appears, seen from slightly above with its inside back wall, outside wall and foot visible. The empty state is the same bowl. It sits on a flat table shadow, on the plain page. The camera is fixed: no spin, no tilt, no 3D.
- **The base is the food surface**, a shallow mound inside the rim, a little below the lip so some inner wall shows. Two bases split it left and right (first pick on the left) with a soft seam.
- **Each topping has its own spot** on a tilted ring, clockwise from the back, proteins first and veggies after, in pick order. The layout is symmetrical, an odd count has one portion front and center, and a single topping sits in the middle.
- **Portions stand upright.** They do not turn to follow the rim. A seeded jitter adds a small tilt and size change.
- **In the rice, not on it.** Each portion rests on a contact shadow, and a thin strip of the base lies in front of its foot. Portions draw back to front.
- **The lip is in front of the food** and hides none of a portion.
- **Nothing is buried.** Fewer toppings get larger portions. Every portion stays readable at every count and at Extra. The visibility limits, ring radii and sizes are in the [design](../superpowers/specs/2026-12-22-drawn-look-deep-bowl-design.md#spots).
- **The "Your bowl" label** beside the bowl wraps instead of truncating.
- **Never** food that looks like a sticker: no contact shadow, no rice in front of it, or floating above the surface.
- **Never** chopped bits scattered across the bowl, wedge-shaped piles, toppings hidden under each other, or a garnish that is not one of the picked items.

#### Saucing the bowl

The owner approved the three levels and the five looks. The pours are built and await the owner's review. Sauce looks fluid, has substance and looks rich to eat, drawn in the same style as the food: a dark rim, flat fills, one hard shade and small sharp white lights. Its color is mixed live from its components, and it draws over the toppings.

Sauces differ by **viscosity**: how well they hold their shape. The level is the weighted average of the components; how the sauce is served picks the look.

| Level | Look | Drawn as | Poured |
|---|---|---|---|
| Thick | Squeezed (ketchup, mayo) | a zigzag strand that stands up and stacks | squeezed along its line, then it sinks into itself |
| Thick | Spooned (yogurt, sour cream) | a mound in three layers with a peak | spoonful by spoonful, each pressing the last |
| Medium | Blanket (tahini) | a coat over the top of the topping with fat drips | spreads, then drips with weight, then pools |
| Medium | Glaze (honey) | the same coat, clearer and shinier | the same |
| Thin | Wet (soy) | a see-through film, long thin runs, a wide pool and a stain in the rice | runs fast, then the pool spreads |

- **A sauce lies on a topping** and moves with it, never over an empty spot: a topping that is still in the air gets its sauce, moved or poured, only once it is down. A pool shows only where there is room beside the topping. With no topping, the sauce is a puddle on the base.
- **A pour is one body of sauce.** The falling stream is a drawn, uneven strand that narrows as it falls, joins the sauce with no line across, and thins to a thread and drops. Thick is the heaviest, wet a thread.
- **Nothing shows before the sauce that feeds it:** the coat before its drips, the drip before its pool, the lights after the sauce has spread that far.
- **Never** a curtain wipe, a part that pops in, a bottle, or a sauce poured again because a topping moved.
- The motion is in the table in section 6. It is smooth, not in held drawings: liquid has no poses.

**Never name a studio, film, director or artist** in a prompt, in kit sidecars or in public copy. The repo is public, and the goal is our own style described by its traits, not a lookalike of someone else's. The style block below describes the look in plain visual terms.

### Calibrated against reference stills

The style block was tuned by direct comparison with official promotional stills of food scenes from hand-drawn Japanese animated features. The stills are viewed for comparison only: they are not in the repo, not shared and never given to the generator. The traits to hold are a fine warm-brown outline around every piece, flat cel fills with one hard-edged shadow shape, a few small sharp white shine marks, simple countable shapes, rich natural food color with a visible seared side, and no faces on food. Re-run the comparison whenever the model, quantization or style block changes.

### Generator setup

- **Model:** FLUX.1-schnell (Apache-2.0, commercial use of output allowed), run locally on the owner's M1 Pro 16 GB (owner decision 2026-12-07, replacing Workers AI). Runner: mflux 0.24 with the 4-bit community weights `mflux-community/flux-1-schnell-mflux-q4` (9.6 GB; peak MLX memory 16.8 GB, so close other heavy apps).
- **Speed:** about 145 to 220 s per image, model load included (measured 2026-12-22). One image at a time, one process per image.
- **Settings:** 4 steps, guidance 0 (schnell is distilled and ignores CFG and negative prompts), sizes in multiples of 16.
- **Exclusions are written as positive statements** ("alone on a plain flat background") because negative prompts do nothing on schnell.
- **Seeds:** fixed per asset and recorded. Generate 3 seeds per prompt, pick one, record all three.
- **Prompt length:** keep each full prompt to about 150 words. T5 reads 256 tokens on schnell (about 1.3 to 1.5 tokens a word, so 200 words would truncate), and CLIP reads only the first 77 tokens. Count every prompt with the T5 tokenizer and record the count.

### Prompt template

Every prompt is `FRAMING` (with the subject filled in) followed by the fixed `STYLE` block. The subject goes first so CLIP's 77 tokens see the food; STYLE (about 70 words) fits inside T5's 256. Only FRAMING changes per asset.

```text
STYLE = "Three-quarter view from slightly above, camera tilted down about 35
degrees. Classic hand-drawn anime food illustration from a 1990s Japanese animated
film. Fine thin warm-brown line art, cel shading in two tones with a clearly darker
warm shadow on the lower right, rounded solid volume with real depth, rich warm
natural food colors, small crisp white shine marks. Flat painted look, no realism,
no faces, no text."
```

| Asset | FRAMING | Size |
|---|---|---|
| **Portion** (one per topping: the bowl spot and the card hero) | "{arranged portion}, centered, alone on a plain flat light grey background." | 768 x 768 |
| **Base** (one per base; the pipeline keeps only the food surface) | "One deep round ceramic bowl with a warm off-white glaze and a thin soy-brown rim line, filled to just below the rim with {base}, centered, alone on a plain flat light grey background." | 768 x 768 |
| **Bowl** | "One empty deep round ceramic ramen bowl with a warm off-white glaze, a thin soy-brown rim line and a small round foot at the bottom, smooth bare inside, the whole curved outside wall and the foot visible, centered, alone on a plain flat light grey background." | 1024 x 1024 |
| **Empty ramekin** (the shell for every chip; painted full, and each chip's own surface covers what is in it) | "One small round ceramic dipping sauce cup with straight sides, a warm off-white glaze and a thin soy-brown rim line, the whole outside wall and base visible, filled with smooth creamy white sauce, centered, alone on a plain flat light grey background." | 768 x 768 |
| **Sauce cup** (station) | "One empty round clear glass mixing cup, centered, alone on a plain flat light grey background." | 768 x 768 |
| **Sauce ramekin** (one per component, the station chip) | "One small round ceramic dipping sauce cup with straight sides, a warm off-white glaze and a thin soy-brown rim line, the whole outside wall and base visible, filled with {sauce component}, centered, alone on a plain flat light grey background." | 768 x 768 |
| **Squeeze bottle** | "One empty clear plastic squeeze bottle with a pointed red cap lying flat, centered, alone on a plain flat light grey background." | 768 x 768 |

This is the wording the drawn look's originals (2026-12-22) were painted with, and a test holds `scripts/art/prompts.json` to it. Four of them (the bowl, cucumber, ground beef and kimchi) come from a first run whose STYLE also said "like an item in a cozy video game" after the camera angle, and that bowl was painted full of rice and emptied by the pipeline. The kits kept from before the drawn look were painted with older words, from straight above. Each kit's `generation.prompt` is the exact text used.

Heroes are not generated, and their ground is transparent: the card supplies the background. A topping's hero is its portion. A base's hero is a small deep bowl filled with that base, composited by the pipeline from the bowl asset. A sauce chip is the sauce surface cropped from its ramekin, squashed and set into the new empty ramekin; a chip that fails review gets its own repaint.

`{arranged portion}` is written per item from the catalog's art brief (the spec's "Art brief" column) as **one whole or neatly cut serving, arranged the way a careful cook would place it**: name the count, the cut and the arrangement, then the prep that makes it appetizing. "One seared chicken thigh, sliced across into six neat strips laid in a slightly fanned overlapping row, deep golden-brown caramelized edges"; "Seven thin slices of ripe avocado fanned out in a neat overlapping arc like a hand of cards". Never "pieces", "chunks", "scattered" or a loose "heap of" (a "neat" or "rounded heap" is fine): those produce the chopped look the Plating rules forbid. The forms still matter for motion: chunk items are sliced or cut whole pieces stacked in a small mound, slice items a standing row or fan, shred items a tall nest, round items a neat heap, florets a small bunch. A portion that reads as laid flat fails.

The prompt asks for a light grey ground, but in this style the model paints a near-white cream ground regardless. That is fine: cutout does not rely on the ground color. It flood-fills from the image border through ground-colored pixels and painted cast shadows (the ground color scaled down evenly), and stops at the fine brown outline that closes every piece, so white rice, pale tofu tops and the bowl glaze stay solid. ML segmentation (rembg, isnet-general-use) was tried first and left pale food half-transparent, so it is not used. The pipeline (`scripts/art/pipeline/cutout.mjs`) holds the current version of it.

Two things the fill cannot decide are looked up by eye and recorded in the kit. `drop` lists shadow colors that are not an even darkening of the ground. `open` lists a point in each patch of ground or shadow that the food closes in (between broccoli stems, inside a shrimp's curl): no rule can tell those from a shine mark or pale flesh of the same color, so the fill starts from the recorded point, and a point that lands on food stops the build. A portion's rim is then repainted from the color just inside it, so no pale line is left where paint blended into paper.

### Run plan

Keep, repaint or reuse is decided per item in the [design](../superpowers/specs/2026-12-22-drawn-look-deep-bowl-design.md#art). Generate 3 seeds for each new subject, pick one by the pass list, and keep rejected seeds outside the repo. `npm run art:pipeline` does the cutout, normalize, tilt, trim, hero and chip compositing, WebP at 2x and 1x, and the manifest. No atlas: there are no pieces.

### Lessons from the runs

Add these to the pass list for any reroll or new item.

- **Multi-piece portions keep every piece.** Four eggs, a row of shrimp and a fan of tuna are several separate shapes. The cutout keeps every shape at least 15% the size of the largest and drops only crumbs (`scripts/art/pipeline/cutout.mjs`, `mainParts`). Check the count on the sheet: a portion that lost a piece fails.
- **No paper, plate or board under a portion.** Shredded and leafy items (red cabbage, carrot, romaine) sometimes come back on a white paper disc. The outline closes around it, so the cutout keeps it, and it shows as a white halo in the bowl. The same goes for gaps between pieces. Check every portion on ink and on a saturated red as well as on cream, where white hides, and record each closed-in gap in `open`.
- **No lettering on ramekins.** Spice ramekins can bake in a label ("CUMIN"). Reroll any image with letters, even faint ones.
- **The rim stays clean.** A splatter over a ramekin rim fails; it reads as a mess, not as sauce.

### Pass list

An asset ships when all of these are true:

- It reads as the same artist's work as its neighbors, on cream, with the reference-stills traits (outline, two-tone cel fill, small shine marks).
- It is one whole, intentionally arranged serving, not chopped bits, and good enough to want.
- It matches the bowl's camera, and light comes from the upper left.
- No text, hands, utensils or stray props survive the cutout, and the edges are clean on cream, ink and gochujang.
- The resting edge is clean, with no painted cast shadow.
- It reads at 72 px.
- It sits convincingly beside its neighbors in a six-topping bowl.
- Every prompt's T5 token count is under 256.

### Example art

`examples/index.html` (section "Example art") shows every picture the mockups and demos use: copies of finished kits, with the seed, size, date and framing half of the prompt on each card, and two whole bowls as the site draws them. `examples/art/credits.json` holds the full record: model, quantization, steps, size, seed, date and the whole prompt.

To refresh it after a kit, the bowl or the sauce changes: `npm run build` (writes the whole bowls to `dist/bowls`), then `python3 -I docs/brand/tools/process_examples.py`. Nothing is painted there. To try the prompt template on its own, `tools/generate_examples.py` paints the subjects in `tools/examples-art.json` into a folder outside the repo; the page does not use them.

### Art catalog

`examples/index.html` (section "Art catalog") shows every kit the site ships, grouped as the builder groups them: bases (food surface and card hero), proteins and veggies (portion and card hero), sauce components (ramekin chip) and the shared bowl. Each card shows the item id, seed, size, date and the framing half of its prompt. Images load from `src/art/kits/` and are never copied, so the catalog always matches the site. An item still on a placeholder says so.

Rebuild it after any kit lands or changes: `node docs/brand/tools/catalog.mjs`. It reads the catalog order from `src/data` and each `kit.json`.

## 8. Iconography

- **One set, drawn:** every icon (back, share, undo, sound, close, header icons, allergen and diet icons, spoons) is drawn with a slightly uneven 2 px ink stroke, round caps and joins, on a 24 px grid, and stays recognizable at 16 px.
- **Allergen and diet icons stay vector**, ink on a neutral pill, the allergen color as a left border or a dot. No painted icons, no filled color icons.
- Steam is vector. Sauce is colored live from its components; its look follows its thickness (Saucing the bowl).

## 9. Share card, OG and video end card

One layout family, built by the existing export render. Content follows the spec (Sharing, Image cards): bowl, name, ingredients, kcal / P / C / F, allergen tags with the legend strip, and the site URL printed on the image.

- **Ground:** plain cream surface. The same deep bowl as the site, on its flat table shadow. The video end card stays on ink.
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
- Plate the bowl: each topping one whole or neatly cut portion in its own spot, standing in the rice, seen from slightly above.
- Draw every component: wobbled ink outline, flat fill, one hard-edged shade.
- Pick a sauce's look by its thickness, and pour it that way.
- Use the wedge mark as the only decorative device.
- Keep allergen icons vector, on neutral pills.
- Build every prompt from the style block and record the seed.
- Honor reduced motion everywhere.

**Don't**

- Any text on yolk or scallion, white text on cream, gochujang text on ink.
- Stock photos or a second illustration style next to the paint.
- Studio, film or artist names in prompts, sidecars or copy.
- Food-filled letters, outlined wordmarks, UI textures of any kind (linen, paper, grain), scenery, backdrops or props.
- Recolored, rotated or reordered wedges in the mark.
- Chopped bits scattered across the bowl, or toppings clipped into wedge-shaped piles.
- Wobbly or distorted text, jagged outlines, or a live distortion filter on any component.
- Two cameras on one screen: every bowl and every food image uses the same view.
- Food shaming, exclamation pile-ups, emoji.
- A second typeface, or faked italics.

## 13. Hand-offs

The [drawn look design](../superpowers/specs/2026-12-22-drawn-look-deep-bowl-design.md) is built by tasks T61 to T72 in the [implementation plan](../superpowers/plans/2026-12-02-slop-bowl-club-implementation.md), on the `drawn-look` branch. Nothing merges to `main` before the owner approves the sauce look and the preview.
