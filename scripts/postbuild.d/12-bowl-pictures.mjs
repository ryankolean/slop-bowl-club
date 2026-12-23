// @ts-check
// The 12 house bowls as pictures (T71): dist/bowls/<slug>.webp on a clear ground, for the landing's
// popular bowls and the recipe pages. The same export SVG the share cards use, rasterized in Node.
// One size serves both: the recipe page shows it at up to 288 CSS px, so this is its 2x.
import { mkdirSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import encodeWebp, { init as initWebp } from "@jsquash/webp/encode.js";
import { Resvg } from "@resvg/resvg-js";
import { runnerImport } from "vite";
import { inlineImages } from "../render/images.mjs";
import { initCodec } from "../render/wasm.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
/** PICTURE_PX in src/components/MyBowls/BowlPicture.tsx; bowl-pictures-postbuild.test.ts compares them. */
const SIZE = 576;
const MAX_BYTES = 40_000;
/** Tried in order until the file fits. */
const QUALITIES = [80, 72, 64, 56, 48];

const { values } = parseArgs({
  options: {
    dist: { type: "string", default: fileURLToPath(new URL("../../dist/", import.meta.url)) },
  },
});
const out = join(String(values.dist), "bowls");

/**
 * Loads a TypeScript module of the app through Vite, as ../render/load.mjs does.
 * @template T @param {string} path @returns {Promise<T>}
 */
async function load(path) {
  const { module } = await runnerImport(join(ROOT, path), {
    root: ROOT,
    configFile: false,
    logLevel: "error",
  });
  return /** @type {T} */ (module);
}

/** @type {typeof import("../../src/data/index.ts")} */
const { ARCHETYPES } = await load("src/data/index.ts");
/** @type {typeof import("../../src/lib/derive.ts")} */
const { deriveBowl } = await load("src/lib/derive.ts");
/** @type {typeof import("../../src/art/export/svg.ts")} */
const { bowlImageSrcs, renderBowlSvg } = await load("src/art/export/svg.ts");

/**
 * resvg's pixels carry color already multiplied by alpha; WebP wants it plain, or every soft edge
 * and shadow turns dark.
 * @param {Uint8Array} px
 */
function unmultiply(px) {
  const rgba = new Uint8ClampedArray(px);
  for (let i = 0; i < rgba.length; i += 4) {
    const a = rgba[i + 3] ?? 0;
    if (a === 0 || a === 255) continue;
    for (let c = i; c < i + 3; c++) rgba[c] = ((rgba[c] ?? 0) * 255) / a;
  }
  return rgba;
}

await initCodec(async (module) => {
  await initWebp(module);
}, "@jsquash/webp/codec/enc/webp_enc_simd.wasm");
mkdirSync(out, { recursive: true });
let largest = 0;
for (const { slug, bowl } of ARCHETYPES) {
  const imageData = await inlineImages(bowlImageSrcs(bowl));
  const svg = renderBowlSvg(bowl, deriveBowl(bowl), { size: SIZE, images: "data-uri", imageData });
  const { width, height, pixels } = new Resvg(svg).render();
  const image = { data: unmultiply(pixels), width, height, colorSpace: "srgb" };
  /** @type {Uint8Array | undefined} */
  let file;
  for (const quality of QUALITIES) {
    file = new Uint8Array(await encodeWebp(image, { quality, method: 6 }));
    if (file.byteLength < MAX_BYTES) break;
  }
  if (!file || file.byteLength >= MAX_BYTES) {
    throw new Error(`bowl-pictures: ${slug} is still over ${String(MAX_BYTES)} bytes`);
  }
  largest = Math.max(largest, file.byteLength);
  writeFileSync(join(out, `${slug}.webp`), file);
}
console.log(
  `bowl-pictures: wrote ${String(ARCHETYPES.length)} pictures (largest ${String(largest)} bytes)`,
);
