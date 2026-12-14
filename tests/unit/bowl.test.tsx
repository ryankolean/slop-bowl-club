// T24 bowl stage on the real store (spec: Bowl composition, Animation choreography, Screen readers;
// W18, F04; contracts C6, C7, C9). Reduced motion is forced, so layout and portion changes snap.
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bowl, Step } from "../../src/contracts/domain.ts";
import { initialState } from "../../src/state/reducer.ts";
import type { BowlState, Rejection } from "../../src/state/types.ts";

type BowlMod = typeof import("../../src/components/Bowl/index.ts");
type StoreMod = typeof import("../../src/state/store.tsx");
type UiMod = typeof import("../../src/state/ui.ts");
type ToastMod = typeof import("../../src/components/Toast/store.ts");
type RegistryMod = typeof import("../../src/motion/registry.ts");

let root: Root | null = null;
let B: BowlMod;
let store: StoreMod;
let ui: UiMod;
let toasts: ToastMod;
// The registry instance the freshly imported Bowl plays its exits on (modules reset per test).
let motion: RegistryMod;

const FULL: Bowl = {
  base: [
    { id: "rice-jasmine", portion: "regular" },
    { id: "quinoa", portion: "regular" },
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

type HostProps = {
  bowl: Bowl;
  zone?: "open" | "picked" | "scrolled";
  filteredIds?: string[];
  highlight?: string | null;
  rejection?: Rejection | null;
  onWedge?: (step: Step, id: string) => void;
  onHover?: (key: string | null) => void;
};

const latest: { state: BowlState; overlay: string | null } = { state: initialState, overlay: null };

function Inner(p: HostProps) {
  const { state, live } = store.useBowl();
  const [overlay] = ui.useOverlay();
  useEffect(() => {
    latest.state = state;
    latest.overlay = overlay;
  });
  return (
    <B.Bowl
      bowl={state.bowl}
      live={live}
      zone={p.zone ?? "picked"}
      rejection={p.rejection ?? null}
      highlight={p.highlight ?? null}
      filteredIds={p.filteredIds ?? []}
      onWedge={p.onWedge ?? (() => undefined)}
      {...(p.onHover ? { onHover: p.onHover } : {})}
    />
  );
}

function mount(p: HostProps) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => {
    root?.render(
      <store.BowlProvider initial={{ ...initialState, bowl: p.bowl }}>
        <Inner {...p} />
      </store.BowlProvider>,
    );
  });
}

function q(sel: string): SVGGElement {
  const el = document.querySelector<SVGGElement>(sel);
  if (!el) throw new Error(`no element ${sel}`);
  return el;
}

function layer(id: string): SVGGElement {
  return q(`[data-layer="${id}"]`);
}

function byTestId(id: string): HTMLElement {
  const el = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!el) throw new Error(`no element ${id}`);
  return el;
}

function click(el: Element) {
  act(() => {
    el.dispatchEvent(new MouseEvent("click", { bubbles: true }));
  });
}

function key(el: Element, k: string) {
  act(() => {
    el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
  });
}

/** The Portion scale on a topping's pose: `rotate(r) scale(s)`, or the matrix GSAP writes. */
function scaleOf(g: Element): number {
  const t = g.querySelector('[data-part="pose"]')?.getAttribute("transform") ?? "";
  const s = /scale\(([\d.]+)\)/.exec(t);
  if (s) return Number(s[1]);
  const m = /matrix\(([-\d.e]+)[ ,]+([-\d.e]+)/.exec(t);
  return Math.round(Math.hypot(Number(m?.[1]), Number(m?.[2])) * 1000) / 1000;
}

/** How far the topping's contact shadow reaches, weighted by how dark it is. */
function shadowOf(g: Element): number {
  const e = g.querySelector('[data-part="portion"] > [data-part="shadow"]');
  return Number(e?.getAttribute("rx")) * Number(e?.getAttribute("opacity"));
}

beforeEach(async () => {
  vi.resetModules();
  document.documentElement.dataset["reducedMotion"] = "true";
  B = await import("../../src/components/Bowl/index.ts");
  store = await import("../../src/state/store.tsx");
  ui = await import("../../src/state/ui.ts");
  toasts = await import("../../src/components/Toast/store.ts");
  motion = await import("../../src/motion/registry.ts");
});

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = null;
  document.body.innerHTML = "";
  sessionStorage.clear();
  delete document.documentElement.dataset["reducedMotion"];
});

describe("C6 layer ids", () => {
  it("draws surface, bowl, both floors, a wedge per protein and veg, both sauces and steam, in order", () => {
    mount({ bowl: FULL });
    const ids = [...document.querySelectorAll("[data-layer]")].map((el) =>
      el.getAttribute("data-layer"),
    );
    expect(ids).toEqual([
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

  it("puts proteins first, then veggies, each in pick order, with data-item on every wedge", () => {
    mount({ bowl: FULL });
    const items = [0, 1, 2, 3, 4, 5].map((n) => layer(`wedge-${String(n)}`).dataset["item"]);
    expect(items).toEqual(["chicken-thigh", "tofu", "broccoli", "corn", "edamame", "kimchi"]);
    expect(layer("floor-0").dataset["item"]).toBe("rice-jasmine");
    expect(layer("floor-1").dataset["item"]).toBe("quinoa");
  });

  it("draws nothing for an empty step", () => {
    mount({ bowl: { base: [], protein: [], veg: [], sauces: [] } });
    expect(document.querySelector('[data-layer^="wedge-"]')).toBeNull();
    expect(document.querySelector('[data-layer^="floor-"]')).toBeNull();
    expect(document.querySelector('[data-layer^="sauce-"]')).toBeNull();
    expect(layer("surface")).toBeTruthy();
    expect(layer("steam")).toBeTruthy();
  });

  it("fades the linen into the page with a static radial mask, ids scoped to this bowl (T59)", () => {
    mount({ bowl: FULL });
    const img = layer("surface").querySelector("image");
    const id = /url\(#([^)]+)\)/.exec(img?.getAttribute("mask") ?? "")?.[1] ?? "";
    const rim = document.querySelector('[data-layer="bowl"] clipPath')?.id ?? "";
    expect(id).toBe(rim.replace(/-rim$/, "-linen"));
    const stops = [...(document.getElementById(id)?.querySelectorAll("radialGradient stop") ?? [])];
    expect(stops.map((s) => [s.getAttribute("offset"), s.getAttribute("stop-color")])).toEqual([
      ["0.55", "white"],
      ["1", "black"],
    ]);
  });
});

describe("portions read from the bowl alone", () => {
  it("Light, Regular and Extra differ in pile scale and shadow depth", () => {
    const at = (portion: "light" | "regular" | "extra") => ({
      ...FULL,
      protein: [{ id: "chicken-thigh", portion }],
    });
    const seen: { scale: number; shadow: number }[] = [];
    for (const portion of ["light", "regular", "extra"] as const) {
      mount({ bowl: at(portion) });
      const g = layer("wedge-0");
      expect(g.dataset["portion"]).toBe(portion);
      seen.push({ scale: scaleOf(g), shadow: shadowOf(g) });
      // The contact shadow replaces the blurred drop shadow (T59).
      expect(document.querySelector("feDropShadow")).toBeNull();
      act(() => {
        root?.unmount();
      });
      document.body.innerHTML = "";
    }
    expect(seen.map((s) => s.scale)).toEqual([0.7, 1, 1.15]);
    expect(seen[0]?.shadow).toBeLessThan(seen[1]?.shadow ?? 0);
    expect(seen[1]?.shadow).toBeLessThan(seen[2]?.shadow ?? 0);
  });

  it("a base fills its floor at every portion: the portion reads from the popover and the label", () => {
    mount({ bowl: { ...FULL, base: [{ id: "rice-jasmine", portion: "light" }] } });
    const g = layer("floor-0");
    expect(g.dataset["portion"]).toBe("light");
    expect(g.querySelector('[data-part="pose"]')).toBeNull();
    expect(g.querySelector('[data-part="base-image"]')?.hasAttribute("transform")).toBe(false);
  });
});

describe("screen readers and keyboard", () => {
  it("labels the bowl with its contents, rebuilt per change", () => {
    mount({
      bowl: {
        ...FULL,
        base: FULL.base.slice(0, 1),
        veg: FULL.veg.slice(0, 1),
        sauces: FULL.sauces.slice(0, 1),
      },
    });
    const svg = byTestId("bowl-svg");
    expect(svg.getAttribute("role")).toBe("group");
    expect(svg.getAttribute("aria-label")).toBe(
      "Bowl: jasmine rice, chicken thigh extra, tofu, broccoli light, spicy mayo",
    );
  });

  it("makes each base, wedge and sauce line a focusable button named after its item", () => {
    mount({ bowl: FULL, filteredIds: ["edamame"] });
    const w = layer("wedge-0");
    expect(w.getAttribute("role")).toBe("button");
    expect(w.getAttribute("tabindex")).toBe("0");
    expect(w.getAttribute("aria-label")).toBe("Chicken thigh, extra");
    expect(layer("wedge-4").getAttribute("aria-label")).toBe("Edamame, regular, filtered out");
    expect(layer("floor-0").getAttribute("aria-label")).toBe("Jasmine rice, regular");
    expect(layer("sauce-0").getAttribute("role")).toBe("button");
    expect(layer("sauce-0").getAttribute("aria-label")).toMatch(/ sauce$/);
    expect(layer("steam").getAttribute("aria-hidden")).toBe("true");
  });
});

describe("W18 popover", () => {
  it("tapping a wedge outlines it and opens the popover with name, grams, macros and portion", () => {
    mount({ bowl: FULL });
    click(layer("wedge-0"));
    expect(layer("wedge-0").dataset["selected"]).toBe("true");
    expect(layer("wedge-0").getAttribute("aria-expanded")).toBe("true");
    expect(latest.overlay).toBe("popover");
    const pop = byTestId("popover-bowl");
    expect(pop.getAttribute("aria-label")).toBe("Chicken thigh");
    expect(byTestId("bowl-popover-chicken-thigh").textContent).toContain("Chicken thigh");
    expect(byTestId("bowl-popover-grams").textContent).toMatch(/^\d+ g$/);
    expect(byTestId("bowl-popover-macros").textContent).toMatch(/^\d+ kcal · P\d+ · C\d+ · F\d+$/);
    const extra = q('[data-testid="popover-bowl"] [role="radio"][aria-checked="true"]');
    expect(extra.getAttribute("aria-label")).toBe("Extra");
  });

  it("the portion control in the popover changes the pick's portion", () => {
    mount({ bowl: FULL });
    click(layer("wedge-0"));
    click(q('[data-testid="popover-bowl"] [aria-label="Light"]'));
    expect(latest.state.bowl.protein[0]).toEqual({ id: "chicken-thigh", portion: "light" });
    expect(scaleOf(layer("wedge-0"))).toBe(0.7);
  });

  it("Remove takes the pick out and offers Undo in a toast", () => {
    mount({ bowl: FULL });
    click(layer("wedge-1"));
    click(byTestId("bowl-popover-remove"));
    expect(latest.state.bowl.protein.map((p) => p.id)).toEqual(["chicken-thigh"]);
    expect(byTestId("bowl-svg").getAttribute("aria-label")).not.toContain("tofu");
    const t = toasts.currentToast();
    expect(t?.text).toBe("Removed tofu");
    expect(t?.hold).toBe("long");
    act(() => {
      t?.undo?.();
    });
    expect(latest.state.bowl.protein.map((p) => p.id)).toEqual(["chicken-thigh", "tofu"]);
  });

  it("Swap closes the popover and asks to jump to the item's step", () => {
    const onWedge = vi.fn();
    mount({ bowl: FULL, onWedge });
    click(layer("wedge-3"));
    click(byTestId("bowl-popover-swap"));
    expect(onWedge).toHaveBeenCalledWith("veg", "corn");
    expect(latest.overlay).toBeNull();
  });

  it("opens from the keyboard and Esc returns focus to the wedge", () => {
    mount({ bowl: FULL });
    const w = layer("wedge-2");
    act(() => {
      w.focus();
    });
    key(w, "Enter");
    const pop = byTestId("popover-bowl");
    expect(pop.contains(document.activeElement)).toBe(true);
    key(document.activeElement ?? pop, "Escape");
    expect(latest.overlay).toBeNull();
    expect(document.activeElement).toBe(layer("wedge-2"));
  });

  it("a sauce line opens its own popover with Remove", () => {
    mount({ bowl: FULL });
    click(layer("sauce-1"));
    expect(byTestId("bowl-popover-sauce-1").textContent).toContain("Soy sauce");
    click(byTestId("bowl-popover-remove"));
    expect(latest.state.bowl.sauces).toHaveLength(1);
    expect(toasts.currentToast()?.text).toBe("Removed sauce");
  });

  it("a collapsed bowl opens nothing and takes no tab stops", () => {
    mount({ bowl: FULL, zone: "scrolled" });
    expect(layer("wedge-0").getAttribute("tabindex")).toBe("-1");
    click(layer("wedge-0"));
    expect(document.querySelector('[data-testid="popover-bowl"]')).toBeNull();
    expect(latest.overlay).toBeNull();
  });
});

describe("filtered, highlighted and hovered wedges", () => {
  it("a filtered item gets the dashed outline state and the badge", () => {
    mount({ bowl: FULL, filteredIds: ["edamame"] });
    expect(layer("wedge-4").dataset["filtered"]).toBe("true");
    expect(byTestId("bowl-badge-edamame")).toBeTruthy();
    expect(layer("wedge-3").dataset["filtered"]).toBe("false");
    expect(document.querySelectorAll('[data-testid^="bowl-badge-"]')).toHaveLength(1);
  });

  it("highlights the wedge whose card is hovered and reports wedge hovers", () => {
    const onHover = vi.fn();
    mount({ bowl: FULL, highlight: "veg:corn", onHover });
    expect(layer("wedge-3").dataset["highlight"]).toBe("true");
    expect(layer("wedge-2").dataset["highlight"]).toBe("false");
    act(() => {
      layer("wedge-1").dispatchEvent(new MouseEvent("pointerover", { bubbles: true }));
    });
    act(() => {
      layer("wedge-1").dispatchEvent(new MouseEvent("pointerout", { bubbles: true }));
    });
    expect(onHover.mock.calls).toEqual([["protein:tofu"], [null]]);
  });
});

describe("sauce drawing", () => {
  it("paints each drizzle as one level wave, sauce 2 thinner, lower and to the right", () => {
    mount({
      bowl: {
        ...FULL,
        sauces: [
          ["s-kewpie", "s-sriracha"],
          ["s-kewpie", "s-lime"],
        ],
      },
    });
    const parts = (n: number) =>
      [...layer(`sauce-${String(n)}`).querySelectorAll("[data-part]")].map((p) =>
        p.getAttribute("data-part"),
      );
    expect(parts(0)).toEqual([
      "reveal",
      "hit",
      "drizzle",
      "stain",
      "contact",
      "edge",
      "band",
      "color",
      "highlight",
      "tip",
    ]);
    const points = (n: number) =>
      (
        layer(`sauce-${String(n)}`)
          .querySelector('[data-part="color"]')
          ?.getAttribute("d") ?? ""
      )
        .slice(1)
        .split("L")
        .map((q) => q.split(" ").map(Number));
    const p0 = points(0);
    const p1 = points(1);
    const mean = (ps: number[][], i: number) => ps.reduce((t, q) => t + (q[i] ?? 0), 0) / ps.length;
    // Level across the middle: it runs left to right and stays near the bowl's center height.
    expect(p0[0]?.[0]).toBeLessThan(300);
    expect(p0.at(-1)?.[0]).toBeGreaterThan(700);
    expect(Math.abs(mean(p0, 1) - 500)).toBeLessThan(60);
    // Sauce 2: offset right and lower, so the two weave as a pair.
    expect(mean(p1, 0)).toBeGreaterThan(mean(p0, 0));
    expect(mean(p1, 1)).toBeGreaterThan(mean(p0, 1));
    const width = (n: number) =>
      Number(
        layer(`sauce-${String(n)}`)
          .querySelector('[data-part="band"]')
          ?.getAttribute("stroke-width"),
      );
    expect(width(1) / width(0)).toBeCloseTo(0.75, 2);
    const color = layer("sauce-0").querySelector('[data-part="color"]');
    const edge = layer("sauce-0").querySelector('[data-part="edge"]');
    expect(color?.getAttribute("stroke")).toMatch(/^#[0-9a-f]{6}$/);
    expect(edge?.getAttribute("stroke")).not.toBe(color?.getAttribute("stroke"));
    expect(color?.getAttribute("stroke-linecap")).toBe("round");
    // The bottle tip shows only while the wave is drawn.
    expect(layer("sauce-0").querySelector('[data-part="tip"]')?.getAttribute("opacity")).toBe("0");
    // The reveal mask is the only thing holding the paint back.
    const drizzle = layer("sauce-0").querySelector('[data-part="drizzle"]');
    expect(drizzle?.getAttribute("mask")).toMatch(/^url\(#.+-reveal\)$/);
  });

  it("pools a dollop sauce in the center with a radial highlight", () => {
    mount({ bowl: { ...FULL, sauces: [["s-yogurt", "s-dill", "s-garlic"]] } });
    const parts = [...layer("sauce-0").querySelectorAll("[data-part]")].map((p) =>
      p.getAttribute("data-part"),
    );
    expect(parts).toEqual(["edge", "color", "highlight"]);
    expect(layer("sauce-0").querySelector('[data-part="highlight"]')?.getAttribute("fill")).toMatch(
      /^url\(#/,
    );
  });
});

describe("exit", () => {
  it("removing a pick drops its wedge once the C7 exit resolves", async () => {
    mount({ bowl: FULL });
    click(layer("wedge-1"));
    click(byTestId("bowl-popover-remove"));
    // The exit animates (T25): the wedge stays drawn as a leaving copy until it ends.
    expect(document.querySelector('[data-leaving="true"]')).not.toBeNull();
    await act(async () => {
      motion.finishAll();
      await new Promise((r) => setTimeout(r, 0));
    });
    expect(
      [...document.querySelectorAll("[data-layer^='wedge-']")].map((w) =>
        w.getAttribute("data-item"),
      ),
    ).toEqual(["chicken-thigh", "broccoli", "corn", "edamame", "kimchi"]);
    expect(document.querySelector('[data-leaving="true"]')).toBeNull();
    // The bowl took focus back, since the wedge that opened the popover is gone.
    expect(document.activeElement).toBe(byTestId("bowl-svg"));
  });
});
