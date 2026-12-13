// One video frame of the bowl, drawn from the hidden export copy (spec: Export render; Video export).
// Rasterizing the whole export SVG every frame is 2.6x too slow on a phone (T20 spike), so the photo
// layers (surface, bowl, bases, topping spots) are drawn straight onto the canvas from decoded images, at
// the transforms and opacities GSAP has just written into the copy. Only the vector layers (sauces,
// steam) go through SVG rasterizing, and only when they changed since the last frame. The motion is
// still defined once: both paths read the same seeked timeline.
import { decodeSvg } from "../../art/export/raster.ts";

export type Box = { x: number; y: number; w: number; h: number };

const VIEW = 1000;
const SVG_NS = "http://www.w3.org/2000/svg";
const VECTOR = /^(sauce-\d+|steam)$/;

/** Decode every image the copy references, keyed by its `href` (data URIs in export mode). */
export async function loadImages(root: SVGSVGElement): Promise<Map<string, HTMLImageElement>> {
  const hrefs = new Set<string>();
  for (const el of root.querySelectorAll("image")) {
    const href = el.getAttribute("href");
    if (href) hrefs.add(href);
  }
  const entries = await Promise.all(
    [...hrefs].map(async (href) => {
      const img = new Image();
      img.src = href;
      await img.decode();
      return [href, img] as const;
    }),
  );
  return new Map(entries);
}

function num(el: Element, name: string, fallback = 0): number {
  const v = Number.parseFloat(el.getAttribute(name) ?? "");
  return Number.isFinite(v) ? v : fallback;
}

function matrixOf(el: Element): DOMMatrix {
  const list = (el as Partial<SVGGraphicsElement>).transform?.baseVal;
  const m = list && list.numberOfItems > 0 ? list.consolidate()?.matrix : null;
  return m ? new DOMMatrix([m.a, m.b, m.c, m.d, m.e, m.f]) : new DOMMatrix();
}

function opacityOf(el: Element): number {
  const s = (el as Partial<SVGElement>).style?.opacity;
  const v = Number.parseFloat(s || (el.getAttribute("opacity") ?? "1"));
  return Number.isFinite(v) ? Math.min(1, Math.max(0, v)) : 1;
}

/** `preserveAspectRatio` "xMidYMid slice" crops the source; anything else here is the default meet. */
function fitImage(
  img: HTMLImageElement,
  box: Box,
  slice: boolean,
): {
  sx: number;
  sy: number;
  sw: number;
  sh: number;
  dx: number;
  dy: number;
  dw: number;
  dh: number;
} {
  const iw = img.naturalWidth || box.w;
  const ih = img.naturalHeight || box.h;
  if (slice) {
    const s = Math.max(box.w / iw, box.h / ih);
    const sw = box.w / s;
    const sh = box.h / s;
    return {
      sx: (iw - sw) / 2,
      sy: (ih - sh) / 2,
      sw,
      sh,
      dx: box.x,
      dy: box.y,
      dw: box.w,
      dh: box.h,
    };
  }
  const s = Math.min(box.w / iw, box.h / ih);
  const dw = iw * s;
  const dh = ih * s;
  return {
    sx: 0,
    sy: 0,
    sw: iw,
    sh: ih,
    dx: box.x + (box.w - dw) / 2,
    dy: box.y + (box.h - dh) / 2,
    dw,
    dh,
  };
}

export class FrameDrawer {
  private vectorKey = "";
  private vectorImage: HTMLImageElement | null = null;
  private readonly serializer = new XMLSerializer();
  // Faded copies of masked images (the linen), keyed by href and pixel width: built once per export.
  private readonly faded = new Map<string, HTMLCanvasElement>();

  constructor(
    private readonly root: SVGSVGElement,
    private readonly images: Map<string, HTMLImageElement>,
  ) {}

  /** Draw the copy as it stands now into `box` on `ctx`. */
  async draw(ctx: CanvasRenderingContext2D, box: Box): Promise<void> {
    const base = new DOMMatrix().translate(box.x, box.y).scale(box.w / VIEW, box.h / VIEW);
    ctx.save();
    ctx.beginPath();
    ctx.rect(box.x, box.y, box.w, box.h);
    ctx.clip();
    const vectors: Element[] = [];
    const visit = (el: Element, m: DOMMatrix, alpha: number) => {
      const layer = el.getAttribute("data-layer");
      if (layer && VECTOR.test(layer)) {
        vectors.push(el);
        return;
      }
      this.walk(ctx, el, base, m, alpha, visit);
    };
    for (const child of this.root.children) visit(child, new DOMMatrix(), 1);
    if (vectors.length) await this.drawVectors(ctx, vectors, box);
    ctx.restore();
  }

  private walk(
    ctx: CanvasRenderingContext2D,
    el: Element,
    base: DOMMatrix,
    parent: DOMMatrix,
    parentAlpha: number,
    visit: (el: Element, m: DOMMatrix, alpha: number) => void,
  ): void {
    const tag = el.localName;
    if (tag !== "g" && tag !== "image" && tag !== "path" && tag !== "circle" && tag !== "ellipse")
      return;
    if (el.getAttribute("data-part") === "hit") return;
    const alpha = parentAlpha * opacityOf(el);
    if (alpha <= 0) return;
    const m = parent.multiply(matrixOf(el));
    switch (tag) {
      case "g":
        for (const child of el.children) visit(child, m, alpha);
        return;
      case "image":
        this.image(ctx, el, base.multiply(m), alpha);
        return;
      case "path":
      case "circle":
      case "ellipse":
        this.fill(ctx, el, base.multiply(m), alpha);
        return;
    }
  }

  /** The opaque share of a radial fade mask (the linen, C6 `LINEN_FADE`), or null for none. */
  private fadeFor(el: Element): number | null {
    const id = /url\(#([^)]+)\)/.exec(el.getAttribute("mask") ?? "")?.[1];
    const stop = id ? this.root.querySelector(`[id="${id}"] radialGradient stop`) : null;
    return stop ? num(stop, "offset") : null;
  }

  /** The image drawn into its box, then faded to clear at the box's edge, at `px` pixels wide. */
  private fadedImage(
    el: Element,
    img: HTMLImageElement,
    fit: ReturnType<typeof fitImage>,
    box: Box,
    opaque: number,
    px: number,
  ): HTMLCanvasElement {
    const key = `${el.getAttribute("href") ?? ""}@${String(px)}`;
    const hit = this.faded.get(key);
    if (hit) return hit;
    const c = document.createElement("canvas");
    const k = px / box.w;
    c.width = px;
    c.height = Math.max(1, Math.round(box.h * k));
    const g = c.getContext("2d");
    if (g) {
      g.setTransform(k, 0, 0, k, -box.x * k, -box.y * k);
      g.drawImage(img, fit.sx, fit.sy, fit.sw, fit.sh, fit.dx, fit.dy, fit.dw, fit.dh);
      g.setTransform(1, 0, 0, 1, 0, 0);
      const r = Math.min(c.width, c.height) / 2;
      const fade = g.createRadialGradient(
        c.width / 2,
        c.height / 2,
        0,
        c.width / 2,
        c.height / 2,
        r,
      );
      fade.addColorStop(opaque, "rgba(0,0,0,1)");
      fade.addColorStop(1, "rgba(0,0,0,0)");
      g.globalCompositeOperation = "destination-in";
      g.fillStyle = fade;
      g.fillRect(0, 0, c.width, c.height);
    }
    this.faded.set(key, c);
    return c;
  }

  /**
   * A clip path, or a mask drawn as a hard clip of its shape: the two bases' soft seam is 4 units of
   * 1000, under a pixel on the video's bowl.
   */
  private clipFor(el: Element): { path: Path2D; rule: CanvasFillRule } | null {
    const ref = el.getAttribute("clip-path") ?? el.getAttribute("mask") ?? "";
    const id = /url\(#([^)]+)\)/.exec(ref)?.[1];
    if (!id) return null;
    const node = this.root.querySelector(`[id="${id}"]`);
    const shape =
      node?.localName === "mask" ? node.querySelector("path, circle") : node?.firstElementChild;
    if (!shape) return null;
    return {
      path: this.shapePath(shape),
      rule: shape.getAttribute("clip-rule") === "evenodd" ? "evenodd" : "nonzero",
    };
  }

  private shapePath(shape: Element): Path2D {
    if (shape.localName === "ellipse") {
      const p = new Path2D();
      p.ellipse(
        num(shape, "cx"),
        num(shape, "cy"),
        num(shape, "rx"),
        num(shape, "ry"),
        0,
        0,
        2 * Math.PI,
      );
      return p;
    }
    if (shape.localName === "circle") {
      const p = new Path2D();
      p.arc(num(shape, "cx"), num(shape, "cy"), num(shape, "r"), 0, 2 * Math.PI);
      return p;
    }
    return new Path2D(shape.getAttribute("d") ?? "");
  }

  private image(ctx: CanvasRenderingContext2D, el: Element, m: DOMMatrix, alpha: number): void {
    const img = this.images.get(el.getAttribute("href") ?? "");
    if (!img) return;
    const box = { x: num(el, "x"), y: num(el, "y"), w: num(el, "width"), h: num(el, "height") };
    const fit = fitImage(
      img,
      box,
      (el.getAttribute("preserveAspectRatio") ?? "").includes("slice"),
    );
    ctx.save();
    ctx.setTransform(m);
    ctx.globalAlpha = alpha;
    const fade = this.fadeFor(el);
    if (fade !== null) {
      const px = Math.max(1, Math.round(box.w * Math.hypot(m.a, m.b)));
      ctx.drawImage(this.fadedImage(el, img, fit, box, fade, px), box.x, box.y, box.w, box.h);
      ctx.restore();
      return;
    }
    const clip = this.clipFor(el);
    if (clip) ctx.clip(clip.path, clip.rule);
    ctx.drawImage(img, fit.sx, fit.sy, fit.sw, fit.sh, fit.dx, fit.dy, fit.dw, fit.dh);
    ctx.restore();
  }

  private fill(ctx: CanvasRenderingContext2D, el: Element, m: DOMMatrix, alpha: number): void {
    const fill = el.getAttribute("fill");
    if (!fill || fill === "none") return;
    ctx.save();
    ctx.setTransform(m);
    ctx.globalAlpha = alpha;
    ctx.fillStyle = fill;
    ctx.fill(
      this.shapePath(el),
      el.getAttribute("fill-rule") === "evenodd" ? "evenodd" : "nonzero",
    );
    ctx.restore();
  }

  /** Sauces and steam: rasterized as one small SVG, reused while nothing in them moves. */
  private async drawVectors(ctx: CanvasRenderingContext2D, layers: Element[], box: Box) {
    const defs = this.root.querySelector("defs > radialGradient");
    const body = layers.map((l) => this.serializer.serializeToString(l)).join("");
    const key =
      `<svg xmlns="${SVG_NS}" width="${String(box.w)}" height="${String(box.h)}" ` +
      `viewBox="0 0 ${String(VIEW)} ${String(VIEW)}">` +
      (defs ? `<defs>${this.serializer.serializeToString(defs)}</defs>` : "") +
      body +
      "</svg>";
    if (key !== this.vectorKey || !this.vectorImage) {
      this.vectorImage = await decodeSvg(key);
      this.vectorKey = key;
    }
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(this.vectorImage, box.x, box.y, box.w, box.h);
    ctx.restore();
  }
}
