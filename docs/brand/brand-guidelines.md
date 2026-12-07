# Slop Bowl Club: brand guidelines

**Version:** 1.2, 2026-12-07 (review round 3 of 5). Owner intake answers from 2026-12-07; values measured or computed as stated. Companion files in this folder: `examples/index.html` (live include and leave-out mockups, and every creative element animated with its timing; open it in a browser), `site/brand.json` (tokens), `brand-hub.json` (logos, voice, imagery, rules), `brand-hub/index.html` (the built, interactive hub: open it in a browser), `assets/logos/*.svg`, `tools/logos.mjs` (rebuilds the logos).

This guide drives two later tasks: restyling the site (font tokens, logo, components, share cards) and generating every ingredient image in two overnight local runs. It changes no code itself. Where it sets something the spec left to the builder (palette, type, easing and durations: spec, Left to the builder) it says so; where it changes something the spec decided, it is listed under Departures.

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

- **Part one, include and leave out:** eight pairs, each a mockup of what ships next to a mistake that is easy to make, with the reasons: landing hero, selected ingredient card, allergen tags, copy in the moment, story share card, decoration, Reveal screen, feed card.
- **Part two, creative elements and how they move:** a live demo for every moving element, each with its trigger, motion, timing, easing and reduced-motion behavior: loading mark, press and select, step change, idle steam, picks by ingredient form (grain, chunk, slice, shred, round, floret), portion, sauce drizzle and dollop, protein meter pop, "Named it" stamp, Reveal, limit wobble and toast, share card.
- **Show reduced motion** switches every demo to what reduced-motion users get.
- **Element inventory:** what each element is made from (painted, vector, tokens) and whether it moves.

Food in the examples is vector stand-ins: flat shapes with one white highlight. They show placement and motion only. The painted art replaces them after the style test.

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
| `--c-danger` | `#b3261e` | `danger` | | Errors, the dashed filtered-out wedge outline |
| `--c-allergen-*`, `--c-diet-*` | unchanged | | | Allergen and diet tags, per the spec's tag-contrast rule |
| (art only, no token) | `#e8a33d` | `yolk` | Yolk | Mark wedges, illustration |
| (art only, no token) | `#4f7d3a` | `leaf` | Scallion | Mark wedges, illustration |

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

The mark is the bowl the builder makes, seen from above: a soy rim, six wedges with constant-width gaps, the base mound as negative space in the middle. Wedges run clockwise from the top in the builder's own order: two protein wedges in gochujang, then four veg wedges alternating scallion and yolk.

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

Cozy and weighty: things **drop, squash and settle**, like food landing in a real bowl, then rest. No looping bounce, spin or strobe. The idle steam is the only loop. Single spins inside an entrance (a shred strand, a rolling bean) and the spec's one-off wedge flash on limit feedback are fine.

- The spec sets the vocabulary (press, swap, toast, error, signature beats, reduced motion) and leaves exact easing and durations to the builder (spec, Left to the builder). The table below sets them, and `examples/index.html` runs exactly these numbers.
- Easing: entrances `power2.out`; exits are the entrance reversed at 1.5x speed, ending in a fade (spec).
- **Overshoot is allowed only on:** the floret pop, the chunk landing bounce, the grain mound squash and settle, the card check pop, the meter tick pop, the "Named it" stamp and the Reveal name slam. Everything else settles without overshoot. The three signature beats (meter pop, stamp, name slam) stay under 600 ms (spec).
- Reduced motion: every entrance is a 150 ms fade, no steam, no wobble, no overshoot, the hero shows the finished bowl, the loading mark is static. This is a requirement, not a preference.
- Transform and opacity only (plus DrawSVG for sauce), per the repo's motion rules.

### Durations and easing

`S` = set by the spec. `G` = set by this guide where the spec leaves it open.

| Element | Motion | Duration and easing | Source |
|---|---|---|---|
| Press | scale 0.96 and back | 80 ms | S |
| Card check | pop 0 to 1.15, settle at 1 | 200 ms, power2.out | G |
| Step or filter change | out: fade; in: fade and rise 8 px, 30 ms stagger, max 8 staggered | out 100 ms (S); in 200 ms, power2.out (G) | S, G |
| Grain base | 5 clusters fall, 45 ms stagger; mound scale 0.6 to 1 via a 0.85 squash | clusters 320 ms ease-in; mound 450 ms | G |
| Chunk | 6 to 10 pieces drop with rotation, 5 px landing bounce, 40 ms stagger | 420 ms, power2.out | G |
| Slice | fan out from the wedge's inner edge, 55 ms stagger | 420 ms, power2.out | G |
| Shred | flutter down with side drift and a partial turn, 50 ms stagger | 650 ms, ease-out | G |
| Round | roll in from the rim with one turn, 35 ms stagger | 500 ms, power2.out | G |
| Floret | pop from scale 0, 45 ms stagger | 380 ms, back.out(1.4) | G |
| Pile under pieces | fade and scale 0.85 to 1 as pieces land | 300 ms, power2.out | G |
| Portion change | pile scale (Light 0.7, Regular 1, Extra 1.15) | about 250 ms (S), power2.out | S |
| Drizzle | bottle swoops along the path while the stroke draws | 700 ms, ease-in-out | G |
| Dollop | drop, squash to 0.8, spread | 450 ms, power2.out | G |
| Meter | count-up and fill | 400 ms, power2.out | G |
| Meter tick pop | scale 1.6 and back, tick turns card-white | 420 ms, back.out | G |
| "Named it" stamp | scale 1.6 to 1 at -6 degrees, 2 px shake, hold, fade | 220 ms in, back.out; 1.5 s hold | G |
| Reveal | bowl scale 1.08, turn 4 degrees; name types 35 ms per letter, then slams 1.25 to 1; recipe card rises 40 px | 400 ms; slam 300 ms back.out; card 350 ms | G |
| Limit wobble | rotate -4, 4, -2, 0 degrees; veg wedges flash once | 360 ms | G |
| Toast | slide up, hold, slide down | 200 ms; 2 s hold, 5 s with Undo | S |
| Loading mark | wedges fill clockwise, 120 ms apart | 200 ms each, power2.out | G |
| Steam | 3 wisps, cream, peak 75% opacity, rise 16 px, 1 s apart | 3 s loop | G |
| Share sheet card | rise 24 px and fade in | 250 ms, power2.out | G |
| Replay | whole build as one master timeline | 4 s cap (S) | S |
| Reduced motion | fade | 150 ms | S |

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

### Departures from the spec

The spec (2026-12-01 revision) calls for photographic art, stock first. This guide replaces that with one generated style. The first art PR amends every spec passage that assumes photographs, in the same PR that lands the first kit:

| Spec section | What it says now | Amend to |
|---|---|---|
| Intent, Goals 2 and 3 | "real-looking food", "food photo", "photographed food" | painted food, painted art |
| Constraints | "Ingredient art is photographic: free stock photos first" | one generated painted style, no stock |
| Approaches considered | photographic art as the chosen approach | painted generated art |
| Bowl composition | "a photographed ceramic bowl", "photo cutout" | painted bowl, painted cutouts |
| Animation choreography | pieces are "photo cutouts"; sauce drawn glossy "to sit next to photos" | painted cutouts; sauce sits next to paint (sauce styling itself unchanged) |
| Cards and portions | "hero photo, full bleed, on the same linen surface" | painted hero on painted linen (the rule stands, the medium changes) |
| Empty, loading and error states | "the empty bowl photo" | the empty painted bowl |
| Catalog: ingredient table | "Photo brief" column | "Art brief" (the briefs stand) |
| Catalog: sauce components | "a photo of each component (a small ramekin...)" | a painted ramekin per component |
| Sharing | previews are JPEG "because they are photographic" | JPEG because the art is painted and full color (format unchanged) |
| Ingredient art | photographs, stock first, true color, 1,500 px minimum, photographed bowl and linen | the rows below |

| Ingredient art says | This guide says | Why |
|---|---|---|
| Photographs of real food, cut out | Hand-painted anime-style food, generated, cut out | Owner wants one generated style that themes the whole site |
| Free stock photos first, generated only where stock fails | Generated only. No stock, no mixing | Stock and paint side by side breaks the style |
| True color, color normalized across photographers | Painted color, warm and saturated, consistent by prompt; normalization pass still runs | One generator and one style block replace cross-shoot normalization |
| At least 1,500 px across the subject | Generated at 1024 px (768 for sauce gear); final sizes are 320 to 360 px at 2x | FLUX.1-schnell's native range on 16 GB |
| Hero: a top-down close crop of a full serving | Hero is composited, not generated: the pile cutout scaled to fill the square on a crop of the painted linen | Keeps card and bowl on one table (spec, Cards) and saves 39 generations |
| Bowl: photographed ceramic bowl. Surface: softly textured linen | Painted ceramic bowl and painted linen, same style | One style everywhere |
| Kit sidecar with source, author, license or generator and prompt | Unchanged, and must include model, quantization, steps, size, seed and the full prompt | Reproducible reruns |

Unchanged from the spec: sauce liquid, steam and allergen icons stay vector; the sauce's glossy styling (dark edge stroke, live-color stroke, thin offset white highlight stroke at 40% opacity, radial highlight on a dollop, goo filter after the draw); top-down, upper-left light, no hands or utensils, the asset kit shape, the pipeline, placement, determinism and size budgets. Two copy strings also come straight from the spec: "This bowl hit the floor" with "Build your own", and "Nothing yet" with "Build your slop".

### Generator setup

- **Model:** FLUX.1-schnell (Apache-2.0, commercial use of output allowed), run locally on the owner's M1 Pro 16 GB (owner decision 2026-12-07, replacing Workers AI). An MLX runner with 4-bit or 8-bit quantization fits 16 GB; the style test decides which.
- **Settings:** 4 steps, guidance 0 (schnell is distilled and ignores CFG and negative prompts), sizes in multiples of 16.
- **Exclusions are written as positive statements** ("alone on a plain flat background") because negative prompts do nothing on schnell.
- **Seeds:** fixed per asset and recorded. Generate 3 seeds per prompt, pick one, record all three.
- **Prompt length:** keep each full prompt to about 150 words. T5 reads 256 tokens on schnell (about 1.3 to 1.5 tokens a word, so 200 words would truncate), and CLIP reads only the first 77 tokens. Count every style-test prompt with the T5 tokenizer and record the count.

### Prompt template

Every prompt is `FRAMING` (with the subject filled in) followed by the fixed `STYLE` block. The subject goes first so CLIP's 77 tokens see the food; STYLE (about 60 words) fits inside T5's 256. Only FRAMING changes per asset.

```text
STYLE = "Hand-painted Japanese anime food illustration, like a still from a cozy
animated film. Rich warm saturated colors, soft painted cel shading in two or three
tones, crisp bright white glossy highlights on wet and oily surfaces, clean painted
edges, fresh, generous and appetizing. Soft daylight from the upper left. Seen from
directly above, flat top-down view. No cast shadow."
```

| Asset | FRAMING | Size |
|---|---|---|
| **Pile** (wedge or floor fill, and the card hero) | "One loose mounded serving of {food}, centered, alone on a plain flat light grey background with empty space around it." | 1024 x 1024 |
| **Pieces** (drop animation) | "Six separate single {pieces}, spaced apart in a loose two-by-three grid, none touching, each slightly different, alone on a plain flat light grey background." | 1024 x 1024, cut into 4 to 6 cutouts |
| **Bowl** | "One empty round ceramic bowl with a warm off-white glaze and a thin soy-brown rim line, centered, alone on a plain flat light grey background." | 1024 x 1024 |
| **Linen surface** | "A flat even piece of warm cream linen cloth filling the whole frame, very subtle weave, no folds, no objects, evenly lit." | 1024 x 1024, made seamless in post |
| **Sauce cup** (station) | "One empty round clear glass mixing cup, centered, alone on a plain flat light grey background." | 768 x 768 |
| **Sauce ramekin** (one per component, the station chip) | "One small round ceramic ramekin filled with {sauce component}, centered, alone on a plain flat light grey background." | 768 x 768 |
| **Squeeze bottle** | "One empty clear plastic squeeze bottle with a pointed red cap lying flat, centered, alone on a plain flat light grey background." | 768 x 768 |

Heroes are not generated: the pipeline composites each pile cutout, scaled to fill about 85% of the square, onto a crop of the linen tile. Ramekin chips are composited onto linen the same way.

`{food}` and `{pieces}` come from the catalog's art brief (the spec's "Photo brief: pile / pieces" column), made specific and appetizing with the item's prep: "browned, glossy bite-size pieces of seared chicken thigh" / "seared chicken thigh pieces"; "fanned slices of steak with pink centers" / "slices of seared steak".

Light grey (about `#cfcfcf`, the model's flat studio grey) is the cutout ground because it is far from every catalog color except white rice, which cuts cleanly on it anyway; the style test includes rice and tofu to prove it.

### Run plan

The 78 catalog entries in `tests/contract/registry.lock.json` are 39 ingredients and 39 sauce components. Each ingredient needs a pile and a pieces sheet (78 prompts; the hero is composited from the pile); each sauce component needs one ramekin (39); shared assets are the bowl, linen, sauce cup and squeeze bottle (4). That is 121 prompts, times 3 seeds: 363 generations over two nights. Measure seconds per image in the style test; if two nights cannot hold three seeds, drop to two.

1. **Style test** (before anything else): the 11 prompts below, 3 seeds each. The owner approves one sheet. Lock quantization, the style block and the grey value.
2. **Night 1:** bowl, linen, sauce gear, all 39 piles, all 39 sauce ramekins.
3. **Review and cull:** pick seeds, flag rerolls.
4. **Night 2:** all 39 pieces sheets, then rerolls.
5. **Pipeline** (`scripts/art/`, per spec): cutout, normalize, trim, hero and chip compositing onto linen, WebP 2x and 1x, atlas, manifest.

### Style-test prompts

Each line below is the full FRAMING; append the STYLE block verbatim. Subjects follow the spec's art briefs. Together they cover every form, the hardest cutouts and the shared assets.

1. Pile, grain: "One loose mounded serving of fluffy steamed white jasmine rice, a fluffy white mound with a little steam rising, centered, alone on a plain flat light grey background with empty space around it."
2. Pile, chunk: "One loose mounded serving of browned, glossy bite-size pieces of seared chicken thigh, centered, alone on a plain flat light grey background with empty space around it."
3. Pieces, chunk (white on grey): "Six separate single crispy golden tofu cubes, spaced apart in a loose two-by-three grid, none touching, each slightly different, alone on a plain flat light grey background."
4. Pieces, slice: "Six separate single flakes of roasted salmon fillet, spaced apart in a loose two-by-three grid, none touching, each slightly different, alone on a plain flat light grey background."
5. Pieces, floret: "Six separate single roasted broccoli florets with charred tips, spaced apart in a loose two-by-three grid, none touching, each slightly different, alone on a plain flat light grey background."
6. Pile, slice: "One loose mounded serving of fanned ripe avocado slices, bright green and glossy, centered, alone on a plain flat light grey background with empty space around it."
7. Pieces, shred: "Six separate single small tufts of purple shredded red cabbage, spaced apart in a loose two-by-three grid, none touching, each slightly different, alone on a plain flat light grey background."
8. Pile, round (dark on grey): "One loose mounded serving of glossy simmered black beans, centered, alone on a plain flat light grey background with empty space around it."
9. Bowl: as in the table.
10. Linen surface: as in the table.
11. Ramekin: "One small round ceramic ramekin filled with glossy red gochujang paste, centered, alone on a plain flat light grey background."

**Pass when:** all eleven read as one artist's work side by side on cream; food looks good enough to want; light comes from the upper left in all eleven; no text, hands or utensils; cutouts on 1, 3, 5, 7 and 8 have clean edges on cream, ink and gochujang; one composited hero (prompt 2 on prompt 10) looks right in a card; every prompt's T5 token count is under 256.

## 8. Iconography

- **Allergen and diet icons stay vector** (spec), redrawn to match the type: 24 px grid, 2 px rounded strokes, round caps and joins, ink on a neutral pill, the allergen color as a left border or a dot. No painted icons, no filled color icons.
- UI icons (back, share, undo, sound, close) use the same stroke style. One icon set, drawn or chosen once (an OFL or MIT rounded line set), never mixed.
- Sauce liquid and steam are vector and live-colored; sauce keeps the spec's glossy styling (Departures, Unchanged).

## 9. Share card, OG and video end card

One layout family, built by the existing export render. Content follows the spec (Sharing, Image cards): bowl, name, ingredients, kcal / P / C / F, allergen tags with the legend strip, and the site URL printed on the image.

- **Ground:** cream surface. The painted bowl on a disc of the painted linen, with `--shadow-table`.
- **Name:** M PLUS Rounded 1c Black in ink, centered, up to two lines, about 7% of the card width.
- **Ingredients:** one line in 400 ink-2, base, protein and veg in pick order, then the sauce names.
- **Numbers:** kcal / P / C / F in 700 on one line, "approx." in 400 ink-2.
- **Allergens:** the vector tags in a row, then the legend strip (icon and word for each tag shown).
- **Footer:** the horizontal lockup bottom-left; the full URL, host and path, bottom-right in 700 ink-2. Never just the path.
- **Story 1080 x 1920:** bowl in the upper half, then name, ingredients, numbers, allergens, footer. **Square 1080 x 1080:** bowl left half, the same stack right half. **OG 1200 x 630:** bowl left, name and numbers right, no allergen strip (the link preview text carries allergens). **Video end card:** the story layout on ink with the reversed stacked lockup in place of the footer lockup and cream text.
- Default home OG: the stacked lockup beside a painted archetype bowl, tagline "Build your slop."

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
| Landing | Build your slop. | Welcome to the ultimate bowl-building experience! |
| Bad share link | This bowl hit the floor. [Build your own] | Invalid share code. Please try again. |
| Preset match | Named it: Spicy mayo. | Congratulations! You've unlocked Spicy Mayo! |
| Empty My bowls | Nothing yet. [Build your slop] | You haven't created any bowls. Get started now! |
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

- Any text on yolk or scallion, white text on cream, gochujang text on ink.
- Stock photos or a second illustration style next to the paint.
- Studio, film or artist names in prompts, sidecars or copy.
- Food-filled letters, UI textures (paper, linen behind text, grain overlays), outlined wordmarks.
- Recolored, rotated or reordered wedges.
- Food shaming, exclamation pile-ups, emoji.
- A second typeface, or faked italics.

## 13. Hand-offs

Every decision in this guide is made. These are the tasks it feeds, in order:

1. **Style test** (Imagery, Style-test prompts): owner approves one sheet before the overnight runs.
2. **Site restyle:** self-host the Latin subsets and set `--f-display` and `--f-body` in `tokens.css` and `tokens.ts` (the only token value change; closes D9), swap in `favicon.svg` and the lockup, restyle components per section 5, the share card per section 9. Color, space, shape and motion token values stay. Visual baselines will change; the PR explains each one.
3. **Art runs** (SUMMIT-468, 483 to 486): amend every spec section in the Departures list, run nights 1 and 2, then the pipeline.
4. **Open decisions:** D10 (brand direction) is answered by this guide; D-ImageGen becomes "FLUX.1-schnell, local, owner's Mac" per the 2026-12-07 decision. Update `docs/factory/open-decisions.md` in the restyle task.
