/* global window, document, createImageBitmap, getComputedStyle, XMLSerializer */
// T35 export harness: runs in the browser on export-render.spec.ts's own Vite dev server and
// exposes the export render to the spec as plain data. `window.__exportGeometry` comes from the
// spec's init script, so the live bowl and the export copy are measured by the same code.
import { renderCard } from "/src/art/export/card.ts";
import { mountExportBowl } from "/src/art/export/dom.ts";
import { inlineImages } from "/src/art/export/images.ts";
import { decodeSvg, drawSvgLayers, exportCanvas } from "/src/art/export/raster.ts";
import { bowlImageSrcs, renderBowlSvg, renderBowlSvgLayers } from "/src/art/export/svg.ts";
import w18 from "/src/dev/fixtures/w18.ts";
import { deriveBowl } from "/src/lib/derive.ts";
import { masterReplay } from "/src/motion/registry.ts";
import { buildReplay } from "/src/motion/replay.ts";
import { FrameDrawer, loadImages } from "/src/share/video/draw.ts";
import { seekFrame } from "/src/share/video/encode.ts";
import { COLOR } from "/src/styles/tokens.ts";

const FIXTURES = { w18: w18.state.bowl };

function mount(bowl) {
  return mountExportBowl(renderBowlSvg(bowl, deriveBowl(bowl), { size: 1080, images: "href" }));
}

// Alpha at a point on the food and one on the bowl's outside wall, where only the bowl's photo paints.
async function alphas(svg) {
  const img = await decodeSvg(svg);
  const c = document.createElement("canvas");
  c.width = 1000;
  c.height = 1000;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  return [ctx.getImageData(500, 420, 1, 1).data[3], ctx.getImageData(500, 750, 1, 1).data[3]];
}

// The card layouts' bowl boxes (card.ts), for comparing a card's bowl with the one-shot draw.
const BOWL_BOX = {
  story: { w: 1080, h: 1920, x: 72, y: 96, s: 936 },
  square: { w: 1080, h: 1080, x: 40, y: 200, s: 560 },
};

// Export canvases (T35c): WebKit rasterizes an SVG a few pixels apart on a GPU-backed canvas.
function surfaceCanvas(w, h) {
  const { ctx } = exportCanvas(w, h);
  ctx.fillStyle = COLOR.surface;
  ctx.fillRect(0, 0, w, h);
  return ctx;
}

// The bowl as cards drew it before T35b: the whole export SVG in one drawImage.
async function oneShotBowl(kind, bowl, imageData) {
  const b = BOWL_BOX[kind];
  const ctx = surfaceCanvas(b.w, b.h);
  const svg = renderBowlSvg(bowl, deriveBowl(bowl), { size: b.s, images: "data-uri", imageData });
  ctx.drawImage(await decodeSvg(svg), b.x, b.y, b.s, b.s);
  return ctx.getImageData(b.x, b.y, b.s, b.s).data;
}

function countDiff(a, b) {
  let n = 0;
  for (let i = 0; i < a.length; i++) if (a[i] !== b[i]) n++;
  return { length: a.length, differing: n };
}

// The share of pixels with a channel more than `STEP` of 255 off.
const STEP = 16;
function shareOff(a, b) {
  let off = 0;
  for (let i = 0; i < a.length; i += 4) {
    if ([0, 1, 2].some((c) => Math.abs(a[i + c] - b[i + c]) > STEP)) off++;
  }
  return off / (a.length / 4);
}

window.exportHarness = {
  // T70: the video's frames against the browser's own rendering of the same export copy at the same
  // moment of the replay. `null` is the end, compared with the static bowl the cards draw.
  async videoVsBrowser(bowl, times) {
    const b = BOWL_BOX.story;
    const box = { x: b.x, y: b.y, w: b.s, h: b.s };
    const imageData = await inlineImages(bowlImageSrcs(bowl));
    const { root, remove } = mountExportBowl(
      renderBowlSvg(bowl, deriveBowl(bowl), { size: 1000, images: "data-uri", imageData }),
    );
    const tl = buildReplay(root, bowl, { maxSeconds: 4, reduced: false }).pause();
    const drawer = new FrameDrawer(root, await loadImages(root));
    const serializer = new XMLSerializer();
    const out = [];
    // The encoder draws its hook frame first, so every later frame is a rewind from the end.
    seekFrame(tl, { kind: "hook" });
    for (const t of times) {
      seekFrame(tl, t === null ? { kind: "hold" } : { kind: "replay", time: t * tl.duration() });
      const ctx = surfaceCanvas(b.w, b.h);
      await drawer.draw(ctx, box);
      const frame = ctx.getImageData(b.x, b.y, b.s, b.s).data;
      let want;
      if (t === null) want = await oneShotBowl("story", bowl, imageData);
      else {
        const ref = surfaceCanvas(b.w, b.h);
        ref.drawImage(await decodeSvg(serializer.serializeToString(root)), b.x, b.y, b.s, b.s);
        want = ref.getImageData(b.x, b.y, b.s, b.s).data;
      }
      out.push({ t, off: shareOff(frame, want) });
    }
    tl.kill();
    remove();
    return out;
  },

  // T70: how far the sauce bottle's tip is from the end of the drawn line, in viewBox units, on
  // each video frame while the first drizzle is running.
  bottleGaps(bowl) {
    const { root, remove } = mount(bowl);
    const tl = buildReplay(root, bowl, { maxSeconds: 4, reduced: false }).pause();
    const line = root.querySelector('[data-layer="sauce-0"] [data-part="reveal"]');
    const tip = root.querySelector('[data-layer="sauce-0"] [data-part="tip"]');
    const length = line.getTotalLength();
    const gaps = [];
    // From the end, as the encoder rewinds after its hook frame.
    seekFrame(tl, { kind: "hook" });
    for (let time = 0; time < tl.duration(); time += 1 / 30) {
      seekFrame(tl, { kind: "replay", time });
      const drawn = parseFloat(getComputedStyle(line).strokeDasharray);
      if (!(drawn > 1 && drawn < length - 1)) continue;
      const end = line.getPointAtLength(drawn);
      const at = tip.transform.baseVal.consolidate()?.matrix ?? { e: 0, f: 0 };
      gaps.push(Math.hypot(at.e - end.x, at.f - end.y));
    }
    tl.kill();
    remove();
    return gaps;
  },

  async card(kind, bowl) {
    const t0 = performance.now();
    const blob = await renderCard(kind, bowl, deriveBowl(bowl));
    const ms = performance.now() - t0;
    const bmp = await createImageBitmap(blob);
    return { ms, type: blob.type, w: bmp.width, h: bmp.height, bytes: blob.size };
  },

  // T35b: a rendered card's bowl region against the one-shot draw of the same bowl. The card goes
  // first, so its layers decode with nothing cached by the reference.
  async cardBowlVsOneShot(kind, bowl) {
    const b = BOWL_BOX[kind];
    const blob = await renderCard(kind, bowl, deriveBowl(bowl));
    const ctx = surfaceCanvas(b.w, b.h);
    ctx.drawImage(await createImageBitmap(blob), 0, 0);
    const card = ctx.getImageData(b.x, b.y, b.s, b.s).data;
    const imageData = await inlineImages(bowlImageSrcs(bowl));
    return countDiff(card, await oneShotBowl(kind, bowl, imageData));
  },

  // T35b: the bowl drawn layer by layer against the one-shot draw, on canvases that never leave
  // the page (no PNG round trip).
  async layersVsOneShot(kind, bowl) {
    const b = BOWL_BOX[kind];
    const imageData = await inlineImages(bowlImageSrcs(bowl));
    const ctx = surfaceCanvas(b.w, b.h);
    const layers = renderBowlSvgLayers(bowl, deriveBowl(bowl), {
      size: b.s,
      images: "data-uri",
      imageData,
    });
    await drawSvgLayers(ctx, layers, { x: b.x, y: b.y, w: b.s, h: b.s });
    const stepped = ctx.getImageData(b.x, b.y, b.s, b.s).data;
    return {
      layers: layers.length,
      ...countDiff(stepped, await oneShotBowl(kind, bowl, imageData)),
    };
  },

  // T35c: each bowl layer drawn alone, several times, each on a new export canvas. Returns, per
  // layer, how many draws differ from the first anywhere; WebKit used to vary on GPU canvases.
  async layerRepeats(kind, bowl, times) {
    const b = BOWL_BOX[kind];
    const imageData = await inlineImages(bowlImageSrcs(bowl));
    const layers = renderBowlSvgLayers(bowl, deriveBowl(bowl), {
      size: b.s,
      images: "data-uri",
      imageData,
    });
    const changed = [];
    for (const svg of layers) {
      let first;
      let n = 0;
      for (let i = 0; i < times; i++) {
        const { ctx } = exportCanvas(b.s, b.s);
        ctx.drawImage(await decodeSvg(svg), 0, 0, b.s, b.s);
        const px = ctx.getImageData(0, 0, b.s, b.s).data;
        if (!first) first = px;
        else if (countDiff(first, px).differing) n++;
      }
      changed.push(n);
    }
    return changed;
  },

  async paint(bowl) {
    const derived = deriveBowl(bowl);
    const imageData = await inlineImages(bowlImageSrcs(bowl));
    const svg = (images) =>
      renderBowlSvg(bowl, derived, {
        size: 1000,
        images,
        ...(images === "data-uri" ? { imageData } : {}),
      });
    return {
      allData: Object.values(imageData).every((v) => v.startsWith("data:image/")),
      inlined: await alphas(svg("data-uri")),
      linked: await alphas(svg("href")),
    };
  },

  replay(bowl) {
    const { root, remove } = mount(bowl);
    const read = () => window.__exportGeometry(root);
    const before = read();
    const tl = masterReplay(root, bowl, { maxSeconds: 4, reduced: false });
    tl.progress(0.3);
    const mid = read();
    tl.progress(1);
    const after = read();
    remove();
    return { before, mid, after, seconds: tl.duration() };
  },

  fixtureGeometry(id) {
    const { root } = mount(FIXTURES[id]);
    return window.__exportGeometry(root);
  },
};
window.exportHarnessReady = true;
