// @vitest-environment node
// T35: the export render's bowl SVG (spec: Sharing > Export render; C6 renderBowlSvg). It runs in
// plain Node with no DOM, because the build-time renders (T37) call it from scripts.
import { describe, expect, it } from "vitest";
import { bowlImageSrcs, renderBowlSvg } from "../../src/art/export/svg.ts";
import { drawOrder, getArt, setArtMode, spotLayout } from "../../src/art/placement.ts";
import { sauceInks } from "../../src/art/sauceInks.ts";
import { BOWL } from "../../src/art/types.ts";
import type { Bowl } from "../../src/contracts/domain.ts";
import { deriveBowl } from "../../src/lib/derive.ts";
import { sauceLook } from "../../src/lib/sauceLook.ts";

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

  it("draws every C6 layer back to front, toppings in drawing order", () => {
    expect(layers(render(FULL))).toEqual([
      "surface",
      "bowl",
      "floor-0",
      "floor-1",
      ...drawOrder(spotLayout(6)).map((n) => `wedge-${String(n)}`),
      "sauce-0",
      "sauce-1",
      "steam",
    ]);
  });

  it("numbers proteins first, then veggies, each in pick order, with their portions", () => {
    const svg = render(FULL);
    const items = [
      ...svg.matchAll(/data-layer="wedge-(\d)" data-item="([^"]+)" data-portion="(\w+)"/g),
    ].sort((a, b) => Number(a[1]) - Number(b[1]));
    expect(items.map((m) => `${m[2] ?? ""}:${m[3] ?? ""}`)).toEqual([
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

  it("draws the sauces in the derived colors, each in its own look", () => {
    const derived = deriveBowl(FULL);
    const svg = render(FULL);
    const looks = FULL.sauces.map(sauceLook);
    for (const [i, s] of derived.sauces.entries()) {
      const layer = svg.split(`<g data-layer="sauce-${String(i)}"`)[1]?.split("data-layer=")[0];
      const look = looks[i] ?? "wet";
      expect(layer).toContain(`data-look="${look}" data-color="${s.color}"`);
      for (const { outline, fill } of sauceInks(s.color, look)) {
        // Only a pool stains the rice, and this bowl may be too full for one.
        if (outline !== "stain") expect(layer, outline).toContain(`fill="${fill}"`);
      }
    }
    expect(svg).not.toMatch(/<filter|filter=|Gradient id="sbx-gloss/);
  });

  it("links the photos by URL in href mode", () => {
    const svg = render(FULL);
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
    expect(srcs.join(" ")).not.toContain("linen");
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

  it("stands the bowl on a flat table shadow, with no linen", () => {
    const svg = render(FULL);
    const surface = /<g data-layer="surface">(.*?)<\/g>/.exec(svg)?.[1] ?? "";
    const { cx, cy, rx, ry } = BOWL.shadow;
    expect(surface).toMatch(/^<ellipse [^>]*\/>$/);
    expect(surface).toContain(
      `cx="${String(cx)}" cy="${String(cy)}" rx="${String(rx)}" ry="${String(ry)}"`,
    );
    expect(svg).not.toContain("linen");
  });

  it("puts every food layer, and nothing else, behind the front lip with one shared clip", () => {
    const svg = render(FULL);
    expect(svg.match(/data-part="food"/g)).toHaveLength(1);
    expect(svg.match(/<clipPath id="sbx-food"/g)).toHaveLength(1);
    const food = svg.slice(svg.indexOf('<g data-part="food"'), svg.indexOf('data-layer="steam"'));
    expect(food).toMatch(/^<g data-part="food" clip-path="url\(#sbx-food\)">/);
    expect(layers(food)).toEqual(layers(svg).slice(2, -1));
  });

  it("draws each topping as its shadow, its portion and a strip of the base under it", () => {
    const svg = render(FULL);
    const order = drawOrder(spotLayout(6));
    const parts = svg.split('<g data-layer="wedge-').slice(1);
    expect(parts).toHaveLength(6);
    const spots = spotLayout(6);
    parts.forEach((p, k) => {
      const names = [...p.matchAll(/data-part="(shadow|portion-image|front)"/g)].map((m) => m[1]);
      expect(names).toEqual(["shadow", "portion-image", "front"]);
      const base = (spots[order[k] ?? 0]?.x ?? 0) < 500 ? "rice-jasmine" : "quinoa";
      const strip = /<(image|g) [^>]*data-part="front"(\/>|>.*?<\/g>)/.exec(p)?.[0] ?? "";
      expect(strip).toContain(`href="${getArt(base).base?.src ?? "?"}"`);
    });
  });

  it("draws the strip of a topping on the seam from both bases, with the bases' own soft seam", () => {
    const bowl = {
      ...FULL,
      protein: [{ id: "tofu", portion: "regular" as const }],
      veg: [],
    };
    const src = (id: string) => getArt(id).base?.src ?? "?";
    // One topping alone is no finished bowl, so its derived data is the full bowl's, sauceless.
    const draw = (b: Bowl) =>
      renderBowlSvg(b, { ...deriveBowl(FULL), sauces: [] }, { size: 1000, images: "href" });
    const wedge = (b: Bowl) => draw(b).split('<g data-layer="wedge-0"')[1] ?? "";
    const strips = (w: string) => w.match(/data-part="front"/g);

    const two = wedge(bowl);
    expect(strips(two)).toHaveLength(1);
    const strip = /<g [^>]*data-part="front">(.*?)<\/g>/.exec(two);
    expect(strip?.[0]).toMatch(/^<g clip-path="url\(#sbx-clip-wedge-0-front\)"/);
    const images = strip?.[1]?.match(/<image [^>]*\/>/g) ?? [];
    expect(images).toHaveLength(2);
    expect(images[0]).toContain(`href="${src("rice-jasmine")}"`);
    expect(images[0]).toContain('mask="url(#sbx-clip-wedge-0-front-left)"');
    expect(images[1]).toContain(`href="${src("quinoa")}"`);
    expect(images[1]).toContain('mask="url(#sbx-clip-wedge-0-front-right)"');
    // The seam in the strip is the seam of the bases: the same masks but for their ids.
    const mask = (svg: string, id: string) =>
      new RegExp(`<mask id="${id}".*?</mask>`).exec(svg)?.[0].replaceAll(id, "");
    for (const [i, half] of ["left", "right"].entries()) {
      const own = mask(two, `sbx-clip-wedge-0-front-${half}`);
      expect(own).toBeDefined();
      expect(own).toBe(mask(draw(bowl), `sbx-clip-floor-${String(i)}`));
    }

    const one = wedge({ ...bowl, base: bowl.base.slice(0, 1) });
    expect(strips(one)).toHaveLength(1);
    expect(one).toMatch(
      /<image [^>]*clip-path="url\(#sbx-clip-wedge-0-front\)" data-part="front"\/>/,
    );
    expect(one).not.toContain("mask");
  });

  it("leaves the strip out of a bowl with no base", () => {
    const bare = { ...FULL, base: [] };
    const svg = renderBowlSvg(bare, deriveBowl(FULL), { size: 1000, images: "href" });
    expect(svg).toContain('data-part="portion-image"');
    expect(svg).not.toContain('data-part="front"');
  });

  it("draws a vector bowl for placeholder art, whose photo is seen from above", () => {
    setArtMode("placeholder");
    try {
      const svg = render(FULL);
      const bowl = /<g data-layer="bowl">(.*?)<\/g>/.exec(svg)?.[1] ?? "";
      expect(bowl).not.toContain("<image");
      expect(bowl.match(/<ellipse/g)).toHaveLength(2);
      expect(bowlImageSrcs(FULL)).not.toContain(getArt("bowl").hero.src);
      expect(svg).toContain('preserveAspectRatio="xMidYMid slice"');
    } finally {
      setArtMode("kits");
    }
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
