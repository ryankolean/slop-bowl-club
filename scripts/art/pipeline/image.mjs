// Not @ts-check: noUncheckedIndexedAccess would put a non-null assertion on every pixel read.
// RGBA images in plain Node for the art pipeline. PNG comes from node:zlib and WebP from the
// @jsquash/webp codec the render scripts already use, so the pipeline adds no dependency and no
// native binary.
import { readFileSync } from "node:fs";
import { deflateSync, inflateSync } from "node:zlib";
import decodeWebpRaw, { init as initWebpDecode } from "@jsquash/webp/decode.js";
import encodeWebpRaw, { init as initWebpEncode } from "@jsquash/webp/encode.js";
import { initCodec } from "../../render/wasm.mjs";

/** @typedef {{ w: number, h: number, data: Uint8ClampedArray }} Image RGBA, 8 bits a channel */

/** @param {number} w @param {number} h @returns {Image} */
export function blank(w, h) {
  return { w, h, data: new Uint8ClampedArray(w * h * 4) };
}

/** @param {Uint8Array} buf @returns {Image} */
export function decodePng(buf) {
  const sig = [137, 80, 78, 71, 13, 10, 26, 10];
  if (!sig.every((b, i) => buf[i] === b)) throw new Error("not a PNG file");
  const view = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  let w = 0;
  let h = 0;
  let channels = 0;
  /** @type {Uint8Array[]} */
  const idat = [];
  for (let at = 8; at < buf.length;) {
    const len = view.getUint32(at);
    const type = String.fromCharCode(...buf.subarray(at + 4, at + 8));
    const body = buf.subarray(at + 8, at + 8 + len);
    if (type === "IHDR") {
      const bodyView = new DataView(body.buffer, body.byteOffset, body.byteLength);
      w = bodyView.getUint32(0);
      h = bodyView.getUint32(4);
      const [depth, color, , , interlace] = body.subarray(8, 13);
      channels = { 0: 1, 2: 3, 4: 2, 6: 4 }[/** @type {0 | 2 | 4 | 6} */ (color)] ?? 0;
      if (depth !== 8 || channels === 0 || interlace !== 0)
        throw new Error(`unsupported PNG: depth ${depth}, color ${color}, interlace ${interlace}`);
    } else if (type === "IDAT") idat.push(body);
    else if (type === "IEND") break;
    at += 12 + len;
  }
  const raw = inflateSync(Buffer.concat(idat));
  const stride = w * channels;
  const px = new Uint8Array(h * stride);
  for (let y = 0; y < h; y++) {
    const filter = raw[y * (stride + 1)];
    const line = raw.subarray(y * (stride + 1) + 1, (y + 1) * (stride + 1));
    for (let x = 0; x < stride; x++) {
      const a = x >= channels ? px[y * stride + x - channels] : 0;
      const b = y > 0 ? px[(y - 1) * stride + x] : 0;
      const c = x >= channels && y > 0 ? px[(y - 1) * stride + x - channels] : 0;
      const v = line[x];
      let out;
      if (filter === 0) out = v;
      else if (filter === 1) out = v + a;
      else if (filter === 2) out = v + b;
      else if (filter === 3) out = v + ((a + b) >> 1);
      else if (filter === 4) {
        const p = a + b - c;
        const pa = Math.abs(p - a);
        const pb = Math.abs(p - b);
        const pc = Math.abs(p - c);
        out = v + (pa <= pb && pa <= pc ? a : pb <= pc ? b : c);
      } else throw new Error(`bad PNG filter ${filter}`);
      px[y * stride + x] = out & 255;
    }
  }
  const img = blank(w, h);
  for (let i = 0; i < w * h; i++) {
    const s = i * channels;
    const gray = channels < 3;
    img.data[i * 4] = px[s];
    img.data[i * 4 + 1] = gray ? px[s] : px[s + 1];
    img.data[i * 4 + 2] = gray ? px[s] : px[s + 2];
    img.data[i * 4 + 3] = channels === 4 ? px[s + 3] : channels === 2 ? px[s + 1] : 255;
  }
  return img;
}

const CRC = new Int32Array(256).map((_, n) => {
  let c = n;
  for (let k = 0; k < 8; k++) c = c & 1 ? 0xedb88320 ^ (c >>> 1) : c >>> 1;
  return c;
});
/** @param {Uint8Array} bytes */
function crc32(bytes) {
  let c = -1;
  for (const b of bytes) c = CRC[(c ^ b) & 255] ^ (c >>> 8);
  return (c ^ -1) >>> 0;
}

/** RGBA PNG, filter 0. Used by tests to stage originals. @param {Image} img */
export function encodePng(img) {
  /** @param {string} type @param {Uint8Array} body */
  const chunk = (type, body) => {
    const out = Buffer.alloc(12 + body.length);
    out.writeUInt32BE(body.length, 0);
    out.write(type, 4, "ascii");
    out.set(body, 8);
    out.writeUInt32BE(crc32(out.subarray(4, 8 + body.length)), 8 + body.length);
    return out;
  };
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(img.w, 0);
  ihdr.writeUInt32BE(img.h, 4);
  ihdr.set([8, 6, 0, 0, 0], 8);
  const raw = Buffer.alloc(img.h * (img.w * 4 + 1));
  for (let y = 0; y < img.h; y++)
    raw.set(img.data.subarray(y * img.w * 4, (y + 1) * img.w * 4), y * (img.w * 4 + 1) + 1);
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    chunk("IHDR", ihdr),
    chunk("IDAT", deflateSync(raw)),
    chunk("IEND", new Uint8Array(0)),
  ]);
}

/** @type {Promise<void> | undefined} */
let decodeReady;
/** @type {Promise<void> | undefined} */
let encodeReady;

/** @param {Uint8Array} buf @returns {Promise<Image>} */
export async function decodeWebp(buf) {
  decodeReady ??= initCodec(initWebpDecode, "@jsquash/webp/codec/dec/webp_dec.wasm");
  await decodeReady;
  // A Node Buffer's .buffer can be a shared pool with other data around it: copy to its own.
  const d = await decodeWebpRaw(/** @type {ArrayBuffer} */ (Uint8Array.from(buf).buffer));
  return { w: d.width, h: d.height, data: new Uint8ClampedArray(d.data) };
}

/** @param {Image} img @param {number} quality @returns {Promise<Uint8Array>} */
export async function encodeWebp(img, quality) {
  // Node always has WASM SIMD, and the codec's init picks its SIMD build to match.
  encodeReady ??= initCodec(initWebpEncode, "@jsquash/webp/codec/enc/webp_enc_simd.wasm");
  await encodeReady;
  const opaque = img.data.every((v, i) => i % 4 !== 3 || v === 255);
  const out = await encodeWebpRaw(
    /** @type {ImageData} */ ({ data: img.data, width: img.w, height: img.h, colorSpace: "srgb" }),
    // method 6 is libwebp's slowest and smallest; `exact` off lets it drop color under alpha 0.
    { quality, method: 6, alpha_quality: opaque ? 100 : 90, exact: 0 },
  );
  return new Uint8Array(out);
}

/** @param {string} path @returns {Promise<Image>} */
export async function readImage(path) {
  const buf = readFileSync(path);
  return path.endsWith(".webp") ? decodeWebp(buf) : decodePng(buf);
}

/** @param {Image} img @param {[number, number, number, number]} box left, top, right, bottom */
export function crop(img, [l, t, r, b]) {
  const right = Math.min(r, img.w);
  const bottom = Math.min(b, img.h);
  const out = blank(right - l, bottom - t);
  for (let y = 0; y < out.h; y++)
    out.data.set(
      img.data.subarray(((t + y) * img.w + l) * 4, ((t + y) * img.w + right) * 4),
      y * out.w * 4,
    );
  return out;
}

/** The bounding box of pixels with alpha above 0, or null if none. @param {Image} img */
export function alphaBox(img) {
  let l = img.w;
  let t = img.h;
  let r = -1;
  let b = -1;
  for (let y = 0; y < img.h; y++)
    for (let x = 0; x < img.w; x++)
      if (img.data[(y * img.w + x) * 4 + 3] > 0) {
        l = Math.min(l, x);
        r = Math.max(r, x);
        t = Math.min(t, y);
        b = Math.max(b, y);
      }
  return r < 0 ? null : /** @type {[number, number, number, number]} */ ([l, t, r + 1, b + 1]);
}

/**
 * Crops to the visible pixels plus a transparent margin.
 * @param {Image} img @param {number} pad
 */
export function trim(img, pad = 8) {
  const box = alphaBox(img);
  if (!box) throw new Error("nothing left after cutout");
  const inner = crop(img, box);
  const out = blank(inner.w + 2 * pad, inner.h + 2 * pad);
  composite(out, inner, pad, pad);
  return out;
}

// A row counts as solid from this alpha on. The pipeline cuts at the higher one, so encoding and the
// 1x twin's averaged rows still pass the lower one in art:lint.
export const SOLID = { cut: 200, lint: 128 };

/** The most opaque pixel of the last row, 0 to 255. @param {Image} img */
export function lastRowAlpha(img) {
  let most = 0;
  for (let x = 0; x < img.w; x++)
    most = Math.max(most, img.data[((img.h - 1) * img.w + x) * 4 + 3] ?? 0);
  return most;
}

/**
 * Cuts clear and faint rows off the bottom, so the last row is the line the art rests on. It runs
 * after the final resize, whose filter leaves a faint row of its own.
 * @param {Image} img @returns {Image}
 */
export function rest(img) {
  let out = img;
  while (out.h > 1 && lastRowAlpha(out) < SOLID.cut) out = crop(out, [0, 0, out.w, out.h - 1]);
  return out;
}

/** @param {number} x */
function lanczos3(x) {
  if (x === 0) return 1;
  if (x <= -3 || x >= 3) return 0;
  const px = Math.PI * x;
  return (3 * Math.sin(px) * Math.sin(px / 3)) / (px * px);
}

/**
 * Lanczos-3 resample on premultiplied alpha (so a cutout's edge never picks up the dropped
 * ground color), one axis at a time.
 * @param {Image} img @param {number} w @param {number} h @returns {Image}
 */
export function resize(img, w, h) {
  if (w === img.w && h === img.h) return { w, h, data: img.data.slice() };
  const src = new Float64Array(img.w * img.h * 4);
  for (let i = 0; i < img.w * img.h; i++) {
    const a = img.data[i * 4 + 3] / 255;
    src[i * 4] = img.data[i * 4] * a;
    src[i * 4 + 1] = img.data[i * 4 + 1] * a;
    src[i * 4 + 2] = img.data[i * 4 + 2] * a;
    src[i * 4 + 3] = img.data[i * 4 + 3];
  }
  const tmp = pass(src, img.w, img.h, w, true);
  const dst = pass(tmp, w, img.h, h, false);
  const out = blank(w, h);
  for (let i = 0; i < w * h; i++) {
    const a = Math.min(255, Math.max(0, dst[i * 4 + 3]));
    const k = a > 0 ? 255 / a : 0;
    out.data[i * 4] = Math.round(dst[i * 4] * k);
    out.data[i * 4 + 1] = Math.round(dst[i * 4 + 1] * k);
    out.data[i * 4 + 2] = Math.round(dst[i * 4 + 2] * k);
    out.data[i * 4 + 3] = Math.round(a);
  }
  return out;
}

/** @param {Float64Array} src @param {number} sw @param {number} sh @param {number} n @param {boolean} horizontal */
function pass(src, sw, sh, n, horizontal) {
  const srcLen = horizontal ? sw : sh;
  const lines = horizontal ? sh : sw;
  const outW = horizontal ? n : sw;
  const out = new Float64Array(outW * (horizontal ? sh : n) * 4);
  const scale = srcLen / n;
  const support = 3 * Math.max(scale, 1);
  for (let o = 0; o < n; o++) {
    const center = (o + 0.5) * scale;
    const lo = Math.max(0, Math.floor(center - support));
    const hi = Math.min(srcLen - 1, Math.ceil(center + support));
    /** @type {number[]} */
    const weights = [];
    let sum = 0;
    for (let s = lo; s <= hi; s++) {
      const wgt = lanczos3((s + 0.5 - center) / Math.max(scale, 1));
      weights.push(wgt);
      sum += wgt;
    }
    for (let line = 0; line < lines; line++) {
      let r = 0;
      let g = 0;
      let b = 0;
      let a = 0;
      for (let s = lo; s <= hi; s++) {
        const wgt = weights[s - lo] / sum;
        const i = (horizontal ? line * sw + s : s * sw + line) * 4;
        r += src[i] * wgt;
        g += src[i + 1] * wgt;
        b += src[i + 2] * wgt;
        a += src[i + 3] * wgt;
      }
      const j = (horizontal ? line * outW + o : o * outW + line) * 4;
      out[j] = r;
      out[j + 1] = g;
      out[j + 2] = b;
      out[j + 3] = a;
    }
  }
  return out;
}

/** Scales down (never up) so the long edge is at most `side`. @param {Image} img @param {number} side */
export function fit(img, side) {
  const k = Math.min(1, side / Math.max(img.w, img.h));
  return resize(img, Math.max(1, Math.round(img.w * k)), Math.max(1, Math.round(img.h * k)));
}

/** Source-over, in place. @param {Image} dst @param {Image} src @param {number} ox @param {number} oy */
export function composite(dst, src, ox, oy) {
  for (let y = 0; y < src.h; y++) {
    const dy = y + oy;
    if (dy < 0 || dy >= dst.h) continue;
    for (let x = 0; x < src.w; x++) {
      const dx = x + ox;
      if (dx < 0 || dx >= dst.w) continue;
      const s = (y * src.w + x) * 4;
      const d = (dy * dst.w + dx) * 4;
      const sa = src.data[s + 3] / 255;
      const da = dst.data[d + 3] / 255;
      const oa = sa + da * (1 - sa);
      for (let c = 0; c < 3; c++)
        dst.data[d + c] =
          oa > 0 ? Math.round((src.data[s + c] * sa + dst.data[d + c] * da * (1 - sa)) / oa) : 0;
      dst.data[d + 3] = Math.round(oa * 255);
    }
  }
}

/** Mean color of pixels at least half opaque, as #rrggbb. @param {Image} img */
export function dominant(img) {
  let r = 0;
  let g = 0;
  let b = 0;
  let n = 0;
  for (let i = 0; i < img.w * img.h; i++)
    if (img.data[i * 4 + 3] >= 128) {
      r += img.data[i * 4];
      g += img.data[i * 4 + 1];
      b += img.data[i * 4 + 2];
      n += 1;
    }
  const hex = (/** @type {number} */ v) =>
    Math.round(v / Math.max(n, 1))
      .toString(16)
      .padStart(2, "0");
  return `#${hex(r)}${hex(g)}${hex(b)}`;
}
