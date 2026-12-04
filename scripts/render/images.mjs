// @ts-check
// Photos for the Node renders as data URIs (spec: "Archetype images are seeded", photos inlined
// the same as the browser export). The manifest's `Img.src` is a Vite dev URL such as
// `/src/art/placeholders/bowl.webp?no-inline`, so it maps straight back to a file in the repo.
// resvg cannot decode WebP, so a WebP is decoded with @jsquash/webp and re-encoded as PNG.
import { readFile } from "node:fs/promises";
import { extname, join, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";
import { crc32, deflateSync } from "node:zlib";
import decodeWebp, { init as initWebp } from "@jsquash/webp/decode.js";
import { initCodec } from "./wasm.mjs";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));
const SRC = join(ROOT, "src");

/** @type {Promise<void> | undefined} */
let webpReady;
function webp() {
  webpReady ??= initCodec(initWebp, "@jsquash/webp/codec/dec/webp_dec.wasm");
  return webpReady;
}

/** @param {string} type @param {Uint8Array} data */
function chunk(type, data) {
  const out = Buffer.alloc(12 + data.length);
  out.writeUInt32BE(data.length, 0);
  out.write(type, 4, "latin1");
  out.set(data, 8);
  out.writeUInt32BE(crc32(out.subarray(4, 8 + data.length)), 8 + data.length);
  return out;
}

/**
 * RGBA pixels as a PNG (8-bit, colour type 6, no row filter): enough for resvg to read, and the
 * zlib pass keeps it small.
 * @param {Uint8Array | Uint8ClampedArray} rgba @param {number} w @param {number} h
 */
export function encodePng(rgba, w, h) {
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0);
  ihdr.writeUInt32BE(h, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const stride = w * 4;
  const raw = Buffer.alloc((stride + 1) * h);
  for (let y = 0; y < h; y++)
    raw.set(rgba.subarray(y * stride, (y + 1) * stride), y * (stride + 1) + 1);
  return new Uint8Array(
    Buffer.concat([
      Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]),
      chunk("IHDR", ihdr),
      chunk("IDAT", deflateSync(raw)),
      chunk("IEND", new Uint8Array(0)),
    ]),
  );
}

/** The repo file behind a manifest src, refusing anything outside `src/`. @param {string} src */
function fileOf(src) {
  const path = resolve(ROOT, `.${decodeURIComponent(src.split("?")[0] ?? "")}`);
  if (!path.startsWith(SRC + sep)) throw new Error(`render: not an art file: ${src}`);
  return path;
}

/** @type {Record<string, string>} */
const MIME = {
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".svg": "image/svg+xml",
};

/** @param {string} src @returns {Promise<string>} */
async function load(src) {
  const path = fileOf(src);
  const bytes = await readFile(path);
  const ext = extname(path).toLowerCase();
  if (ext === ".webp") {
    await webp();
    const img = await decodeWebp(new Uint8Array(bytes).buffer);
    const png = encodePng(img.data, img.width, img.height);
    return `data:image/png;base64,${Buffer.from(png).toString("base64")}`;
  }
  const mime = MIME[ext];
  if (!mime) throw new Error(`render: unsupported image type: ${src}`);
  return `data:${mime};base64,${bytes.toString("base64")}`;
}

/** @type {Map<string, Promise<string>>} */
const cache = new Map();

/**
 * Data URIs keyed by `src`, ready for renderBowlSvg's `imageData`.
 * @param {readonly string[]} srcs @returns {Promise<Record<string, string>>}
 */
export async function inlineImages(srcs) {
  const entries = await Promise.all(
    srcs.map(async (src) => {
      if (src.startsWith("data:")) return [src, src];
      let p = cache.get(src);
      if (!p) {
        p = load(src);
        cache.set(src, p);
      }
      return [src, await p];
    }),
  );
  return Object.fromEntries(entries);
}
