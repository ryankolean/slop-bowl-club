// RGBA canvas pixels to BT.709 limited-range ("tv") I420, the format ffprobe reports as yuv420p.
// A canvas handed straight to VideoEncoder comes out full range (yuvj420p) in both engines, which
// fails the upload check (T20 spike). Pure, so it runs in tests and could move to a Worker.

/** Bytes of one I420 frame. Width and height must be even. */
export function i420Size(w: number, h: number): number {
  return (w * h * 3) / 2;
}

export function rgbaToI420(rgba: Uint8ClampedArray, w: number, h: number, out: Uint8Array): void {
  const uOff = w * h;
  const vOff = uOff + (w * h) / 4;
  for (let i = 0, p = 0; i < w * h; i++, p += 4) {
    const r = rgba[p] ?? 0;
    const g = rgba[p + 1] ?? 0;
    const b = rgba[p + 2] ?? 0;
    out[i] = ((47 * r + 157 * g + 16 * b + 128) >> 8) + 16;
  }
  const half = w / 2;
  for (let y = 0; y < h; y += 2) {
    for (let x = 0; x < w; x += 2) {
      const a = (y * w + x) * 4;
      const c = a + w * 4;
      const r = ((rgba[a] ?? 0) + (rgba[a + 4] ?? 0) + (rgba[c] ?? 0) + (rgba[c + 4] ?? 0)) >> 2;
      const g =
        ((rgba[a + 1] ?? 0) + (rgba[a + 5] ?? 0) + (rgba[c + 1] ?? 0) + (rgba[c + 5] ?? 0)) >> 2;
      const b =
        ((rgba[a + 2] ?? 0) + (rgba[a + 6] ?? 0) + (rgba[c + 2] ?? 0) + (rgba[c + 6] ?? 0)) >> 2;
      const k = (y / 2) * half + x / 2;
      out[uOff + k] = ((-26 * r - 86 * g + 112 * b + 128) >> 8) + 128;
      out[vOff + k] = ((112 * r - 102 * g - 10 * b + 128) >> 8) + 128;
    }
  }
}
