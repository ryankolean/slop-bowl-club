// The hidden DOM copy of the bowl in export mode (spec: Sharing > Export render): the export SVG
// parsed into an offscreen, `aria-hidden` host, so video export (T45) can seek the master replay
// on it and rasterize each frame. Images and cards rasterize the SVG string directly (card.ts).

export type ExportBowl = { root: SVGSVGElement; host: HTMLDivElement; remove: () => void };

/** Mount an export SVG string offscreen. It never takes focus, hits or space in the layout. */
export function mountExportBowl(svg: string, doc: Document = document): ExportBowl {
  const parsed = new DOMParser().parseFromString(svg, "image/svg+xml");
  const root = doc.importNode(parsed.documentElement, true);
  if (!(root instanceof SVGSVGElement)) throw new Error("mountExportBowl: not an SVG document");
  const host = doc.createElement("div");
  host.setAttribute("aria-hidden", "true");
  host.setAttribute("data-export", "bowl");
  host.setAttribute("inert", "");
  // Offscreen rather than display:none, so the copy still has geometry for seeking.
  host.style.cssText =
    "position:fixed;left:-10000px;top:0;overflow:hidden;pointer-events:none;contain:strict;" +
    `width:${root.getAttribute("width") ?? "0"}px;height:${root.getAttribute("height") ?? "0"}px`;
  host.append(root);
  doc.body.append(host);
  return {
    root,
    host,
    remove: () => {
      host.remove();
    },
  };
}
