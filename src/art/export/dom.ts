// The hidden DOM copy of the bowl in export mode (spec: Sharing > Export render): the export SVG
// parsed into an offscreen, `aria-hidden` host, so video export (T45) can seek the master replay
// on it and rasterize each frame. Images and cards rasterize the SVG string directly (card.ts).

export type ExportBowl = { root: SVGSVGElement; host: HTMLDivElement; remove: () => void };

const SELECTOR = '[data-export="bowl"]';

/**
 * Mount an export SVG string offscreen. It never takes focus, hits or space in the layout. There is
 * one copy at a time: the export SVG uses fixed ids, so a second copy would borrow the first one's
 * clip paths. Mounting replaces any earlier copy.
 */
export function mountExportBowl(svg: string): ExportBowl {
  const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
  if (parsed.getElementsByTagName("parsererror").length > 0) {
    throw new Error("mountExportBowl: malformed SVG");
  }
  const root = document.importNode(parsed.documentElement, true);
  if (!(root instanceof SVGSVGElement)) throw new Error("mountExportBowl: not an SVG document");
  for (const old of document.querySelectorAll(SELECTOR)) old.remove();
  const host = document.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.setAttribute("data-export", "bowl");
  host.setAttribute("inert", "");
  // Offscreen rather than display:none, so the copy still has geometry for seeking.
  host.style.cssText =
    "position:fixed;left:-10000px;top:0;overflow:hidden;pointer-events:none;contain:strict;" +
    `width:${root.getAttribute("width") ?? "0"}px;height:${root.getAttribute("height") ?? "0"}px`;
  host.append(root);
  document.body.append(host);
  return {
    root,
    host,
    remove: () => {
      host.remove();
    },
  };
}
