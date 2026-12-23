// @ts-check
// The 12 house bowls as pictures (T71) on a clear ground: dist/bowls/<slug>.webp for the recipe
// pages and <slug>-small.webp for the landing's popular bowls. The same export SVG the share cards use, rasterized in Node.
// The recipe page shows its picture at up to 288 CSS px (2x here), the landing at up to 99 (3x).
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
/** PICTURE_PX and SMALL_PX in src/components/MyBowls/BowlPicture.tsx; bowl-pictures-postbuild.test.ts compares them. */
const PICTURES = [
  { suffix: "", size: 576, maxBytes: 40_000 },
  { suffix: "-small", size: 300, maxBytes: 16_000 },
];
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
  for (const { suffix, size, maxBytes } of PICTURES) {
    const svg = renderBowlSvg(bowl, deriveBowl(bowl), { size, images: "data-uri", imageData });
    const { width, height, pixels } = new Resvg(svg).render();
    const image = { data: unmultiply(pixels), width, height, colorSpace: "srgb" };
    /** @type {Uint8Array | undefined} */
    let file;
    for (const quality of QUALITIES) {
      file = new Uint8Array(await encodeWebp(image, { quality, method: 6 }));
      if (file.byteLength < maxBytes) break;
    }
    if (!file || file.byteLength >= maxBytes) {
      throw new Error(`bowl-pictures: ${slug}${suffix} is still over ${String(maxBytes)} bytes`);
    }
    largest = Math.max(largest, file.byteLength);
    writeFileSync(join(out, `${slug}${suffix}.webp`), file);
  }
}
console.log(
  `bowl-pictures: wrote ${String(ARCHETYPES.length * PICTURES.length)} pictures (largest ${String(largest)} bytes)`,
);
