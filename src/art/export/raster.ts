// SVG to pixels (spec: Sharing > Export render): wrap the serialized SVG in a Blob URL, decode it
// as an image, then draw it onto a canvas. The SVG must be self-contained (data-URI photos).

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

/** Draw an SVG string into a box on a canvas. */
export async function drawSvg(
  ctx: CanvasRenderingContext2D,
  svg: string,
  box: { x: number; y: number; w: number; h: number },
): Promise<void> {
  const img = await decodeSvg(svg);
  ctx.drawImage(img, box.x, box.y, box.w, box.h);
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
