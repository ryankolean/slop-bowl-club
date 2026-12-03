// The sauce goo filter (spec, Animation choreography > Sauce; T19 spike, adjustment 3). It is set in
// one step on a static sauce layer right after its draw, never faded in and never animated:
// WebKit drops most frames when a filtered layer moves. It comes off before a redraw, an exit, the
// replay or an ancestor tween, and goes back after. It is skipped under reduced motion, on 4 cores
// or fewer, and for the rest of the session once an apply frame runs over 25 ms.
import { prefersReducedMotion } from "./reduced.ts";

const FILTER_ID = "sbc-goo";
const SVG = "http://www.w3.org/2000/svg";
/** A frame over 1.5 vsyncs counts as dropped (the spike's long-frame line). */
export const GOO_FRAME_BUDGET_MS = 25;

/** Measures the frame that paints a change and reports its length in ms. */
export type FrameProbe = (report: (ms: number) => void) => void;

// The frame that paints the filter runs between two animation frames; their delta is its cost.
const rafProbe: FrameProbe = (report) => {
  if (typeof requestAnimationFrame !== "function") return;
  requestAnimationFrame((t1) => {
    requestAnimationFrame((t2) => {
      report(t2 - t1);
    });
  });
};

let probe: FrameProbe = rafProbe;
let dropped = false;
/** Layers that have goo now. */
const on = new Set<SVGGElement>();
/** Apply-frame lengths this session, newest last (dev checks read them). */
export const gooFrames: number[] = [];

/** Test seam: replace the frame probe. */
export function setGooProbe(p: FrameProbe): void {
  probe = p;
}

/** Test seam: a fresh session. */
export function resetGoo(): void {
  probe = rafProbe;
  dropped = false;
  for (const layer of on) layer.removeAttribute("filter");
  on.clear();
  gooFrames.length = 0;
}

function allowed(): boolean {
  if (dropped || prefersReducedMotion()) return false;
  const cores = typeof navigator === "undefined" ? undefined : navigator.hardwareConcurrency;
  return !(typeof cores === "number" && cores > 0 && cores <= 4);
}

// The filter lives in its own <defs> at the end of the svg, outside what React renders.
function ensureFilter(svg: SVGSVGElement): void {
  if (svg.querySelector(`filter[id="${FILTER_ID}"]`)) return;
  const defs = document.createElementNS(SVG, "defs");
  defs.setAttribute("data-motion", "goo");
  const filter = document.createElementNS(SVG, "filter");
  filter.setAttribute("id", FILTER_ID);
  const blur = document.createElementNS(SVG, "feGaussianBlur");
  blur.setAttribute("in", "SourceGraphic");
  blur.setAttribute("stdDeviation", "5");
  blur.setAttribute("result", "blur");
  // Alpha threshold: the blurred edge snaps back to a soft, liquid outline.
  const matrix = document.createElementNS(SVG, "feColorMatrix");
  matrix.setAttribute("in", "blur");
  matrix.setAttribute("values", "1 0 0 0 0  0 1 0 0 0  0 0 1 0 0  0 0 0 16 -6");
  matrix.setAttribute("result", "goo");
  // The sharp strokes sit on top, so the gloss and color stay crisp.
  const composite = document.createElementNS(SVG, "feComposite");
  composite.setAttribute("in", "SourceGraphic");
  composite.setAttribute("in2", "goo");
  composite.setAttribute("operator", "atop");
  filter.append(blur, matrix, composite);
  defs.append(filter);
  svg.append(defs);
}

export function gooOn(layer: SVGGElement): boolean {
  return on.has(layer) && layer.getAttribute("filter") !== null;
}

/** Sets goo on a static sauce layer, then drops it for the session if that frame ran long. */
export function applyGoo(layer: SVGGElement): void {
  const svg = layer.ownerSVGElement;
  if (!svg || !layer.isConnected || !allowed()) return;
  ensureFilter(svg);
  layer.setAttribute("filter", `url(#${FILTER_ID})`);
  on.add(layer);
  probe((ms) => {
    gooFrames.push(ms);
    if (ms <= GOO_FRAME_BUDGET_MS) return;
    dropped = true;
    for (const l of [...on]) clearGoo(l);
  });
}

export function clearGoo(layer: SVGGElement): void {
  if (!on.delete(layer)) return;
  layer.removeAttribute("filter");
}

/**
 * Takes goo off every layer inside an animated element. Returns a function that puts it back on
 * the layers still connected, unless the session dropped goo meanwhile.
 */
export function suspendGoo(under: readonly Element[]): () => void {
  const hit = [...on].filter((layer) => under.some((el) => el !== layer && el.contains(layer)));
  const self = [...on].filter((layer) => under.includes(layer));
  const all = [...hit, ...self];
  for (const layer of all) clearGoo(layer);
  return () => {
    for (const layer of all) applyGoo(layer);
  };
}
