// What a pour changes on the drawn sauce, and how all of it is undone.
import type { Pt } from "./time.ts";

const SVG_NS = "http://www.w3.org/2000/svg";

export type Attrs = Record<string, string | number>;

export const n = (v: number) => String(Math.round(v * 1000) / 1000);

export function el(tag: string, attrs: Attrs, kids: readonly Element[] = []): SVGElement {
  const e = document.createElementNS(SVG_NS, tag);
  for (const [k, v] of Object.entries(attrs)) e.setAttribute(k, typeof v === "number" ? n(v) : v);
  e.append(...kids);
  return e;
}

export const scaled = ([x, y]: Pt, sx: number, sy: number, dy = 0) =>
  `translate(${n(x)} ${n(y + dy)}) scale(${n(sx)} ${n(sy)}) translate(${n(-x)} ${n(-y)})`;

let ids = 0;
/** For a mask or clip: apart from those of every other sauce and bowl on the page. */
export const newId = () => `sauce-pour-${String(++ids)}`;

/**
 * What a pour changes on the drawn sauce, and how to undo it. React owns those elements and may redraw one
 * under a running pour, so only what the pour itself wrote is ever taken back.
 */
export class Rig {
  readonly parts: readonly SVGElement[];
  private readonly moved = new Map<Element, { rest: string | null; last: string }>();
  private readonly faded = new Set<SVGElement>();
  private readonly masks: { part: Element; ref: string }[] = [];
  private readonly extra: { node: Element; put: () => void }[] = [];
  private up = false;
  private over = false;

  constructor(
    private readonly layer: SVGGElement,
    readonly sauce: SVGElement,
  ) {
    this.parts = Array.from(sauce.children).filter((c) => c instanceof SVGElement);
  }

  named(name: string): SVGElement[] {
    return this.parts.filter((p) => p.getAttribute("data-part") === name);
  }

  move(part: Element, by: string): void {
    const was = this.moved.get(part) ?? { rest: part.getAttribute("transform"), last: "" };
    was.last = was.rest === null ? by : `${by} ${was.rest}`;
    part.setAttribute("transform", was.last);
    this.moved.set(part, was);
  }

  /** To a share of the opacity it is drawn with, which the style would otherwise override. */
  fade(part: SVGElement, share: number): void {
    part.style.opacity = n(share * Number(part.getAttribute("opacity") ?? 1));
    this.faded.add(part);
  }

  /** Shows only what `shapes` cover of `part`. In the part's own frame, so it moves along with it. */
  mask(parts: readonly Element[], shapes: readonly Element[]): void {
    const id = newId();
    const area = { x: -300, y: -300, width: 600, height: 500 };
    const mask = el("mask", { id, maskUnits: "userSpaceOnUse", ...area }, shapes);
    this.add(el("defs", { "data-pour": "" }, [mask]), () => this.sauce);
    for (const part of parts) this.masks.push({ part, ref: `url(#${id})` });
  }

  /** Adds a node for as long as the pour runs: on top of `parent`, or right above `after`. */
  add(node: Element, parent: () => Element, after?: Element): void {
    const put = () => {
      if (after) after.after(node);
      else parent().append(node);
    };
    this.extra.push({ node, put });
  }

  /** On top of the whole sauce, in its frame, but outside it: it is no part of the sauce's own size. */
  above(node: Element): void {
    const frame = el("g", { "data-pour": "", "pointer-events": "none" }, [node]);
    const at = this.sauce.getAttribute("transform");
    if (at) frame.setAttribute("transform", at);
    this.add(frame, () => this.layer);
  }

  start(): void {
    if (this.up || this.over) return;
    this.up = true;
    for (const { put } of this.extra) put();
    for (const { part, ref } of this.masks) part.setAttribute("mask", ref);
  }

  /** Back to the static drawing. */
  rest(): void {
    if (!this.up) return;
    this.up = false;
    for (const { node } of this.extra) node.remove();
    for (const { part, ref } of this.masks) {
      if (part.getAttribute("mask") === ref) part.removeAttribute("mask");
    }
    for (const [part, { rest, last }] of this.moved) {
      if (part.getAttribute("transform") !== last) continue;
      if (rest === null) part.removeAttribute("transform");
      else part.setAttribute("transform", rest);
    }
    this.moved.clear();
    for (const part of this.faded) {
      part.style.opacity = "";
      if (!part.getAttribute("style")) part.removeAttribute("style");
    }
    this.faded.clear();
  }

  /** A newer pour has the layer: this one never touches it again. */
  end(): void {
    this.rest();
    this.over = true;
  }

  get ended(): boolean {
    return this.over;
  }
}

/** Which pool the sauce is drawn with, if any. */
export const poolOf = (rig: Rig) => rig.sauce.getAttribute("data-pool");
