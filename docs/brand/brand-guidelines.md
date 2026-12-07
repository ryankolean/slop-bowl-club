# Slop Bowl Club: brand guidelines

**Version:** 1.0, 2026-12-07. Owner intake answers from 2026-12-07; values measured or computed as stated. Companion files in this folder: `examples/index.html` (live include and leave-out mockups, and every creative element animated with its timing; open it in a browser), `site/brand.json` (tokens), `brand-hub.json` (logos, voice, imagery, rules), `brand-hub/index.html` (the built, interactive hub: open it in a browser), `assets/logos/*.svg`, `tools/logos.mjs` (rebuilds the logos).

This guide drives two later tasks: restyling the site (tokens, font, logo, share cards) and generating every ingredient image in two overnight local runs. It changes no code itself.

## Principle

**A quiet kitchen around loud food.** The food is the spectacle: every ingredient is hand-painted in one style, Japanese animated-film food, rich and glossy and a little better than real. Everything around it is calm: rice-paper cream, soy-brown ink, one terracotta accent, one rounded typeface, a mark taken from the product's own mechanic.

Three anchors carry the brand:

| Anchor | What | Source |
|---|---|---|
| **The painted bowl** | One generated art style for all food, the bowl, the table and the sauce gear | Owner, intake Q1 |
| **The wedge mark** | The bowl seen from above: six poke-style wedges around a base mound | The builder's own layout (spec, Bowl composition) |
| **Cozy deadpan** | Short, warm, dry copy that never judges food | Owner, intake Q2; repo rule "never shames anyone's food choices" |

Intake answers (owner, 2026-12-07): art style hand-painted Japanese anime food; voice cozy deadpan; type M PLUS Rounded 1c only; color keep warm cream and terracotta; logo top-down wedge bowl.

## Examples

`examples/index.html` is the visual half of this guide. Open it in a browser (it uses the logo files next to it).

- **Part one, include and leave out:** six pairs, each a mockup of what ships next to a mistake that is easy to make, with the reasons: landing hero, selected ingredient card, allergen tags, copy in the moment, story share card, decoration.
- **Part two, creative elements and how they move:** a live demo for every moving element, each with its trigger, motion, timing, easing and reduced-motion behavior: loading mark, press and select, step change, idle steam, picks by ingredient form (grain, chunk, slice, shred, round, floret), portion, sauce drizzle and dollop, protein meter pop, "Named it" stamp, Reveal, limit wobble and toast, share card.
- **Show reduced motion** switches every demo to what reduced-motion users get.
- **Element inventory:** what each element is made from (painted, vector, tokens) and whether it moves.

Food in the examples is vector stand-ins: flat shapes with one white highlight. They show placement and motion only. The painted art replaces them after the style test.

## 1. Color

### Tokens, mapped onto contract C8

C8 token names are frozen. **No values change**: the existing palette already fits the brand and passes contrast, so the restyle is a font, logo and art change, not a color change. The brand hub uses Summit role names; this table is the bridge.

| C8 token | Value | brand.json role | Name | Role |
|---|---|---|---|---|
| `--c-surface` | `#f6f1e7` | `bg` | Rice paper | Page, the table under the bowl |
| `--c-card` | `#fffdf8` | `card` | Steamed rice | Cards, sheets, popovers, recipe card, inside of the mark |
| `--c-ink` | `#2a2118` | `fg` | Soy | All text, bowl names, logo, icon strokes |
| `--c-ink-2` | `#5f5346` | `muted` | Weak soy | Macros, grams, captions |
| `--c-accent` | `#b8401a` | `primary` | Gochujang | The one action color: primary button, active step, selected ring, links |
| `--c-accent-ink` | `#ffffff` | `onPrimary` | | Text and icons on gochujang |
| `--c-focus` | `#1d5fd1` | `focus` | | Focus rings only; blue so it never reads as food |
| `--c-danger` | `#b3261e` | `danger` | | Errors, the dashed filtered-out wedge outline |
| `--c-allergen-*`, `--c-diet-*` | unchanged | | | Allergen and diet tags, per the spec's tag-contrast rule |
| (art only, no token) | `#e8a33d` | `accent` | Yolk | Mark wedges, illustration, meter tick highlight |
| (art only, no token) | `#4f7d3a` | `leaf` | Scallion | Mark wedges, illustration |

Yolk and scallion have no C8 token on purpose: they are never UI colors. They live in the logo SVGs and the art. If the meter tick needs yolk, it is drawn in the meter's SVG, not added as a token.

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
| ink | yolk `#e8a33d` | 7.33 | pass (art labels only) |

### Forbidden pairs

| Foreground | Background | Ratio | Rule |
|---|---|---|---|
| yolk | surface | 1.92 | Never as text or a thin line |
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

**Self-host** (the CSP blocks font CDNs, open decision D9). The full family is about 3.5 MB per weight because of the Japanese glyphs: ship **Latin subsets only** as WOFF2 (Basic Latin, Latin-1, punctuation, the degree and multiplication signs), about 20 to 30 KB per weight, and load 400, 700 and 900 up front; 500 and 800 load on use. `font-display: swap`, with the fallbacks below so layout does not jump.

```css
--f-display: "M PLUS Rounded 1c", ui-rounded, "SF Pro Rounded", system-ui, sans-serif;
--f-body:    "M PLUS Rounded 1c", ui-rounded, system-ui, -apple-system, "Segoe UI", Roboto, sans-serif;
--f-mono:    ui-monospace, "SF Mono", Menlo, Consolas, monospace; /* unchanged: share codes only */
```

### Scale (C8 `--t-*`, values unchanged)

| Token | Size | Use | Weight | Line height |
|---|---|---|---|---|
| `--t-6` | 32 | Reveal bowl name, landing headline (scale to 48 at 1024 and up in the component) | 900 | 1.05, tracking -0.01em |
| `--t-5` | 22 | Step titles, sheet titles | 800 | 1.15 |
| `--t-4` | 15 | Body, buttons, card names | 400 / 700 | 1.4 |
| `--t-3` | 13 | Macros, grams, helper | 400 | 1.35 |
| `--t-2` | 12 | Tags, captions | 700 | 1.2 |
| `--t-1` | 11 | Legal, credits | 400 | 1.3 |

Numbers in the meter and macros use `font-variant-numeric: tabular-nums` so count-up tweens do not wobble.

### Rules

- Solid ink type, always. No outlines, gradients, food-filled letters or shadows on type.
- Sentence case everywhere, including buttons. No all-caps labels.
- No second typeface, no italics (the family has none; never fake them).

## 3. Space, shape and surface

- Space, zones, targets: C8 values unchanged (4 px base, 44 px tap minimum).
- Corners: `--r-card` 12 px for cards and sheets, `--r-pill` for buttons, tags and the step row. The rounded type and rounded corners are the same idea; keep everything soft-cornered.
- Shadow: one, `--shadow-table`, light from the upper left. Every painted asset is generated with the same light, so the app's single shadow and the art agree.
- Surface: flat cream in the UI. The painted linen tile appears only under the bowl, never behind text or across the page.

## 4. The motif: the wedge bowl

The mark is the bowl the builder makes, seen from above: a soy rim, six wedges with constant-width gaps, the base mound as negative space in the middle. Wedges run clockwise from the top in the builder's own order: two protein wedges in gochujang, then four veg wedges alternating scallion and yolk.

It is the only decorative device:

- Favicon and app icon (the color mark).
- Section heads on the about page and archetype pages: the one-color mark at 20 px, left of the title.
- Loading: the one-color mark with the wedges filling clockwise, one per 120 ms (reduced motion: static mark with "Loading").
- The share card corner and the video end card.

Never add other motifs, patterns or textures to the UI.

## 5. Components (restyle direction)

- **Primary button:** gochujang fill, white 700 label, pill. Press: scale 0.96, 80 ms (C8 motion). One per screen.
- **Secondary button:** card fill, ink 700 label, 1.5 px ink-2 border at 30% opacity, pill.
- **Ingredient card:** card fill, 12 px radius, the painted hero filling the top square edge to edge, name in 800, macros in 400 ink-2. Selected: 2 px gochujang ring plus a small check in a gochujang circle in the corner. Never a gochujang fill on a card.
- **Step tabs:** ink-2 labels, the active one ink with a gochujang underline bar.
- **Protein meter:** track in ink at 10%, fill in gochujang, ticks at 20 / 30 / 40 g in ink-2; the tick a user crosses flashes yolk for the pop beat.
- **Tags:** neutral card pill, ink 700 label, the allergen color as a border or dot only (spec, Allergen tag contrast).
- **Toast:** ink fill, cream text, pill, bottom center.
- **Focus:** 2 px `--c-focus` ring, 2 px offset, on every interactive element.

## 6. Motion character

Cozy and weighty: things **drop, squash and settle**, like food landing in a real bowl, then rest. Nothing bounces forever, spins or flashes. The idle steam wisp is the only loop.

- The spec's Motion vocabulary and Animation choreography are the source of truth; this section adds character, not new timings.
- Easing: entrances `power2.out` into a short settle (`back.out(1.4)` only on the floret pop and the name slam). Exits are entrances reversed at 1.5x.
- Signature beats (meter pop, "Named it" stamp, Reveal name slam) stay under 600 ms and are the only moments allowed overshoot.
- Steam: two or three soft vector wisps in cream, peaking at 75% opacity, rising 16 px and fading over about 3 s.
- Reduced motion: every entrance is a 150 ms fade, no steam, no wobble, the hero shows the finished bowl, the loading mark is static. This is a requirement, not a preference.
- Transform and opacity only (plus DrawSVG for sauce), per the repo's motion rules.

## 7. Imagery and art direction

### The style

**Hand-painted Japanese animated-film food.** Think of the food scenes in a cozy animated feature: painted, not photographed; rich, warm, saturated color; soft painted cel shading in two or three tones; crisp white glossy highlights on anything wet or oily; visible steam where food is hot; clean painted edges; portions that look generous and fresh. Appetizing first, cute second.

Fixed visual rules for every asset:

1. **Straight top-down** (90 degrees), so pieces, piles and the bowl line up. No 3/4 views.
2. **Light from the upper left**, soft daylight, highlights on the upper-left of every form, shade to the lower right.
3. **No cast shadows** in the art. The app draws `--shadow-table`.
4. **Only the ingredient.** No hands, utensils, packaging, text, logos, plates (except the bowl asset) or garnish that is not the item.
5. **Isolated on a flat plain background** for anything that gets cut out (piles, pieces, sauce gear), so background removal is clean.
6. **Same palette temperature:** warm, slightly golden whites; never cold blue-grey food.
7. **Clean edges:** no halo after cutout, checked on cream, ink and gochujang.

**Never name a studio, film, director or artist** in a prompt, in kit sidecars or in public copy. The repo is public, and the goal is our own style described by its traits, not a lookalike of someone else's. The style block below describes the look in plain visual terms.

### Departures from the spec's Ingredient art section

The spec (2026-12-01 revision) calls for photographic art, stock first. This guide replaces that with one generated style. The art task must amend the spec's Ingredient art section in the same PR that lands the first kit.

| Spec says | This guide says | Why |
|---|---|---|
| Photographs of real food, cut out | Hand-painted anime-style food, generated, cut out | Owner wants one generated style that themes the whole site |
| Free stock photos first, generated only where stock fails | Generated only. No stock, no mixing | Stock and paint side by side breaks the style |
| True color, color normalized across photographers | Painted color, warm and saturated, consistent by prompt; normalization pass still runs | One generator and one style block replace cross-shoot normalization |
| At least 1,500 px across the subject | Generated at 1024 px (pieces sheet 1024, hero 768 to 1024); final sizes are 320 to 360 px at 2x, so 1024 is ample | FLUX.1-schnell's native range on 16 GB |
| Bowl: photographed ceramic bowl. Surface: softly textured linen | Painted ceramic bowl and painted linen, same style | One style everywhere |
| Sauce liquid, steam and allergen icons stay vector | Unchanged. Sauce strokes add the painted look: one darker edge stroke, one flat-white highlight stroke (cel highlight, not a soft gradient) | Vector stays live-colored; the flat highlight matches the paint |
| Per-asset kit sidecar with source, author, license or generator and prompt | Unchanged, and must include model, quantization, steps, size, seed and the full prompt | Reproducible reruns |

Everything else in that section stands: top-down, upper-left light, no hands or utensils, the asset kit shape, the pipeline, placement, determinism and size budgets.

### Generator setup

- **Model:** FLUX.1-schnell (Apache-2.0, commercial use of output allowed), run locally on the owner's M1 Pro 16 GB (owner decision 2026-12-07, replacing Workers AI). An MLX runner with 4-bit or 8-bit quantization fits 16 GB; the style test decides which.
- **Settings:** 4 steps, guidance 0 (schnell is distilled and ignores CFG and negative prompts), sizes in multiples of 16.
- **Exclusions are written as positive statements** ("alone on a plain flat background") because negative prompts do nothing on schnell.
- **Seeds:** fixed per asset and recorded. Generate 3 seeds per prompt, pick one, record all three.
- **Prompt length:** keep each full prompt under about 200 words (schnell's text encoder takes 256 tokens).

### Prompt template

Every prompt is `SUBJECT` + `FRAMING` + the fixed `STYLE` block, in that order. Only `SUBJECT` and `FRAMING` change per asset.

```text
STYLE = "Hand-painted Japanese anime food illustration, like a still from a cozy
animated film. Rich warm saturated colors, soft painted cel shading in two or three
tones, crisp bright white glossy highlights on wet and oily surfaces, clean painted
edges, fresh, generous and appetizing. Soft daylight from the upper left. Seen from
directly above, flat top-down view. No cast shadow."
```

| Asset | FRAMING | Size |
|---|---|---|
| **Hero** (card photo) | "A close top-down crop of a full serving of {food}, filling the whole square frame edge to edge." | 1024 x 1024 |
| **Pile** (wedge or floor fill) | "One loose mounded serving of {food}, centered, alone on a plain flat light grey background with empty space around it." | 1024 x 1024 |
| **Pieces** (drop animation) | "Six separate single pieces of {piece}, spaced apart in a loose two-by-three grid, none touching, each slightly different, alone on a plain flat light grey background." | 1024 x 1024, cut into 4 to 6 cutouts |
| **Bowl** | "One empty round ceramic bowl with a warm off-white glaze and a thin soy-brown rim line, centered, alone on a plain flat light grey background." | 1024 x 1024 |
| **Linen surface** | "A flat even piece of warm cream linen cloth filling the whole frame, very subtle weave, no folds, no objects, evenly lit." | 1024 x 1024, made seamless in post |
| **Sauce cup** (station) | "One empty round clear glass mixing cup, seen from directly above, centered, alone on a plain flat light grey background." | 768 x 768 |
| **Sauce ramekin** (one per component) | "One small round ceramic ramekin filled with {sauce component}, centered, alone on a plain flat light grey background." | 768 x 768 |
| **Squeeze bottle** | "One empty clear plastic squeeze bottle with a pointed red cap lying flat, centered, alone on a plain flat light grey background." | 768 x 768 |

`{food}` is specific and appetizing: cooking state, cut and a fresh cue ("crispy golden roasted potato cubes with browned edges", "thin-sliced seared steak, pink in the middle, glossy"). The catalog's `form` decides the piece wording: grain = "small clusters of {grain}", chunk = "bite-size cubes", slice = "slices", shred = "small tangles of shredded {veg}", round = "single {bean or tomato}", floret = "single florets".

Light grey (about `#cfcfcf`, the model's flat studio grey) is the cutout ground because it is far from every catalog color except white rice, which cuts cleanly on it anyway; check rice and tofu first in the style test.

### Run plan

The 78 catalog entries in `tests/contract/registry.lock.json` are 39 ingredients and 39 sauce components. Each ingredient needs a hero, a pile and a pieces sheet (117 prompts); each sauce component needs one ramekin hero (39); shared assets are the bowl, linen, sauce cup and squeeze bottle (4). That is 160 prompts, times 3 seeds: 480 generations over two nights. Measure seconds per image in the style test; if two nights cannot hold three seeds, drop to two.

1. **Style test** (before anything else): the 10 prompts below, 3 seeds each. The owner approves one sheet. Lock quantization, the style block and the grey value.
2. **Night 1:** bowl, linen, sauce gear, all 39 ingredient heroes and piles, all 39 sauce ramekins.
3. **Review and cull:** pick seeds, flag rerolls.
4. **Night 2:** all 39 pieces sheets, then rerolls.
5. **Pipeline** (`scripts/art/`, per spec): cutout, normalize, trim, WebP 2x and 1x, atlas, manifest.

### Style-test prompts

Run each as `SUBJECT/FRAMING` + `STYLE`. Together they cover every form, the hardest cutouts and the shared assets.

1. Pile: "One loose mounded serving of fluffy steamed white jasmine rice, glossy grains, a little steam rising" (white on grey cutout, grain form).
2. Hero: "A full serving of glazed chicken thigh chunks with charred edges and a sticky soy glaze" (gloss and char).
3. Pieces: "Six separate single slices of seared salmon with pink flesh and crisp golden skin" (slice form).
4. Pieces: "Six separate single bright green broccoli florets, lightly roasted" (floret form).
5. Pile: "One loose mounded serving of fanned ripe avocado slices, bright green with a glossy surface" (color fidelity).
6. Pieces: "Six separate single small tangles of shredded purple red cabbage" (shred form, thin edges).
7. Pile: "One loose mounded serving of black beans, glossy" (dark on grey, round form).
8. Bowl (as in the table).
9. Linen surface (as in the table).
10. Ramekin: "One small round ceramic ramekin filled with glossy red gochujang paste".

**Pass when:** all ten read as one artist's work side by side on cream; food looks good enough to want; light comes from the upper left in all ten; no text, hands or utensils; cutouts on 1, 4, 6 and 7 have clean edges on cream, ink and gochujang.

## 8. Iconography

- **Allergen and diet icons stay vector** (spec), redrawn to match the type: 24 px grid, 2 px rounded strokes, round caps and joins, ink on a neutral pill, the allergen color as the pill border or a dot. No painted icons, no filled color icons.
- UI icons (back, share, undo, sound, close) use the same stroke style. One icon set, drawn or chosen once (an OFL or MIT rounded line set), never mixed.
- Sauce liquid and steam are vector and live-colored; sauce gets the darker edge stroke and the flat white highlight stroke described in Imagery.

## 9. Share card, OG and video end card

One layout family, built by the existing export render:

- **Ground:** cream surface. The painted bowl centered on a disc of the painted linen, with `--shadow-table`.
- **Name:** M PLUS Rounded 1c Black in ink, centered, up to two lines, about 7% of the card width.
- **Numbers:** kcal / P / C / F in 700 on one line, "approx." in 400 ink-2.
- **Allergen strip:** the vector tags in a row with their legend.
- **Footer:** horizontal lockup bottom-left, the site URL bottom-right in 700 ink-2.
- **Story 1080 x 1920:** bowl in the upper half, name and numbers below, footer at the bottom. **Square 1080 x 1080:** bowl left half, text right half. **OG 1200 x 630:** bowl left, name right, no allergen strip (link preview text carries it). **Video end card:** the story layout on ink with the reversed stacked lockup and cream text.
- Default home OG: the stacked lockup over a painted archetype bowl, tagline "Build your slop."

## 10. Logo

Files in `assets/logos/`, built by `tools/logos.mjs` (wordmark outlined from M PLUS Rounded 1c Black).

| File | Use |
|---|---|
| `logo-horizontal.svg` | Default lockup on cream or card |
| `logo-horizontal-reverse.svg` | On ink or gochujang |
| `logo-horizontal-mono.svg` | One ink |
| `logo-stacked.svg`, `logo-stacked-reverse.svg` | Square spaces, story and video end cards |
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
| Landing | Build your slop. | Welcome to the ultimate bowl-building experience! |
| Bad share link | This bowl fell on the floor. Start a fresh one? | Invalid share code. Please try again. |
| Preset match | Named it: Spicy mayo. | Congratulations! You've unlocked Spicy Mayo! |
| Empty My bowls | No bowls saved yet. They'll wait here. | You haven't created any bowls. Get started now! |
| Big bowl | About 980 kcal. A big bowl. | Whoa, that's way too many calories. |
| Share text | The Gochujang Goblin. 46 g protein. Rebuild it here: [link] | Check out my AMAZING healthy bowl!! #slop |

## 12. Do and don't

**Do**

- One gochujang primary action per screen.
- Bowl names and headlines in Rounded Black, solid ink.
- Let the painted food be the only big color on screen.
- Use the wedge mark as the only decorative device.
- Keep allergen icons vector, on neutral pills.
- Build every prompt from the style block and record the seed.
- Honor reduced motion everywhere.

**Don't**

- Text on yolk or scallion, white text on cream, gochujang text on ink.
- Stock photos or a second illustration style next to the paint.
- Studio, film or artist names in prompts, sidecars or copy.
- Food-filled letters, UI textures (paper, linen behind text, grain overlays), outlined wordmarks.
- Recolored, rotated or reordered wedges.
- Food shaming, exclamation pile-ups, emoji.
- A second typeface, or faked italics.

## 13. Hand-offs

Nothing in this guide is pending. These are the tasks it feeds, in order:

1. **Style test** (Imagery, Style-test prompts): owner approves one sheet before the overnight runs.
2. **Site restyle:** self-host the Latin subsets and set `--f-display` and `--f-body` (closes D9), swap in `favicon.svg` and the lockup, restyle components per section 5, the share card per section 9. Token values stay. Visual baselines will change; the PR explains each one.
3. **Art runs** (SUMMIT-468, 483 to 486): amend the spec's Ingredient art section per the departures table, run nights 1 and 2, then the pipeline.
4. **Open decisions:** D10 (brand direction) is answered by this guide; D-ImageGen becomes "FLUX.1-schnell, local, owner's Mac" per the 2026-12-07 decision. Update `docs/factory/open-decisions.md` in the restyle task.
