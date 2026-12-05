// SVG to pixels (spec: Sharing > Export render): wrap the serialized SVG in a Blob URL, decode it
// as an image, then draw it onto a canvas. The SVG must be self-contained (data-URI photos).
// Browsers rasterize SVG images only on the main thread (a worker has no SVG decoder), so a card's
// bowl is drawn in layers across tasks rather than moved off the thread.

/** Decode an SVG string into an image element, ready for `drawImage`. */
export async function decodeSvg(svg: string): Promise<HTMLImageElement> {
  const url = URL.createObjectURL(new Blob([svg], { type: "image/svg+xml" }));
  try {
    const img = new Image();
    img.src = url;
    await img.decode();
    return img;
  } finally {
    URL.revokeObjectURL(url);
  }
}

/**
 * A canvas for export pixels, with its 2D context. `willReadFrequently` keeps it in memory, not on
 * the GPU (T35c): WebKit backs some canvases with the GPU and some not, depending on what else is
 * alive, and the two rasterize the same SVG a few pixels apart, so a card's pixels changed from one
 * draw to the next. Chromium's card pixels are the same either way (same pixel hash before and after).
 */
export function exportCanvas(
  w: number,
  h: number,
): { canvas: HTMLCanvasElement; ctx: CanvasRenderingContext2D } {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext("2d", { willReadFrequently: true });
  if (!ctx) throw new Error("exportCanvas: no 2D canvas");
  return { canvas, ctx };
}

/** A macrotask turn, so the browser can paint a frame between two steps of a card. */
export function nextTask(): Promise<void> {
  return new Promise((resolve) => {
    setTimeout(resolve, 0);
  });
}

/**
 * Draw an SVG split into layers (renderBowlSvgLayers) into a box on a canvas, one layer per task
 * (T35b). Rasterizing the whole bowl in one `drawImage` decodes every photo in a single long frame;
 * drawing the standalone layers in stacking order onto the same canvas gives the same pixels, with
 * the work spread over several short tasks.
 */
export async function drawSvgLayers(
  ctx: CanvasRenderingContext2D,
  layers: readonly string[],
  box: { x: number; y: number; w: number; h: number },
  pause: () => Promise<void> = nextTask,
): Promise<void> {
  for (const svg of layers) {
    const img = await decodeSvg(svg);
    ctx.drawImage(img, box.x, box.y, box.w, box.h);
    await pause();
  }
}

export function canvasBlob(
  canvas: HTMLCanvasElement,
  type: "image/png" | "image/jpeg",
  quality?: number,
): Promise<Blob> {
  return new Promise((resolve, reject) => {
    canvas.toBlob(
      (blob) => {
        if (blob) resolve(blob);
        else reject(new Error("canvasBlob: encoding failed"));
      },
      type,
      quality,
    );
  });
}
