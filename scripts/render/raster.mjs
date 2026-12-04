// @ts-check
// SVG to pixels in Node: resvg rasterizes, @jsquash/jpeg (mozjpeg) encodes the link previews.
// Spec, Upload guards: JPEG at about quality 80, at most 200 KB; a render over the cap is
// re-encoded at a lower quality, and one that never fits is an error the build must surface.
import encodeJpeg, { init as initJpeg } from "@jsquash/jpeg/encode.js";
import { Resvg } from "@resvg/resvg-js";
import { FONT_OPTIONS } from "./text.mjs";
import { initCodec } from "./wasm.mjs";

/** Qualities tried in order: the spec's 80, then lower ones while the file is over the cap. */
const QUALITIES = [80, 70, 60, 50];

/** @type {Promise<void> | undefined} */
let jpegReady;
function jpeg() {
  jpegReady ??= initCodec(initJpeg, "@jsquash/jpeg/codec/enc/mozjpeg_enc.wasm");
  return jpegReady;
}

/** @param {string} svg */
function render(svg) {
  return new Resvg(svg, { font: FONT_OPTIONS }).render();
}

/** @param {string} svg @returns {Uint8Array} */
export function svgToPng(svg) {
  return new Uint8Array(render(svg).asPng());
}

/**
 * @param {string} svg @param {{ maxBytes: number }} opts
 * @returns {Promise<Uint8Array>}
 */
export async function svgToJpeg(svg, opts) {
  await jpeg();
  const img = render(svg);
  const data = new Uint8ClampedArray(img.pixels);
  const pixels = { data, width: img.width, height: img.height, colorSpace: "srgb" };
  let size = 0;
  for (const quality of QUALITIES) {
    const out = new Uint8Array(await encodeJpeg(pixels, { quality }));
    if (out.byteLength <= opts.maxBytes) return out;
    size = out.byteLength;
  }
  throw new Error(
    `render: JPEG still ${String(size)} bytes at quality ${String(QUALITIES.at(-1))}`,
  );
}
