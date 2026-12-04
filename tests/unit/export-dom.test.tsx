// T35: the export copy matches the live bowl's end state (spec: Sharing > Export render; C6 layer
// ids). The live Bowl is mounted on the real store and finished with finishAll(); the export copy is
// renderBowlSvg mounted by mountExportBowl. Two items get a mocked piece atlas, so pieces are
// compared too (placeholder art has none). The master replay must run on the copy for video (T45).
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Manifest } from "../../src/art/types.ts";
import type { Bowl } from "../../src/contracts/domain.ts";

vi.mock("../../src/art/manifest.ts", async (load) => {
  const real = await load<{ manifest: Manifest }>();
  const atlas = {
    atlas: { src: "/atlas-test.webp", w: 400, h: 200 },
    frames: [
      [0, 0, 120, 80],
      [120, 0, 80, 120],
      [200, 0, 100, 100],
    ] as [number, number, number, number][],
  };
  const withPieces = (id: string) => {
    const entry = real.manifest[id];
    if (!entry) throw new Error(`no manifest entry ${id}`);
    return { ...entry, pieces: atlas };
  };
  return {
    manifest: {
      ...real.manifest,
      "chicken-thigh": withPieces("chicken-thigh"),
      corn: withPieces("corn"),
      quinoa: withPieces("quinoa"),
    },
  };
});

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
  "two dollops": {
    base: [{ id: "rice-brown", portion: "extra" }],
    protein: [{ id: "tofu", portion: "regular" }],
    veg: [{ id: "corn", portion: "light" }],
    sauces: [["s-yogurt"], ["s-sour-cream"]],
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
];

// Ids differ (the live bowl prefixes them with useId), so references are compared without prefix.
function norm(name: string, v: string): string {
  if (name === "href" && v.startsWith("#")) return v.replace(/^#[^-]+-/, "#");
  if (name === "fill" && v.startsWith("url(")) return "url(gloss)";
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

const PARTS = ["pile-scale", "shadow", "pile-image", "piece", "edge", "color", "highlight"];

/** What a viewer sees of each C6 layer: its item, portion and every drawn part's geometry. */
function snapshot(root: Element) {
  return Array.from(root.querySelectorAll("[data-layer]"))
    .filter((l) => l.getAttribute("data-leaving") !== "true")
    .map((l) => {
      const layer = l.getAttribute("data-layer") ?? "";
      const parts = Array.from(l.querySelectorAll("[data-part]"))
        .filter((p) => PARTS.includes(p.getAttribute("data-part") ?? ""))
        .map((p) => ({ part: p.getAttribute("data-part"), ...partSnapshot(p) }));
      const images = Array.from(l.querySelectorAll(":scope > image, :scope > circle")).map((p) =>
        partSnapshot(p),
      );
      const paths =
        layer === "steam" ? Array.from(l.querySelectorAll("path")).map((p) => partSnapshot(p)) : [];
      const hit = Array.from(l.querySelectorAll('[data-part="hit"]')).map((p) =>
        p.getAttribute("d"),
      );
      return {
        layer,
        item: l.getAttribute("data-item"),
        portion: l.getAttribute("data-portion"),
        parts,
        images,
        paths,
        hit,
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
  return mountExportBowl(renderBowlSvg(bowl, deriveBowl(bowl), { size: 1080, images: "href" }));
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
      for (const l of live.filter((x) => /^(floor|wedge)-/.test(x.layer))) {
        expect(l.parts.map((p) => p.part).slice(0, 3)).toEqual([
          "pile-scale",
          "shadow",
          "pile-image",
        ]);
      }
      for (const l of live.filter((x) => x.layer.startsWith("sauce-"))) {
        expect(l.parts.map((p) => p.part)).toEqual(["edge", "color", "highlight"]);
      }
      for (const [i, l] of live.entries()) expect(copy[i]).toEqual(l);
    });
  }

  it("draws the mocked pieces, so the comparison covers them", async () => {
    const copy = (await mountExport(BOWLS["full"] as Bowl)).root;
    expect(copy.querySelectorAll('[data-part="piece"]').length).toBeGreaterThan(10);
    expect(copy.querySelectorAll("symbol")).toHaveLength(3 * 3);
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

  it("inlines each piece atlas once, however many frames use it", async () => {
    const { renderBowlSvg, bowlImageSrcs } = await import("../../src/art/export/svg.ts");
    const { deriveBowl } = await import("../../src/lib/derive.ts");
    const bowl = BOWLS["full"] as Bowl;
    const imageData = Object.fromEntries(
      bowlImageSrcs(bowl).map((s) => [
        s,
        s === "/atlas-test.webp" ? "data:image/webp;base64,ATLAS" : "data:,x",
      ]),
    );
    const svg = renderBowlSvg(bowl, deriveBowl(bowl), {
      size: 1000,
      images: "data-uri",
      imageData,
    });
    // Three items share the mocked atlas; each gets its own atlas image, never one per frame.
    expect(svg.split("base64,ATLAS")).toHaveLength(3 + 1);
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
