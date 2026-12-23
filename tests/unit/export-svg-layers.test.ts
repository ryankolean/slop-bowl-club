// @vitest-environment node
// T35b: the export SVG split into its paint-order layers, so a card can draw its bowl one layer per
// task instead of rasterizing every photo in one long frame. Each piece must stand alone (its own
// root and the defs it uses) and draw exactly what the whole SVG draws for that layer.
import { describe, expect, it } from "vitest";
import { bowlImageSrcs, renderBowlSvg, renderBowlSvgLayers } from "../../src/art/export/svg.ts";
import type { Bowl } from "../../src/contracts/domain.ts";
import { deriveBowl } from "../../src/lib/derive.ts";

const FULL: Bowl = {
  base: [
    { id: "rice-jasmine", portion: "regular" },
    { id: "quinoa", portion: "light" },
  ],
  protein: [
    { id: "chicken-thigh", portion: "extra" },
    { id: "tofu", portion: "regular" },
  ],
  veg: [
    { id: "broccoli", portion: "light" },
    { id: "corn", portion: "regular" },
    { id: "edamame", portion: "regular" },
    { id: "kimchi", portion: "regular" },
  ],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"], ["s-soy"]],
};

const OPTS = { size: 936, images: "href" } as const;

const layerNames = (svg: string) => [...svg.matchAll(/data-layer="([^"]+)"/g)].map((m) => m[1]);
const ids = (svg: string) => new Set([...svg.matchAll(/ id="([^"]+)"/g)].map((m) => m[1]));
const refs = (svg: string) => [
  ...[...svg.matchAll(/url\(#([^)]+)\)/g)].map((m) => m[1]),
  ...[...svg.matchAll(/href="#([^"]+)"/g)].map((m) => m[1]),
];
/** The `<g data-layer=...>` element, which never nests another layer. */
function layerElement(svg: string, name: string): string {
  const start = svg.indexOf(`<g data-layer="${name}"`);
  let depth = 0;
  const tag = /<(\/?)g[\s>/]|\/>/g;
  tag.lastIndex = start;
  for (let m = tag.exec(svg); m; m = tag.exec(svg)) {
    if (m[0] === "/>") continue;
    depth += m[1] ? -1 : 1;
    if (depth === 0) return svg.slice(start, svg.indexOf(">", m.index) + 1);
  }
  throw new Error(`no layer ${name}`);
}

describe("renderBowlSvgLayers", () => {
  const derived = deriveBowl(FULL);
  const whole = renderBowlSvg(FULL, derived, OPTS);
  const parts = renderBowlSvgLayers(FULL, derived, OPTS);

  it("gives one standalone SVG per layer, in the whole SVG's stacking order", () => {
    expect(parts.map((p) => layerNames(p))).toEqual(layerNames(whole).map((n) => [n]));
    const root = /^<svg [^>]*>/.exec(whole)?.[0];
    for (const p of parts) expect(p.startsWith(root ?? "?")).toBe(true);
  });

  it("draws each layer exactly as the whole SVG draws it", () => {
    for (const p of parts) {
      const name = layerNames(p)[0] ?? "";
      expect(layerElement(p, name)).toBe(layerElement(whole, name));
    }
  });

  it("carries every clip path, gradient and atlas a layer uses, and nothing it does not", () => {
    for (const p of parts) {
      const own = ids(p);
      for (const r of refs(p)) expect(own.has(r)).toBe(true);
      for (const id of own) expect(refs(p)).toContain(id);
    }
  });

  it("inlines the bowl photo only in the layer that paints it", () => {
    const imageData = Object.fromEntries(
      bowlImageSrcs(FULL).map((src, i) => [src, `data:image/webp;base64,AAAA${String(i)}`]),
    );
    const inlined = renderBowlSvgLayers(FULL, derived, { ...OPTS, images: "data-uri", imageData });
    const vessel = imageData[bowlImageSrcs(FULL)[0] ?? ""] ?? "?";
    expect(inlined.filter((p) => p.includes(`"${vessel}"`))).toHaveLength(1);
    expect(inlined.every((p) => !p.includes('href="/'))).toBe(true);
  });
});
