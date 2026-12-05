/* global window, document, createImageBitmap */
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
import { COLOR } from "/src/styles/tokens.ts";

const FIXTURES = { w18: w18.state.bowl };

function mount(bowl) {
  return mountExportBowl(renderBowlSvg(bowl, deriveBowl(bowl), { size: 1080, images: "href" }));
}

// Alpha at a point on the rice in the floor and one on the linen in the corner.
async function alphas(svg) {
  const img = await decodeSvg(svg);
  const c = document.createElement("canvas");
  c.width = 1000;
  c.height = 1000;
  const ctx = c.getContext("2d");
  ctx.drawImage(img, 0, 0);
  return [ctx.getImageData(500, 420, 1, 1).data[3], ctx.getImageData(10, 10, 1, 1).data[3]];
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

window.exportHarness = {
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

// T35C-DIAG (scratch, removed before merge)
function diffInfo(a, b, side) {
  let n = 0;
  let max = 0;
  let x0 = 1e9;
  let y0 = 1e9;
  let x1 = -1;
  let y1 = -1;
  for (let i = 0; i < a.length; i++) {
    const d = Math.abs(a[i] - b[i]);
    if (!d) continue;
    n++;
    if (d > max) max = d;
    const p = i >> 2;
    const x = p % side;
    const y = (p / side) | 0;
    if (x < x0) x0 = x;
    if (y < y0) y0 = y;
    if (x > x1) x1 = x;
    if (y > y1) y1 = y;
  }
  return n ? `${n}/max${max}/box${x0},${y0}-${x1},${y1}` : "0";
}
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
function xf(svg, mode) {
  return mode === "Q"
    ? svg.replaceAll("<image ", '<image image-rendering="optimizeQuality" ')
    : svg;
}
async function draw(ctx, svg, b, mode) {
  if (mode === "W") await sleep(700);
  ctx.drawImage(await decodeSvg(xf(svg, mode)), b.x, b.y, b.s, b.s);
}
window.exportHarness.diag = async (kind, bowl, order, mode) => {
  const b = BOWL_BOX[kind];
  const imageData = await inlineImages(bowlImageSrcs(bowl));
  const derived = deriveBowl(bowl);
  const opts = { size: b.s, images: "data-uri", imageData };
  const layers = renderBowlSvgLayers(bowl, derived, opts);
  const whole = renderBowlSvg(bowl, derived, opts);
  const runs = [];
  const iters = mode === "W" ? 2 : 8;
  for (let i = 0; i < iters; i++) {
    for (const o of order) {
      const c0 = document.createElement("canvas");
      c0.width = b.w;
      c0.height = b.h;
      const ctx = c0.getContext("2d", mode === "C" ? { willReadFrequently: true } : {});
      ctx.fillStyle = COLOR.surface;
      ctx.fillRect(0, 0, b.w, b.h);
      if (o === "L") {
        for (const l of layers) {
          await draw(ctx, l, b, mode);
          await sleep(0);
        }
      } else await draw(ctx, whole, b, mode);
      runs.push([`${o}${i}`, ctx.getImageData(b.x, b.y, b.s, b.s).data]);
    }
  }
  const ref = runs[0][1];
  const out = runs.map(([name, px]) => `${name}:${diffInfo(ref, px, b.s)}`);
  const per = [];
  const box = { x: 0, y: 0, s: b.s };
  for (let li = 0; li < layers.length; li++) {
    const shots = [];
    for (let k = 0; k < (mode === "W" ? 2 : 10); k++) {
      const c = document.createElement("canvas");
      c.width = b.s;
      c.height = b.s;
      const x = c.getContext("2d", mode === "C" ? { willReadFrequently: true } : {});
      await draw(x, layers[li], box, mode);
      shots.push(x.getImageData(0, 0, b.s, b.s).data);
    }
    const ds = shots.slice(1).map((s) => diffInfo(shots[0], s, b.s));
    if (ds.some((d) => d !== "0")) per.push(`L${li}:${ds.join("|")}`);
  }
  return { kind, mode, order: order.join(""), runs: out.join(" "), per: per.join(" ") };
};
window.exportHarness.cardHash = async (kind, bowl) => {
  const blob = await renderCard(kind, bowl, deriveBowl(bowl));
  const bmp = await createImageBitmap(blob);
  const c = document.createElement("canvas");
  c.width = bmp.width;
  c.height = bmp.height;
  const x = c.getContext("2d", { willReadFrequently: true });
  x.drawImage(bmp, 0, 0);
  const d = x.getImageData(0, 0, c.width, c.height).data;
  let h = 2166136261;
  for (let i = 0; i < d.length; i++) h = Math.imul(h ^ d[i], 16777619);
  return `${kind}:${(h >>> 0).toString(16)}:${blob.size}`;
};
window.exportHarnessReady = true;
