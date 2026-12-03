# T19 spike: art and motion on emulated phones (SUMMIT-469)

Throwaway spike for the spec's "Node budget" paragraph (Bowl, Animation choreography) and contracts C6 and C7. Its goal: measure image decode time, memory, GSAP Flip on 6 wedges, the goo filter's cost and the SVG node count on the emulated `Pixel 7` (Chromium, 4x CPU throttle) and `iPhone 13` (WebKit) profiles (D14), then confirm or adjust the caps.

**Placeholder art only.** The owner moved real art to Wave 6 (PR 51), so this spike runs on `src/art/placeholders/` (640x640 WebP, `placeholder: true`), not on processed kits. **Decode and memory numbers must be re-measured on real kits in T47.** Real kits have a smaller pile (360 px) plus a separate pieces atlas per ingredient, so the image count per ingredient doubles while each bitmap shrinks.

**Result:**

- **No C6 or C7 contract cap needs to change.** The worst-case bowl (2 bases, 6 wedges, 10 pieces per wedge, 2 sauces) runs the 4 s replay with 0 dropped frames on every profile, including `Pixel 7` at CDP 4x.
- **Three spec-level adjustments are proposed** (spec text, not contracts; the owner decides):
  1. Reflow the wedges with direct tweens from the computed placements, not `Flip.getState`. Flip costs one long frame per add or remove at 4x.
  2. Count the node budget on rendered nodes and draw pieces with `<use>` plus a `<symbol>` per atlas frame.
  3. Apply the goo filter in one step instead of fading it in. The fade-in drops most frames in WebKit.

See [Proposed adjustments](#proposed-adjustments).

## Setup

| | |
|---|---|
| Host | Apple M1 Pro, 16 GB, macOS 27.2, 10 logical cores |
| Browsers | Playwright 1.65.2 bundled builds, headless: Chromium 159.0.8154.6 (`chromium_headless_shell`, the build `npm run test:e2e` uses) and WebKit (Safari 27.2 engine, macOS build) |
| Profiles | `devices["Pixel 7"]` on Chromium (412 px, DPR 2.625), `devices["iPhone 13"]` on WebKit (390 px, DPR 3). D14: emulated devices only |
| Throttle | `pixel7-cdp4`: CDP `Emulation.setCPUThrottlingRate { rate: 4 }`. `iphone13-slow4`: WebKit has no CPU throttling, so the page busy-waits (4 - 1) times each measured main-thread cost (GSAP's per-frame update, Flip or tween setup, each decode), as the T20 video spike did. `pixel7-slow4` runs the same stand-in on Chromium to calibrate it |
| Motion | GSAP 3.15.1 with Flip and DrawSVG, served from `node_modules` (the version the app ships). GSAP's root update is wrapped so its per-frame cost is timed |
| Scene | C6 coordinates (`viewBox 0 0 1000 1000`, wedges between radius 150 and 400, clockwise from 12 o'clock) and C6 `data-layer` ids. Linen surface, bowl, `floor-0` and `floor-1` (rice and quinoa, half-clipped), 6 wedges (chicken, salmon, tofu, avocado, broccoli, carrot) at Extra: a clipped pile image plus 10 pieces each (the C6 `pieceCount` maximum), 2 glossy sauces (edge, color and highlight strokes), 3 steam strokes |
| Atlas | Each placeholder photo stands in for a pieces atlas, cut into 4 frames of 320 px. `use`: one `<use>` per piece pointing at a shared `<symbol>` per frame. `nested`: a `<g>`, a nested `<svg>` viewport and an `<image>` per piece |
| Runs | 3 runs per profile, a fresh browser context each run (no decoded image carried over). Medians below |

The entrances are stand-ins for C7, not T25's: a chunk-style drop (10 pieces, rotation, `back.out`, 35 ms stagger, pile fades in under them, about 0.9 s) and a `masterReplay`-style 4 s timeline (bases, then the 6 wedges 0.35 s apart, then a DrawSVG sauce draw and the steam).

## How each number is measured

- **Decode:** each image is fetched to a Blob first, so network time is excluded, then given an object URL and timed around `img.decode()`. Measured one image at a time, then all 10 in parallel with fresh URLs.
- **Memory:** resident memory (RSS from `ps`) of the processes this run's browser started, sampled after a blank page, after decoding, after building the worst-case bowl, and after all motion cases. The content process (Chromium renderer, WebKit WebContent) is the number to read; the GPU process is listed too. Chromium also reports the JS heap through CDP. WebKit has no equivalent.
- **Frames:** `requestAnimationFrame` deltas during each case. A long frame is one over 25 ms (1.5 vsyncs). Dropped frames are the missed vsyncs.
- **Raster (Chromium only):** headless Chromium runs `requestAnimationFrame` on a timer, so its frame deltas see main-thread work but not raster. A Chromium trace (categories `devtools.timeline`, `cc`, `gpu`) is cut into the same cases by `performance.mark`, and raster, paint and style/layout task time is summed per case.
- **Node count:** `svg.querySelectorAll("*").length + 1` on the worst-case bowl, also split into nodes inside `<defs>` and outside it.

## Results (median of 3)

### Decode, memory, nodes

| | Pixel 7 x1 | Pixel 7 CDP 4x | iPhone 13 x1 | iPhone 13 4x (stand-in) |
|---|---:|---:|---:|---:|
| Decode, per image (p50 / max) | 5.1 / 8.7 ms | 6.0 / 9.4 ms | 7 / 9 ms | 24 / 40 ms |
| Decode, 10 images one at a time | 45 ms | 54 ms | 56 ms | 240 ms |
| Decode, 10 images in parallel | 42 ms | 49 ms | 16 ms | 60 ms |
| Content process RSS: blank, decoded, bowl built | 89, 125, 143 MB | 89, 125, 143 MB | 106, 121, 146 MB | 106, 159, 150 MB |
| GPU process RSS, bowl built | 52 MB | 53 MB | 92 MB | 89 MB |
| JS heap, bowl built | 2.7 MB | 2.7 MB | n/a | n/a |
| Build the bowl DOM, then paint (`use`) | 5.5, 33 ms | 20, 33 ms | 14, 34 ms | 14, 33 ms |
| Nodes, worst case, `use` pieces | 173 total: 104 rendered, 69 in `<defs>`; 34 `<image>` | same | same | same |
| Nodes, worst case, `nested` pieces | 245 total: 224 rendered, 21 in `<defs>`; 70 `<image>` | same | same | same |

- The placeholders decode in about 5 to 9 ms each (640x640, 3 to 132 KB). An ingredient's pile and pieces together decode in under 20 ms, far inside the spec's 300 ms wait before a dominant-color stand-in.
- CDP throttling barely moves decode (45 to 54 ms): Chromium decodes off the main thread. The busy-wait stand-in multiplies decode by 4 anyway, so the `slow4` decode rows are pessimistic.
- The "decoded" memory sample holds two decoded copies of each of the 10 images (the sequential and the parallel pass), about 33 MB of bitmaps (640 x 640 x 4 bytes x 20). The content process grew by 36 MB in Chromium and 15 to 53 MB in WebKit. Building the bowl added about 18 MB more. A whole worst-case bowl sits at about 145 MB in the content process on both engines, plus 52 MB (Chromium) or 90 MB (WebKit) in the GPU process.
- Memory after all motion cases (190 to 220 MB in Chromium) includes garbage that had not been collected (cloned sauce layers and rebuilt scenes). Chromium's DOM node counter read 2,097 there, against 669 for one live bowl.

### Motion

`p95 / max` are frame deltas in ms. `raster` is the Chromium trace's raster task time inside the case.

| Case | Pixel 7 x1 | Pixel 7 CDP 4x | iPhone 13 x1 | iPhone 13 4x (stand-in) |
|---|---|---|---|---|
| **Flip, 5 to 6 wedges** (`Flip.getState` on 5 piles + 50 pieces, relayout, `Flip.from` 0.4 s, then the new wedge's entrance) | setup 16.7 ms; 16.8 / 16.8; 0 dropped; raster 138 ms | setup **68.9 ms**; 16.7 / **66.8**; **1 long frame, 3 dropped**; raster 104 ms | setup 30 ms; 18 / 40; 1 long, 1 dropped | setup **108 ms**; 18 / **116**; **1 long, 6 dropped** |
| **Direct tween, 5 to 6 wedges** (same relayout, `gsap.from` each target's old x, y, rotation) | setup 2.9 ms; 16.7 / 16.8; 0 dropped; raster 110 ms | setup 9.4 ms; 16.8 / 16.8; 0 dropped; raster 104 ms | setup 4 ms; 17 / 18; 0 dropped | setup 16 ms; 18 / 29; 1 long, 1 dropped |
| **Replay, 4 s, worst-case bowl** | 16.7 / 16.8; 0 dropped; GSAP tick p95 0.8 ms; raster 653 ms | 16.7 / 16.8; 0 dropped; tick p95 1.5 ms; raster 403 ms | 17 / 18; 0 dropped; tick p95 1 ms | 17 / 18; 0 dropped; tick p95 4 ms |
| **Pick, sauces plain** | 0 dropped; raster 73 ms | 0 dropped; raster 47 ms | 0 dropped | 0 dropped |
| **Goo applied** to both static sauce layers (2 frames) | 33 ms; raster 9 ms | 33 ms; raster 9 ms | **50 ms, one 44 ms frame, 2 dropped** | 63 ms, one 52 ms frame, 2 dropped |
| **Pick, goo on static sauces** | 0 dropped; raster **113 ms** (+55%) | 0 dropped; raster **100 ms** (+115%) | 0 dropped | 0 dropped |
| **Goo fade-in**, filtered copy, opacity 0 to 1 over 0.3 s | 0 dropped; raster **141 ms in 0.3 s** | 0 dropped; raster 138 ms | **8 frames in 0.3 s, 6 long, 11 dropped** | 8 frames, 7 long, 12 dropped |
| **Sauce draw, plain** (DrawSVG, 0.8 s) | 0 dropped; raster 174 ms | 0 dropped; raster 130 ms | 2 long, 4 dropped (first frame) | 1 long, 2 dropped |
| **Sauce draw with goo** (the spec forbids it) | 0 dropped; raster **410 ms** (2.4x) | 0 dropped; raster **343 ms** (2.6x) | **21 frames in 0.8 s, 30 dropped** | 20 frames, 30 dropped |

What the numbers say:

- **Flip is correct on SVG but costs a long frame.** Flip moved the pieces through their midpoint correctly in every run (probe check). But `Flip.getState` plus `Flip.from` on 55 SVG targets takes 69 ms of main thread at CDP 4x and about 108 ms on the WebKit stand-in: one 67 to 116 ms frame on every wedge add or remove. A direct tween from the old placement to the new one gives the same motion for 9 to 16 ms of setup, with 0 or 1 dropped frames. C6 makes placements pure and seeded, so the old and new positions are known without reading the DOM.
- **The worst-case node count does not hurt motion.** At 173 nodes (`use`), the 4 s replay never dropped a frame on any profile. GSAP's per-frame update stays under 2.2 ms at CDP 4x (p95 1.5 ms). Raster is the larger cost: 400 to 650 ms over 4 s on one thread in Chromium.
- **`<use>` beats nested viewports.** `use` plus a `<symbol>` per atlas frame gives 104 rendered nodes and 34 `<image>` elements. One nested `<svg>` per piece gives 224 and 70. Build and paint times are equal, so node count is the only difference.
- **Goo is cheap only when static, and only in WebKit.** WebKit caches the filtered layer: a pick under static goo costs nothing extra. Applying it costs one 44 to 52 ms frame, and any animation of the filtered layer is expensive. The 0.3 s fade-in the spec describes dropped 11 to 12 of 18 frames, and drawing under goo dropped 30 of 48. Chromium re-rasters the goo tiles whenever pieces move under them, so a static goo layer adds 55 to 115% raster time to a pick. Its fade-in spends about 140 ms of raster inside 0.3 s.
- **The `hardwareConcurrency <= 4` gate never trips in emulation.** The emulated profiles report the host's cores (10 in Chromium, 8 in WebKit). Only the "measured frame drop" half of the spec's gate can be exercised here.

## Caps checked

| Cap | Where | Verdict | Evidence |
|---|---|---|---|
| Max 6 wedges (`wedgeLayout(count)`, count 0..6) | C6, spec Bowl | **confirm** | 6 wedges at Extra replay with 0 dropped frames on all 4 profiles |
| `pieceCount` max 10 (min 3), Extra x1.5 | C6 | **confirm** | 60 pieces in the bowl; GSAP tick p95 at most 4 ms on the 4x stand-in, 1.5 ms at CDP 4x |
| `pileScale` light 0.7, regular 1, extra 1.15 | C6 | **confirm** (not a performance cap) | the Extra pile at 1.15 was used throughout; no cost seen |
| `masterReplay` `maxSeconds: 4` | C7 | **confirm** | the 4 s stand-in ends in 3.95 s with 0 dropped frames on every profile |
| Reduced motion: one 150 ms opacity fade | C7 | **confirm**, not measured on its own | a 0.3 s opacity tween on unfiltered layers never dropped a frame. Only fades of goo-filtered layers did |
| `play` jumps a running entrance to 0.9 | C7 | no performance cost to measure | |
| About 150 SVG nodes in the bowl | spec, Node budget | **adjust the wording** (spec, not contract) | 173 total at the worst case with `use` (104 rendered), 245 with nested viewports. Both replay without drops |
| Goo: static layer only, after the draw, faded in, skipped on low-end devices | spec, Sauce | **adjust: no fade** (spec, not contract) | the fade-in drops 11 to 12 of 18 frames in WebKit; a one-step apply costs one 44 to 52 ms frame |
| Wedges re-flow with GSAP Flip | spec, Bowl | **adjust the method** (spec, not contract) | Flip setup 69 ms at CDP 4x (1 long frame, 3 dropped); a direct tween costs 9 ms with 0 dropped |

## Proposed adjustments

None of these touch `src/contracts/**` or `tests/contract/**`, and no contract-change PR is needed. They are spec and T24/T25 guidance. The owner decides.

1. **Wedge reflow (T24, T25).** Reflow the wedges by tweening each pile and piece from its old placement to its new one, computed with `placePieces` for the old and new `wedgeLayout`. Do not use `Flip.getState` on the SVG pieces. Spec wording: "Wedges re-flow with a FLIP tween from the old placements when one is added or removed." Keep GSAP Flip for the HTML card grid, where the spec already caps it at 12 cards.
2. **Node budget (spec, T24).** Draw pieces as `<use href="#<id>-f<frame>">` with one `<symbol viewBox="<frame>">` and one `<image>` per atlas frame in `<defs>`. Restate the budget as "about 110 rendered nodes, about 180 including `<defs>`, at the worst case (6 wedges at Extra)". 173 measured with no dropped frames.
3. **Goo (spec, T25).** Set the goo filter on the static sauce layer in one step, right after the draw ends, in the same frame as the draw's final settle. Do not fade in a filtered copy. Measure that apply frame: if it runs over 25 ms, drop goo for the session. That gives the "measured frame drop" gate something concrete to measure. Keep the `hardwareConcurrency <= 4` gate. Do not animate any filtered layer: remove the filter before a sauce redraws, an exit or the replay, then set it again after.
4. **T47 re-measure.** Repeat decode and memory on the real kits (pile 360 px plus a pieces atlas per ingredient, 16 images for a worst-case bowl instead of 10). Repeat the goo numbers with the real sauce stroke widths. If the owner runs the optional Pixel and iPhone smoke check (D14), check the goo apply frame and the replay there.

## What emulation cannot show

- **Real GPU and raster speed.** Chromium's `chromium_headless_shell` rasters in software on the host's M1 cores, and CDP throttling slows only the main thread, so the raster totals above are an M1, not a Tensor G2. WebKit's frame times include its compositing on the Mac GPU. The 4x WebKit row only slows the main-thread work the page could time (D14 known gap).
- **iOS memory limits.** iOS kills heavy tabs on memory pressure, and the WebKit build here is the macOS engine. About 145 MB in the content process plus 90 MB in the GPU process was fine here, but that is not evidence for iOS.
- **`hardwareConcurrency` on real phones.** Emulation reports the host's core count.

## Trace files

Each Chromium run writes a trace next to `results.json`: `<outDir>/pixel7-x1-<run>.trace.json`, `pixel7-cdp4-<run>.trace.json` and `pixel7-slow4-<run>.trace.json`, about 40 MB each. They are not committed. Open one in Chrome DevTools (Performance, Load profile) or at `ui.perfetto.dev`. The cases are marked `case:<name>:start` and `case:<name>:end` in the Timings track. The numbers above come from the run with `outDir` set to a scratch directory on 2026-12-03.

## Reproduce

```
npm ci
node spikes/motion/run.mjs "$(mktemp -d)" 3            # about 3 minutes; prints one line per run, writes results.json and traces
node spikes/motion/run.mjs "$(mktemp -d)" 1 iphone13   # one profile family only
```

`spikes/motion/page.html` holds the scene and every case. `spikes/motion/run.mjs` serves it with the placeholders and GSAP, drives the profiles with Playwright and samples memory. Both are throwaway: nothing in `src/` imports them.
