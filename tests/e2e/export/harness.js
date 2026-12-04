/* global window, document, createImageBitmap */
// T35 export harness: runs in the browser on export-render.spec.ts's own Vite dev server and
// exposes the export render to the spec as plain data. `window.__exportGeometry` comes from the
// spec's init script, so the live bowl and the export copy are measured by the same code.
import { renderCard } from "/src/art/export/card.ts";
import { mountExportBowl } from "/src/art/export/dom.ts";
import { inlineImages } from "/src/art/export/images.ts";
import { decodeSvg } from "/src/art/export/raster.ts";
import { bowlImageSrcs, renderBowlSvg } from "/src/art/export/svg.ts";
import w18 from "/src/dev/fixtures/w18.ts";
import { deriveBowl } from "/src/lib/derive.ts";
import { masterReplay } from "/src/motion/registry.ts";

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

window.exportHarness = {
  async card(kind, bowl) {
    const t0 = performance.now();
    const blob = await renderCard(kind, bowl, deriveBowl(bowl));
    const ms = performance.now() - t0;
    const bmp = await createImageBitmap(blob);
    return { ms, type: blob.type, w: bmp.width, h: bmp.height, bytes: blob.size };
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
