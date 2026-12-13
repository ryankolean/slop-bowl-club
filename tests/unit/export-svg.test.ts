// @vitest-environment node
// T35: the export render's bowl SVG (spec: Sharing > Export render; C6 renderBowlSvg). It runs in
// plain Node with no DOM, because the build-time renders (T37) call it from scripts.
import { describe, expect, it } from "vitest";
import { bowlImageSrcs, renderBowlSvg } from "../../src/art/export/svg.ts";
import { getArt } from "../../src/art/placement.ts";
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
  sauces: [
    ["s-kewpie", "s-sriracha", "s-lime"],
    ["s-soy", "s-ginger"],
  ],
};

const EMPTY: Bowl = { base: [], protein: [], veg: [], sauces: [] };

// The codec rejects an empty bowl, so its derived data is built by hand.
const derive = (bowl: Bowl) =>
  bowl === EMPTY ? { ...deriveBowl(FULL), sauces: [] } : deriveBowl(bowl);

function render(bowl: Bowl, size = 1000) {
  return renderBowlSvg(bowl, derive(bowl), { size, images: "href" });
}

function fakeData(bowl: Bowl): Record<string, string> {
  return Object.fromEntries(
    bowlImageSrcs(bowl).map((src, i) => [src, `data:image/webp;base64,AAAA${String(i)}`]),
  );
}

function layers(svg: string): string[] {
  return [...svg.matchAll(/data-layer="([^"]+)"/g)].map((m) => m[1] ?? "");
}

describe("renderBowlSvg", () => {
  it("runs in Node without a DOM", () => {
    expect(typeof document).toBe("undefined");
    expect(render(FULL)).toMatch(/^<svg [^>]*xmlns="http:\/\/www.w3.org\/2000\/svg"/);
  });

  it("draws every C6 layer in stacking order", () => {
    expect(layers(render(FULL))).toEqual([
      "surface",
      "bowl",
      "floor-0",
      "floor-1",
      "wedge-0",
      "wedge-1",
      "wedge-2",
      "wedge-3",
      "wedge-4",
      "wedge-5",
      "sauce-0",
      "sauce-1",
      "steam",
    ]);
  });

  it("puts proteins first, then veggies, each in pick order, with their portions", () => {
    const svg = render(FULL);
    const items = [
      ...svg.matchAll(/data-layer="wedge-\d" data-item="([^"]+)" data-portion="(\w+)"/g),
    ];
    expect(items.map((m) => `${m[1] ?? ""}:${m[2] ?? ""}`)).toEqual([
      "chicken-thigh:extra",
      "tofu:regular",
      "broccoli:light",
      "corn:regular",
      "edamame:regular",
      "kimchi:regular",
    ]);
  });

  it("sizes the image and keeps the C6 viewBox", () => {
    const svg = render(FULL, 720);
    expect(svg).toContain('width="720" height="720" viewBox="0 0 1000 1000"');
  });

  it("draws the sauces in the derived colors, a drizzle as strokes and a dollop as a fill", () => {
    const derived = deriveBowl(FULL);
    const svg = render(FULL);
    for (const [i, s] of derived.sauces.entries()) {
      const layer = new RegExp(`<g data-layer="sauce-${String(i)}"[^>]*>(.*?)</g>`).exec(svg)?.[1];
      expect(layer).toBeDefined();
      const attr = s.style === "drizzle" ? "stroke" : "fill";
      const color = /<path [^>]*data-part="color"[^>]*>/.exec(layer ?? "")?.[0];
      expect(color).toContain(`${attr}="${s.color}"`);
    }
  });

  it("links the photos by URL in href mode", () => {
    const svg = render(FULL);
    expect(svg).toContain(`href="${getArt("linen").hero.src}"`);
    expect(svg).toContain(`href="${getArt("bowl").hero.src}"`);
  });

  it("inlines every photo as a data URI in data-uri mode, so an SVG image can paint it", () => {
    const svg = renderBowlSvg(FULL, deriveBowl(FULL), {
      size: 1000,
      images: "data-uri",
      imageData: fakeData(FULL),
    });
    const hrefs = [...svg.matchAll(/ href="([^"]*)"/g)].map((m) => m[1] ?? "");
    expect(hrefs.length).toBeGreaterThan(0);
    for (const h of hrefs) expect(h.startsWith("data:") || h.startsWith("#")).toBe(true);
  });

  it("lists each photo the bowl needs once", () => {
    const srcs = bowlImageSrcs(FULL);
    expect(new Set(srcs).size).toBe(srcs.length);
    expect(srcs).toContain(getArt("linen").hero.src);
    expect(srcs).toContain(getArt("bowl").hero.src);
  });

  it("refuses to inline when a photo's data is missing, instead of painting a hole", () => {
    expect(() =>
      renderBowlSvg(FULL, deriveBowl(FULL), { size: 1000, images: "data-uri", imageData: {} }),
    ).toThrow(/no image data/);
  });

  it("is deterministic, so Node and the browser draw the same bowl", () => {
    expect(render(FULL)).toBe(render(FULL));
  });

  it("draws an empty bowl as surface, bowl and steam", () => {
    expect(layers(render(EMPTY))).toEqual(["surface", "bowl", "steam"]);
  });

  it("fades the linen into the page with a static radial mask (T59)", () => {
    const svg = render(EMPTY);
    const surface = /<g data-layer="surface">.*?<\/g>/.exec(svg)?.[0] ?? "";
    const id = /<image[^>]* mask="url\(#([^)]+)\)"/.exec(surface)?.[1];
    expect(id).toBeTruthy();
    expect(surface).toContain(`<mask id="${id ?? ""}"`);
    expect(surface).toMatch(
      /<radialGradient[^>]*>.*offset="0.55"[^>]*stop-color="white".*offset="1"[^>]*stop-color="black"/,
    );
  });

  it("escapes attribute values", () => {
    const svg = renderBowlSvg(EMPTY, derive(EMPTY), {
      size: 1000,
      images: "data-uri",
      imageData: Object.fromEntries(bowlImageSrcs(EMPTY).map((s) => [s, 'data:x,"<&>'])),
    });
    expect(svg).toContain('href="data:x,&quot;&lt;&amp;&gt;"');
  });
});
