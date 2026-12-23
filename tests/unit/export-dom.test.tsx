// T35: the export copy matches the live bowl's end state (spec: Sharing > Export render; C6 layer
// ids). The live Bowl is mounted on the real store and finished with finishAll(); the export copy is
// renderBowlSvg mounted by mountExportBowl. T56: every topping is one portion image in a ring spot,
// so the spot, shadow and pose transforms are compared too. The master replay must run on the copy
// for video (T45).
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bowl } from "../../src/contracts/domain.ts";

type BowlMod = typeof import("../../src/components/Bowl/index.ts");
type StoreMod = typeof import("../../src/state/store.tsx");

Reflect.set(globalThis, "IS_REACT_ACT_ENVIRONMENT", true);

const BOWLS: Record<string, Bowl> = {
  full: {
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
      { id: "kimchi", portion: "extra" },
    ],
    sauces: [
      ["s-kewpie", "s-sriracha", "s-lime"],
      ["s-soy", "s-ginger"],
    ],
  },
  "one of each": {
    base: [{ id: "quinoa", portion: "regular" }],
    protein: [{ id: "chicken-thigh", portion: "light" }],
    veg: [],
    sauces: [["s-tahini"]],
  },
  "two mounds": {
    base: [{ id: "rice-brown", portion: "extra" }],
    protein: [{ id: "tofu", portion: "regular" }],
    veg: [{ id: "corn", portion: "light" }],
    sauces: [["s-yogurt"], ["s-sour-cream"]],
  },
  "a drape and a zigzag": {
    base: [{ id: "rice-brown", portion: "regular" }],
    protein: [{ id: "tofu", portion: "regular" }],
    veg: [{ id: "corn", portion: "regular" }],
    sauces: [["s-honey-base"], ["s-mayo", "s-sriracha"]],
  },
  "sauce on the base alone": {
    base: [{ id: "rice-brown", portion: "regular" }],
    protein: [],
    veg: [],
    sauces: [["s-tahini"], ["s-soy"]],
  },
};

const ATTRS = [
  "d",
  "transform",
  "fill",
  "fill-rule",
  "stroke",
  "stroke-width",
  "stroke-opacity",
  "stroke-linecap",
  "stroke-linejoin",
  "opacity",
  "x",
  "y",
  "width",
  "height",
  "cx",
  "cy",
  "r",
  "rx",
  "ry",
  "preserveAspectRatio",
  "href",
  "filter",
  "clip-path",
  "mask",
];

// Ids differ (the live bowl prefixes them with useId), so references are compared without prefix.
function norm(name: string, v: string): string {
  if (name === "href" && v.startsWith("#")) return v.replace(/^#[^-]+-/, "#");
  if (v.startsWith("url(#"))
    return v.replace(/^url\(#[^-]+-/, "url(#").replace(/clip-.*\)$/, "clip)");
  return v;
}

function partSnapshot(el: Element, skip: string[] = []) {
  return Object.fromEntries(
    ATTRS.filter((a) => !skip.includes(a) && el.hasAttribute(a)).map((a) => [
      a,
      norm(a, el.getAttribute(a) ?? ""),
    ]),
  );
}

const PARTS = [
  "base",
  "base-image",
  "spot",
  "lift",
  "shadow",
  "pose",
  "portion-image",
  "front",
  "shade",
  "body",
  "drips",
  "pool",
  "highlight",
];

/** What a viewer sees of each C6 layer: its item, portion and every drawn part's geometry. */
function snapshot(root: Element) {
  return Array.from(root.querySelectorAll("[data-layer]"))
    .filter((l) => l.getAttribute("data-leaving") !== "true")
    .map((l) => {
      const layer = l.getAttribute("data-layer") ?? "";
      const parts = Array.from(l.querySelectorAll("[data-part]"))
        .filter((p) => PARTS.includes(p.getAttribute("data-part") ?? ""))
        .map((p) => ({ part: p.getAttribute("data-part"), ...partSnapshot(p) }));
      const images = Array.from(
        l.querySelectorAll(":scope > image, :scope > ellipse, [data-part='front'] > image"),
      ).map((p) => partSnapshot(p));
      const paths =
        layer === "steam" ? Array.from(l.querySelectorAll("path")).map((p) => partSnapshot(p)) : [];
      const hit = Array.from(l.querySelectorAll('[data-part="hit"]')).map((p) => partSnapshot(p));
      // Each flat shape of a sauce, with its look and where it is placed.
      const sauce = Array.from(l.querySelectorAll("[data-look], [data-look] path")).map((p) => ({
        look: p.getAttribute("data-look"),
        color: p.getAttribute("data-color"),
        ...partSnapshot(p),
      }));
      return {
        layer,
        item: l.getAttribute("data-item"),
        portion: l.getAttribute("data-portion"),
        parts,
        images,
        paths,
        hit,
        sauce,
      };
    });
}

let root: Root | null = null;

async function mountLive(bowl: Bowl): Promise<SVGSVGElement> {
  const B: BowlMod = await import("../../src/components/Bowl/index.ts");
  const store: StoreMod = await import("../../src/state/store.tsx");
  const { initialState } = await import("../../src/state/reducer.ts");
  const { finishAll } = await import("../../src/motion/registry.ts");
  function Inner() {
    const { state, live } = store.useBowl();
    useEffect(() => undefined);
    return (
      <B.Bowl
        bowl={state.bowl}
        live={live}
        zone="picked"
        rejection={null}
        highlight={null}
        filteredIds={[]}
        onWedge={() => undefined}
      />
    );
  }
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => {
    root?.render(
      <store.BowlProvider initial={{ ...initialState, bowl }}>
        <Inner />
      </store.BowlProvider>,
    );
  });
  act(() => {
    finishAll();
  });
  const svg = host.querySelector<SVGSVGElement>('[data-testid="bowl-svg"]');
  if (!svg) throw new Error("no live bowl");
  return svg;
}

async function mountExport(bowl: Bowl) {
  const { renderBowlSvg } = await import("../../src/art/export/svg.ts");
  const { mountExportBowl } = await import("../../src/art/export/dom.ts");
  const { deriveBowl } = await import("../../src/lib/derive.ts");
  const { liveBowl } = await import("../../src/lib/live.ts");
  // An unfinished bowl has no derived data of its own: it borrows the rest and brings its sauces.
  const derived = bowl.protein.length
    ? deriveBowl(bowl)
    : { ...deriveBowl(BOWLS["full"] as Bowl), sauces: liveBowl(bowl).sauces };
  return mountExportBowl(renderBowlSvg(bowl, derived, { size: 1080, images: "href" }));
}

beforeEach(() => {
  vi.resetModules();
  document.documentElement.dataset["reducedMotion"] = "true";
});

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = null;
  document.body.innerHTML = "";
  delete document.documentElement.dataset["reducedMotion"];
});

describe("export copy", () => {
  for (const [name, bowl] of Object.entries(BOWLS)) {
    it(`draws the live bowl's end state layer by layer: ${name}`, async () => {
      const live = snapshot(await mountLive(bowl));
      const copy = snapshot((await mountExport(bowl)).root);
      expect(copy.map((l) => l.layer)).toEqual(live.map((l) => l.layer));
      // Guards against an empty snapshot passing: every pick and sauce has its drawn parts.
      for (const l of live.filter((x) => x.layer.startsWith("floor-"))) {
        expect(l.parts.map((p) => p.part)).toEqual(["base", "base-image"]);
      }
      for (const l of live.filter((x) => x.layer.startsWith("wedge-"))) {
        expect(l.parts.map((p) => p.part)).toEqual([
          "spot",
          "shadow",
          "lift",
          "pose",
          "portion-image",
          "front",
        ]);
      }
      for (const l of live.filter((x) => x.layer.startsWith("sauce-"))) {
        expect(l.parts.map((p) => p.part)).toContain(bowl.protein.length ? "body" : "pool");
        expect(l.parts.map((p) => p.part)).toContain("highlight");
        expect(l.hit).toHaveLength(1);
        expect(l.sauce.length).toBeGreaterThan(4);
      }
      for (const [i, l] of live.entries()) expect(copy[i]).toEqual(l);
    });
  }

  it("cuts the food with the same clip in the live bowl and in the copy", async () => {
    const bowl = BOWLS["full"] as Bowl;
    // The clip the food group really uses, followed through its reference.
    const clip = (svg: Element) => {
      const id = /^url\(#(.+)\)$/.exec(
        svg.querySelector('[data-part="food"]')?.getAttribute("clip-path") ?? "",
      )?.[1];
      return svg.querySelector(`clipPath[id="${String(id)}"] > path`)?.getAttribute("d");
    };
    const live = clip(await mountLive(bowl));
    expect(live).toMatch(/^M.+A.+Z$/);
    expect(clip((await mountExport(bowl)).root)).toBe(live);
  });

  it("draws a strip on the seam from both bases in the live bowl and in the copy", async () => {
    const bowl = BOWLS["full"] as Bowl;
    const strips = (svg: Element) =>
      Array.from(svg.querySelectorAll('[data-part="front"]'), (s) => s.children.length);
    const live = strips(await mountLive(bowl));
    // The two Extra portions and one Regular are wide enough to reach the seam from beside it.
    expect([...live].sort()).toEqual([0, 0, 0, 2, 2, 2]);
    expect(strips((await mountExport(bowl)).root)).toEqual(live);
  });

  it("keeps every strip a single image over one base", async () => {
    const full = BOWLS["full"] as Bowl;
    const svg = await mountLive({ ...full, base: full.base.slice(0, 1) });
    const names = Array.from(svg.querySelectorAll('[data-part="front"]'), (s) => s.localName);
    expect(names).toEqual(Array.from({ length: 6 }, () => "image"));
  });

  it("draws one image per topping and per base, with no piece atlas", async () => {
    const copy = (await mountExport(BOWLS["full"] as Bowl)).root;
    expect(copy.querySelectorAll('[data-part="portion-image"]')).toHaveLength(6);
    expect(copy.querySelectorAll('[data-part="base-image"]')).toHaveLength(2);
    expect(copy.querySelectorAll("symbol, use")).toHaveLength(0);
  });

  it("stays out of the accessibility tree, the tab order and the layout", async () => {
    const { host, root: svg, remove } = await mountExport(BOWLS["full"] as Bowl);
    expect(host.getAttribute("aria-hidden")).toBe("true");
    expect(host.hasAttribute("inert")).toBe(true);
    expect(host.style.position).toBe("fixed");
    expect(svg.querySelector("[tabindex], [role]")).toBeNull();
    remove();
    expect(document.querySelector('[data-export="bowl"]')).toBeNull();
  });

  it("can be replayed by the master replay, ending where it started", async () => {
    const bowl = BOWLS["full"] as Bowl;
    const { root: svg } = await mountExport(bowl);
    const before = snapshot(svg);
    const { masterReplay } = await import("../../src/motion/registry.ts");
    const tl = masterReplay(svg, bowl, { maxSeconds: 4, reduced: false });
    expect(tl.duration()).toBeGreaterThan(1);
    expect(tl.getChildren(false, false, true).length).toBe(6 + 2 + 2);
    tl.progress(1);
    expect(snapshot(svg)).toEqual(before);
  });

  it("inlines each image once per drawn part, with the data it was given", async () => {
    const { renderBowlSvg, bowlImageSrcs } = await import("../../src/art/export/svg.ts");
    const { deriveBowl } = await import("../../src/lib/derive.ts");
    const bowl = BOWLS["full"] as Bowl;
    const srcs = bowlImageSrcs(bowl);
    const imageData = Object.fromEntries(srcs.map((s, i) => [s, `data:,img${i}`]));
    const svg = renderBowlSvg(bowl, deriveBowl(bowl), {
      size: 1000,
      images: "data-uri",
      imageData,
    });
    for (const [s, uri] of Object.entries(imageData)) expect(svg, s).toContain(uri);
    expect(svg).not.toMatch(/href="\//);
  });

  it("keeps one copy at a time, since the copies share their ids", async () => {
    const first = await mountExport(BOWLS["full"] as Bowl);
    const second = await mountExport(BOWLS["one of each"] as Bowl);
    expect(document.querySelectorAll('[data-export="bowl"]')).toHaveLength(1);
    expect(first.host.isConnected).toBe(false);
    expect(second.host.isConnected).toBe(true);
  });

  it("refuses malformed SVG instead of mounting a broken copy", async () => {
    const { mountExportBowl } = await import("../../src/art/export/dom.ts");
    expect(() => mountExportBowl("<svg xmlns='http://www.w3.org/2000/svg'><g></svg>")).toThrow(
      /malformed/,
    );
  });
});
