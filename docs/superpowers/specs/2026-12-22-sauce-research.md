# Sauce research: thick, medium, thin

Date: 2026-12-22. Status: waiting for the owner's choice. Nothing here is built into the site.

How to read this:

- **Source** means a page I opened says it. Links are at the end of each round.
- **Search extract** means I saw it only in search results, because the page was blocked or missing. Treat it as unconfirmed.
- **Inference** means it is my reasoning, or my arithmetic from sourced numbers.
- All sizes are units of the 1000 by 1000 canvas. Sizes and timings in the recipes are starting values to draw from.

## The short version

1. People read thickness from **shape** first: does it pile up, or settle and spread. Gloss and translucency come second.
2. So the three levels need three different silhouettes, not three line widths. Thick **stacks**. Medium **drapes**. Thin **runs and pools**.
3. The clearest sign of substance is the **lip**: the visible side of the sauce where it stops. Tall and round for thick, low and soft for medium, almost nothing for thin.
4. Thin sauce looks rich through **color depth**, not body: pale at the edge, dark where it pools.

## What was drawn

One sauce per level, then checks, all on the deep bowl. Every shape is a plain calculated outline, with no image filters, so the site, the share image and the video can all draw it.

![Six single sauces: ketchup, peanut, soy, tzatziki, hot honey, buffalo](2026-12-22-assets/sauce-levels.webp)

| Level | How it behaves | Drawn with |
|---|---|---|
| Thick, squeezed | A round line that keeps its shape and turns. Tall side edge, no pool | ketchup |
| Thick, spooned | A mound in soft layers with a curled peak | tzatziki |
| Medium | A blanket over one topping, heavy drips, one stream into a rounded pool | peanut sauce |
| Medium, clear | The same shape with a deep middle and a glowing edge | hot honey |
| Thin | A see-through film, narrow runs, a flat pool that soaks into the rice | soy sauce, buffalo |

![Six toppings at each level, two pairs, and the ribbon alternative](2026-12-22-assets/sauce-full-bowls.webp)

What drawing them showed:

- **Three folds stacked up looked like chili peppers.** One squeezed zigzag reads as ketchup at once, so it replaces the folded strand in Recipe 1.
- **A level ribbon looked like a worm.** The blanket reads richer, so it replaces the ribbon as the medium recommendation. The ribbon is the last picture above, for comparison.
- **Sauce has to sit on a topping.** Floating between toppings looked wrong in a full bowl. The rule: the sauce goes on one topping, the protein first, and pools in front of it.
- **Plain darkening turned pale and brown sauces grey.** Dark tones now lean toward warm brown, and thin tones are more saturated.

Placement in these pictures is by hand. Building it means deriving the same shapes from where the toppings sit.

## Choices for the owner

1. **Thick:** squeezed sauces zigzag and spooned ones mound (recommended), or every thick sauce zigzags.
2. **Medium:** a blanket over one topping (recommended), or a ribbon across the whole bowl.
3. **Mixes:** the level is the average of the ingredients by weight (recommended), or the base alone decides.

## Round 1: physics and food

### What the sources say

| Sauce | Figure | Status |
|---|---|---|
| Ketchup | yield stress 21.8 Pa at 25 C. Viscosity just before it flows is nearly 800 Pa.s | Source [1] |
| Ketchup | viscosity 60 to 160 Pa.s | Source [2] |
| Mayonnaise | yield stress about 20 Pa (pourable) to about 300 Pa (spoonable) | Source [3] |
| Mayonnaise, one control recipe | yield stress 78.8 Pa | Search extract, page blocked |
| Gochujang | yield stress 51.4 Pa, flow index 0.40, at 25 C | Source [4] |
| Gochujang sauce thinned with vinegar (chogochujang) | yield stress 4.0 Pa at 25 C | Source [4] |
| Creamy peanut butter, one product | yield stress 1785 to 1829 Pa, vane at rest | Source [5] |
| Peanut butter, another study | 374 Pa stabilized, 27 Pa unstabilized | Source, secondary [6] |
| Bottled salad dressing with xanthan gum | yield stress about 1 Pa. Viscosity about a tenth of ketchup and mayonnaise | Source [1] |
| Plain oil and vinegar | normally no yield stress | Source [1] |
| Honey, 25 C | 42 Pa.s at 13.7% water, 2 Pa.s at 20.2% water | Source [7], converted from poise |
| Maple syrup, 25 C | about 0.16 Pa.s. Range 0.035 to 0.65 | Source [2] |
| Mustard | has a yield stress and thins when sheared. No figure given | Source, abstract [8] |
| Greek yogurt | yield stress about 25 Pa | Search extract, page did not load |
| Stirred yogurt | yield stress about 12.5 Pa above 22 C | Search extract |
| Olive oil | 0.06 Pa.s at 25 C, 0.084 at 20 C | Search extract |
| Soy sauce | about 0.004 Pa.s at 20 C | My arithmetic from an equation in a search extract. Weak |
| Sriracha, tahini, chili oil, sour cream, tzatziki | no figure found | Not confirmed |

Figures from different labs are not directly comparable. Yield stress depends on the method and on how the sample was handled [3].

Other findings:

- **Yield stress is the "holds its shape" number.** It is the least stress that makes a material flow. The mayonnaise note calls it a measure of pourability, spreadability and spoonability [3].
- **Yield stress is not the same as viscosity.** Pure honey creeps down a slope. Pure mayonnaise stays put. A 50:50 mix of the two runs down faster than either one [9].
- **All four bottled sauces in one test were shear thinning** [1]. They move easily when squeezed and firm up when they stop.
- **A yield stress fluid stops with a curved profile.** It is tallest inside and drops to a blunt front. On a slope there is a greatest depth it can hold [10].
- **Streams fold and coil.** Ketchup poured from under 9 cm folds like toothpaste. In that mode a higher pour makes wider coils [2].
- **A moving stream leaves a trace that depends on speed.** Fast motion leaves a straight line. Slowing down gives waves, then loops, then overlapping coils [11] [12].
- **Small drops stay domed, large ones are flattened by gravity.** The changeover for water is about 2.7 mm [13].
- **A sauce that coats the back of a spoon** is the cook's middle grade, with light, medium and heavy versions [14].

What makes sauce look rich:

- Dishes with sauce were judged more or less palatable by both color and gloss, depending on the light [15].
- Raking light makes food look shiny [16].
- Changing the cream level changed every visual texture rating in one dessert study. Changing only the color changed perceived creaminess too [17].
- I found no study that directly tests gloss against perceived sauce thickness. Do not claim one exists.

### What I infer

**How thick a layer can cling.** Depth on a vertical face is about yield stress divided by density and gravity. The canvas column assumes a 16 cm bowl, so 1 mm is 5 units. Densities are assumed.

| Sauce | Clings on a vertical face | In canvas units | Mound height, 4 cm wide |
|---|---|---|---|
| Dressing, 1 Pa | 0.1 mm | under 1 | 2 mm |
| Thinned gochujang, 4 Pa | 0.35 mm | 2 | 4 mm |
| Ketchup, 21.8 Pa | 2 mm | 10 | 9 mm |
| Gochujang, 51 Pa | 4.4 mm | 22 | 13 mm |
| Mayonnaise, 78.8 Pa (unconfirmed input) | 8.7 mm | 44 | 19 mm |

This gives three natural bands for the lip: about 10 units and up, about 3 to 9, and about 0 to 3. The recipes use them.

**What each property looks like:**

| | Thick | Medium | Thin |
|---|---|---|---|
| Lands | keeps the strand's shape | strand sinks into itself | no strand survives |
| Folds | stay separate, gaps show | melt into a soft swell | none |
| Top | domed, peaks survive | smooth, nearly level | flat film |
| Off an edge | hangs as a fat lobe, or not at all | slow tongue with a heavy bead | quick narrow run |
| On rice | sits on top | fills between grains at the edge | soaks in and shows the grains |

Honey is the odd one. It has great viscosity but no useful yield stress, so in time it levels. That makes it medium, not thick.

### Round 1 sources

1. [Yield stress of ketchup, mayonnaise, burger sauce and dressing, application note](https://analyzing-testing.netzsch.com/_Resources/Persistent/c/b/f/f/cbff86c12d6e4f0fc004e0938e2bb28f717813c2/AN%20250_Why%20do%20you%20hit%20the%20end%20of%20your%20ketchup%20bottle.pdf). It prints the dressing's stress in Pa.s. I read that as a typo for Pa.
2. [Coiling of kitchen liquids, review, 2025](https://users.fuw.edu.pl/~mklis/publications/041.pdf)
3. [Yield stress of mayonnaise, application note](https://documents.thermofisher.com/TFS-Assets/MSD/Application-Notes/V271-investigation-effect-fat-content-yield-stress-mayonnaise.pdf)
4. [Gochujang and chogochujang rheology, 2017](https://koreascience.kr/article/JAKO201714669704156.pdf)
5. [Yield stress of jam, chocolate spread and peanut butter, application note](https://assets.thermofisher.cn/TFS-Assets/MSD/Application-Notes/V-272-yield-stress-jam-chocolate-spread-peanut-butter.pdf)
6. [Rheology of peanut butter](https://en.wikipedia.org/wiki/Rheology_of_peanut_butter)
7. [Honey properties, FAO](http://www.fao.org/4/w0076e/w0076e04.htm)
8. [Commercial mustards, abstract, 2004](https://agris.fao.org/search/ru/records/65df1d450f3e94b9e5d53c17)
9. [Culinary fluid mechanics, review](https://arxiv.org/pdf/2201.12128)
10. [Final shape of a viscoplastic slump, 2008](https://personal.math.ubc.ca/~njb/Research/slumpshape.pdf)
11. [Viscous thread on a moving belt](https://ar5iv.arxiv.org/html/0711.3874)
12. [Dribbling fluids coil like ropes](https://www.scientificamerican.com/article/dribbling-fluids-coil-around-like-ropes/)
13. [Capillary length](https://en.wikipedia.org/wiki/Capillary_length)
14. [Nappe, culinary school](https://www.ciafoodies.com/?p=153660)
15. [Light, gloss and palatability, 2015, abstract](https://www.jstage.jst.go.jp/article/jlve/39/0/39_IEIJ150000561/_article/-char/en)
16. [Food photography tips, test kitchen](https://www.americastestkitchen.com/articles/599-5-tips-for-better-food-photography-in-almost-any-setting)
17. [Visual texture of chilled desserts, 1999, abstract](https://www.emerald.com/bfj/article/101/1/22/64331/Visual-texture-perception-in-formulated-chilled)

## Round 2: drawing

### What the sources say

- **Shape carries viscosity, even in one still picture.** People sorted still images into runny liquids and thick ones that pile up. Runny ones spread wide and low. Thick ones made curvier mounds with a higher center of mass. The biggest jumps in judgment were in the middle of the range [1].
- **Flat tones.** Cel shading reduces smooth light to a few blocks of color, usually with an outline [2].
- **Thick melted sauce.** Draw the drips into the outline from the start. Keep shade light in the middle of a drip and heavier near its edges. Put the deepest shade in the valleys between drips. Keep highlights smaller than the shadows, close to them, and few [3].
- **Drips.** Vary the length, let some overlap, round the ends. Put a small oval highlight near the top of a drip and a crescent near the bottom [4].
- **Volume from flat shapes.** Put a darker copy of the shape behind, shifted down and right. Put a smaller, lighter copy on top [5].
- **Clear liquid reverses the shading.** The side facing the light is darker. The far side glows. The white highlight still sits on the light side. The cast shadow can have a bright spot in it [6] [7].
- **Thick glossy liquid.** Use crisp point highlights for the main light and a rim light for volume. Keep shapes ropey so it does not look watery [8] [9].
- **Line weight.** Strengthen the line for a short stretch where one form crosses another, and at contact. Thin it on the lit side [10].
- **Restraint.** Too many highlights look cluttered [11].

### What I infer

Light comes from the upper left, as in the food art.

| Device | Thick | Medium | Thin |
|---|---|---|---|
| Outline | full, heaviest at lower right | full, thins on the lit side | none, or broken at lower right |
| Tones | 3: light top, body, dark lip | 3: body, lip, soft light band | 3: pale film, body, deep center |
| Fold overlap | dark crescent under each fold | one short crease, or none | none |
| Highlight | short, fat, on each crest | long, thin, broken, follows the flow | tiny glints, plus one rim glow on the far side |
| Contact shadow | clear, offset down and right | tight | none, the pool darkens the rice instead |
| See-through | none | none if creamy, slight at the edge if clear | yes |

**The fold trick.** A fold reads as thick only if the fold behind it is partly hidden, and a dark crescent sits right under the front one. Three folds are enough.

**The bead trick.** A drip reads as liquid when its neck is narrower than its end. A parallel-sided drip with a round cap reads as a finger.

### Round 2 sources

1. [Seeing liquids from static snapshots, 2015](https://www.mit.edu/~vpaulun/papers/Paulun,%20VC,%20Kawabe,%20T,%20Nishida,%20S%20&%20Fleming,%20RW;%202015;%20Seeing%20liquids%20from%20static%20snapshots;%20VIS%20RES%20115.pdf)
2. [Cel shading](https://en.wikipedia.org/wiki/Cel_shading)
3. [Drawing thick melted chocolate](https://medibangpaint.com/en/use/2023/04/how-to-draw-torori-chocolate)
4. [Drawing drips](https://easydrawingguides.com/how-to-draw-drips/)
5. [Vector icing](https://design.tutsplus.com/tutorials/how-to-create-delicious-cupcake-icons-in-adobe-illustrator--cms-26247)
6. [Drawing water drops](https://medibangpaint.com/en/use/2020/04/how-to-draw-water-drops)
7. [Water drop tutorial](https://tips.clip-studio.com/en-us/articles/6126)
8. [Painting glossy slime](https://www.creativebloq.com/digital-art/how-draw-nose-slime-photoshop-21514039)
9. [Adding slime to artwork](https://www.creativebloq.com/digital-art/how-add-slime-your-artwork-61620795)
10. [Line weight](https://chriswilsonstudio.com/how-to-draw-line-weight/)
11. [Placing highlights](https://medibangpaint.com/en/use/2023/02/highlight-picture-re)

## Round 3: fit

### What the bowl allows

From the design document and the code:

- Food stands up. With five or six toppings the front row rests near y 608 to 624 and its tops reach about y 385 to 400, if portions are 0.75 as tall as wide. The front of the inner rim is at y 635 in the middle.
- **So a full bowl shows very little open rice.** By my geometry there are gaps between portions, plus a sliver 11 to 18 units deep in front of the front row. A design that needs a wide central pool works only with one to three toppings.
- Sauce is the top food layer. A drip drawn on a back portion would paint over the portion in front of it.
- The sauce must share the food's clip, or it will paint over the bowl's front lip.
- The largest-bowl test counts nodes outside `<defs>` and allows 150. It covers two sauces. I did not run it, so the room left is unknown.
- Today's drizzle takes 1000 ms. The new limit here is 700 ms.

From sources: stroke drawing works on strokes only, never fills, and single-segment paths are safest [1]. Anything other than transform and opacity repaints, and repaint area matters [2]. So stroke drawing does cost paint, as it does today.

### Shared build rules (inference)

**A simple height map.** Treat each portion as the ellipse already fitted to its image box. For portion center `cx`, half width `rx`, half height `ry` and middle `cy`, its top edge is `y = cy - ry * sqrt(1 - ((x - cx) / rx)^2)`. That gives every place where sauce climbs, crests and falls.

**Where a drip may go.** Start at a crest. Run down the portion's front face. The whole drip must stay inside that portion's ellipse and outside every nearer ellipse. If none qualifies, skip the drip.

**Tones.** Multiply the sauce color, as `sauceEdge` does now.

| Tone | Value |
|---|---|
| Line | 0.45 |
| Crease under a fold | 0.62 |
| Lip, or shade | 0.80 |
| Body | 1.00 |
| Light plane | 22% toward white |
| Highlight | card white, 0.9 opacity |

Two exceptions, from measured contrast:

- **Very dark sauces** (soy). The 0.80 shade is only 1.15:1 against the body, so it cannot be seen. Keep the body as the darkest tone and build upward with lighter film tones.
- **Very pale sauces** (mayonnaise, yogurt). Mayonnaise is only 1.10:1 against pale rice (`#fbf7ee`, my stand-in). White highlights vanish too. The line and the 0.80 lip must carry the shape. The line is about 5:1, which is enough.

**Thin film color.** Do not just lower opacity. Soy at 60% over rice gives a grey brown, `#917c6b`. Raise each channel (0 to 1) to a power instead, which imitates a thinner layer: 0.35 for the edge film, 0.6 for the body, 1.0 for the deep pool. Soy becomes `#a58869`, `#795637`, `#4a2a14`. The hue stays warm.

The three recipes below were written before anything was drawn. Where they differ from "What was drawn", the drawings win.

### Recipe 1: thick, "it stacks"

| Part | Build |
|---|---|
| Silhouette | One squeezed strand, folded back and forth three times, each fold shorter and higher. About 260 wide, 120 tall, with a small curled tip. Spooned sauces use a mound with one swoosh peak |
| Strand | 46 wide at the bottom fold, 40 in the middle, 34 on top |
| On piled food | Sits across the brow of the front row and bridges gaps. It does not follow small bumps |
| On rice | Sits on top with a clean edge. No soak |
| Pools | Nowhere |
| Drips | 0 or 1. A fat lobe, 25 to 40 long, 24 to 28 wide |
| Edge | Lip 12 to 16 deep along the lower right. Outline 4, with 6 under each fold |
| Tones | Line 0.45, crease 0.62, lip 0.80, body 1.0, light plane +22% white |
| Highlights | 3 or 4. Short fat beans, about 26 by 8, one per crest |
| Opacity | 1.0 |
| Nodes | 17: shadow 1, three folds at 4 each (line, lip, body, highlight), tip 2, drip 2 |

**Pour, 640 ms.** Folds draw on bottom, middle, top: 170, 150 and 130 ms, end to end. Each fold's line, lip and body strokes draw together. The tip fades in over 50 ms. The stack then settles from 1.04 to 1.0 in height over 140 ms, from its base, while the highlights fade in.

### Recipe 2: medium, "it drapes"

| Part | Build |
|---|---|
| Silhouette | One wide ribbon laid level across the food, uneven in width: 24 on crests, 38 in dips. It merges into one or two pools |
| On piled food | Follows the height map. Thins over a crest and swells below it |
| On rice | Fills the gap between portions with a rounded edge. A few grains poke through at the rim |
| Pools | One or two, 90 to 150 wide and about half as tall, in the widest gaps |
| Drips | 3 to 5, unequal: 40 to 110 long, neck 11 to 14, bead 1.4 times the neck |
| Edge | Lip 6 to 9. Outline 3, thinning to 2 on the lit side |
| Tones | Line 0.45, lip 0.80, body 1.0, one light band +22% white |
| Highlights | 4 or 5. Long thin dashes, about 40 by 5, broken where the ribbon climbs. One dot per bead |
| Opacity | 1.0 if creamy. 0.88 body if clear, such as honey |
| Nodes | 19: shadow 1, ribbon and pools as one shape 3 (line, lip, body), light band 1, four drips at 2 each, highlights 6 |

**Pour, 680 ms.** A wide mask stroke reveals the ribbon left to right in 400 ms. Pools grow from 0.7 to 1.0 as the pour passes them, which needs each pool in its own group and adds up to 6 nodes. Drips draw downward from 260 ms, 220 ms each, starting 40 ms apart. Highlights fade in over the last 80 ms.

### Recipe 3: thin, "it runs and pools"

| Part | Build |
|---|---|
| Silhouette | No ribbon. Narrow runs down the food, joined to flat pools with scalloped edges |
| On piled food | A few streaks from each crest, 7 to 12 wide. Most of the food stays visible, with one glossy patch on top |
| On rice | Shows the grains. A pale stain spreads 10 to 16 past the pool |
| Pools | Low gaps, and a thin crescent at the foot of the front row |
| Drips | 5 to 7 runs, 60 to 160 long, 6 to 9 wide, small beads. One or two break into a separate drop |
| Edge | No lip. A darker rim 2 to 3 wide, inside the edge |
| Tones | Powers of the color: film 0.35, body 0.6, deep 1.0. Glow on the far rim: the film tone +22% white |
| Highlights | 5 to 7 tiny glints, about 10 by 4, plus one long thin rim glow at lower right |
| Opacity | stain 0.3, film 0.55, body 0.8, deep center 0.85 |
| Nodes | 22: stain 1, two pools at 3 each, patch 1, six runs, two drops, glints 5, rim glow 1 |

**Pour, 600 ms.** Runs draw on fast, 160 ms each, starting 35 ms apart. Pools start at 120 ms and grow from 0.3 to 1.0 over 360 ms, easing out. The stain fades in last. Glints pop on over 100 ms.

### The differences in one table

| | Thick | Medium | Thin |
|---|---|---|---|
| Lip | 12 to 16 | 6 to 9 | 0 |
| Strand | 34 to 46, folded | 24 to 38, draped | 7 to 12, runs only |
| Drips | 0 or 1 | 3 to 5 | 5 to 7 |
| Food visible under it | no | no | yes |
| Pour | stacks up | travels across | spreads out |
| Nodes, one sauce | 17 | 19 to 25 | 22 |

Two sauces of the largest kind need about 50 nodes. If that does not fit, cut highlights first, then drips.

### What cannot work, and why

- **Real flow or shape morphing.** Changing path data each frame is outside the motion rule.
- **The filter used in the sketches.** It gives melted joins and an automatic lip, but it cannot sit on anything that animates. Draw the joins into the shape.
- **Swelling a stroke as it pours.** Animating stroke width is outside the rule. Reveal an uneven filled shape with a mask stroke.
- **Stretching a drip with scale.** It squashes the bead. Draw the neck on as a stroke, then fade the bead in.
- **Real refraction or a blurred background.** It needs filters. Use film tones.
- **Multiply blending for thin sauce.** It would look right, but I did not check that the card and video renderers support it. The power tones avoid the question.
- **One path for every bowl.** Portions move with the count. Paths must come from the height map.
- **Drips over the bowl's outer lip.** The shared food clip hides them.

### Round 3 sources

1. [Stroke drawing plugin](https://gsap.com/docs/v3/Plugins/DrawSVGPlugin/)
2. [Paint cost](https://web.dev/articles/simplify-paint-complexity-and-reduce-paint-areas) and [animation guide](https://web.dev/articles/animations-guide)

The rest of this round comes from the design document and the code.

## The 39 components

Levels are my judgment. They rest on Round 1 figures where one exists. "No vote" means the item is a solid or a powder. It is listed as medium, which is neutral, and the mix rule ignores it.

**Thick: 7**

| Component | Reason |
|---|---|
| Mayo | spoonable, holds a peak |
| Kewpie mayo | squeezes into a strand that stays |
| Greek yogurt | strained, mounds |
| Sour cream | sits as a dollop |
| Peanut butter | the highest yield stress found |
| Gochujang | paste, 51 Pa |
| Ketchup | holds its shape, 22 Pa |

**Medium, flows slowly: 6**

| Component | Reason |
|---|---|
| Tahini | pours in a heavy ribbon |
| Honey (base) | very viscous, but levels |
| Honey (sweet) | same |
| Salsa verde | loose puree, slumps |
| Sriracha | squeezable, slumps softly |
| Chipotle in adobo | loose puree |

**Medium, no vote: 13**

| Component | Reason |
|---|---|
| Garlic | minced solid |
| Ginger | grated solid |
| Brown sugar | dissolves |
| Jalapeno | chopped solid |
| Grated cucumber | solid, treated as drained |
| Dill | leaf |
| Cilantro | leaf |
| Scallion | sliced solid |
| Chili flakes | dry flecks |
| Cumin | powder |
| Smoked paprika | powder |
| Onion powder | powder |
| Sesame seeds | whole seeds |

**Thin: 13**

| Component | Reason |
|---|---|
| Soy sauce | watery |
| Olive oil | free-flowing oil |
| Sesame oil | free-flowing oil |
| Chili crisp | oil with bits |
| Buffalo hot sauce | vinegar based, splashes |
| Maple syrup | about 0.16 Pa.s, far runnier than honey |
| Mirin | light syrup |
| Orange juice | juice |
| Lime | juice |
| Lemon | juice |
| Rice vinegar | watery |
| Apple cider vinegar | watery |
| Pickle brine | watery |

### Rule for a mix

Score thin 1, medium 2, thick 3. Average the scores of the voting components, weighted by their `grams`. Round to the nearest level, with halves going up. If nothing votes, use medium.

I ran this over all 20 presets:

| Level | Presets |
|---|---|
| Thick (3) | tzatziki, yogurt ranch, buffalo ranch |
| Medium (11) | spicy mayo, gochujang mayo, yum yum, chipotle mayo, garlic aioli, chipotle crema, lemon tahini, peanut sauce, gochujang glaze, hot honey, salsa verde |
| Thin (6) | teriyaki, honey garlic, sesame ginger, orange glaze, chili crisp lime, cilantro lime |

Notes:

- Lemon tahini lands exactly on 1.5. Compare whole numbers, not decimals, so it cannot flip.
- An average cannot predict mixes that run faster than either part, such as honey with mayonnaise. That is fine for a drawing.
- Teriyaki comes out thin because the data describes an unreduced mix. If it should look like a glaze, it needs an exception.

## Not confirmed

- Viscosity or yield stress for sriracha, tahini, chili oil, sour cream and tzatziki. No figure for mustard.
- Yogurt, olive oil, soy sauce and the 78.8 Pa mayonnaise, all seen only in search extracts.
- Any direct link between gloss and perceived sauce thickness.
- Node room left in the largest bowl, and paint cost of the pours on a phone.
- Support for blending modes in the card and video renderers.
- How the pours look in motion. Only still pictures were drawn.
