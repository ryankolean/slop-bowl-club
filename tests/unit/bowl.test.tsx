// T24 bowl stage on the real store (spec: Bowl composition, Animation choreography, Screen readers;
// W18, F04; contracts C6, C7, C9). Reduced motion is forced, so layout and portion changes snap.
import { act, useEffect } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BOWL } from "../../src/art/types.ts";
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

type Dispatch = ReturnType<StoreMod["useBowl"]>["dispatch"];
const latest: { state: BowlState; overlay: string | null; dispatch: Dispatch } = {
  state: initialState,
  overlay: null,
  dispatch: () => undefined,
};

function Inner(p: HostProps) {
  const { state, live, dispatch } = store.useBowl();
  const [overlay] = ui.useOverlay();
  useEffect(() => {
    latest.dispatch = dispatch;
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
  const e = g.querySelector('[data-part="spot"] > [data-part="shadow"]');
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
  it("draws surface, bowl, both floors, a wedge per protein and veg, both sauces and steam, back to front", () => {
    mount({ bowl: FULL });
    const ids = [...document.querySelectorAll("[data-layer]")].map((el) =>
      el.getAttribute("data-layer"),
    );
    expect(ids).toEqual([
      "surface",
      "bowl",
      "floor-0",
      "floor-1",
      ...["wedge-0", "wedge-5", "wedge-1", "wedge-4", "wedge-2", "wedge-3"],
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

  it("stands on a table shadow and clips every food layer once, ids scoped to this bowl", () => {
    mount({ bowl: FULL });
    expect(layer("surface").querySelector("ellipse")).toBeTruthy();
    expect(document.querySelector('image[href*="linen"]')).toBeNull();
    const food = document.querySelectorAll('[data-part="food"]');
    expect(food).toHaveLength(1);
    const id = /url\(#([^)]+)\)/.exec(food[0]?.getAttribute("clip-path") ?? "")?.[1] ?? "";
    expect(document.getElementById(id)?.localName).toBe("clipPath");
    expect(food[0]?.querySelectorAll("[data-layer]")).toHaveLength(10);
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

  const badge = () => byTestId("bowl-badge-tofu");
  const sauced = (first: string) => ({ ...FULL, sauces: [[first], ["s-soy"]] });

  it.each(["s-ketchup", "s-yogurt", "s-tahini", "s-honey-base", "s-soy"])(
    "draws the badge over every sauce and out of the way of taps, with %s",
    (id) => {
      mount({ bowl: sauced(id), filteredIds: ["tofu"] });
      const sauces = document.querySelectorAll('[data-layer^="sauce-"]');
      expect(sauces).toHaveLength(2);
      for (const shape of [badge(), badge().nextElementSibling]) {
        for (const sauce of sauces)
          expect(sauce.compareDocumentPosition(shape as Element)).toBe(
            Node.DOCUMENT_POSITION_FOLLOWING,
          );
        expect(shape?.getAttribute("pointer-events")).toBe("none");
      }
    },
  );

  it("opens the topping under a tapped badge, even where a sauce takes the tap", () => {
    mount({ bowl: sauced("s-tahini"), filteredIds: ["tofu"] });
    badge().getBoundingClientRect = () => new DOMRect(100, 100, 12, 12);
    const tap = (clientX: number) => {
      act(() => {
        layer("sauce-0").dispatchEvent(
          new MouseEvent("click", { bubbles: true, clientX, clientY: 106 }),
        );
      });
    };
    tap(106);
    expect(layer("wedge-1").dataset["selected"]).toBe("true");
    expect(layer("sauce-0").dataset["selected"]).toBe("false");
    tap(120);
    expect(layer("sauce-0").dataset["selected"]).toBe("true");
  });

  it("opens the topping whose badge is on top where two badges overlap", () => {
    mount({ bowl: sauced("s-tahini"), filteredIds: ["chicken-thigh", "tofu"] });
    const badges = [...document.querySelectorAll<SVGElement>("circle[data-badge]")];
    expect(badges).toHaveLength(2);
    for (const b of badges) b.getBoundingClientRect = () => new DOMRect(100, 100, 12, 12);
    act(() => {
      layer("sauce-0").dispatchEvent(
        new MouseEvent("click", { bubbles: true, clientX: 106, clientY: 106 }),
      );
    });
    // The last one drawn covers the others.
    expect(q('[data-selected="true"]').dataset["key"]).toBe(badges.at(-1)?.dataset["badge"]);
  });

  it("keeps the badge with its topping while that glides, waits or fades", async () => {
    mount({ bowl: sauced("s-tahini"), filteredIds: ["tofu"] });
    const spot = layer("wedge-1").querySelector('[data-part="spot"]');
    expect(badge().getAttribute("transform")).toBe(spot?.getAttribute("transform"));
    spot?.setAttribute("transform", "translate(12 34)");
    layer("wedge-1").style.opacity = "0.5";
    await Promise.resolve();
    for (const shape of [badge(), badge().nextElementSibling as SVGElement]) {
      expect(shape.getAttribute("transform")).toBe("translate(12 34)");
      expect(shape.style.opacity).toBe("0.5");
    }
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
  const PAIR = [["s-yogurt", "s-dill", "s-garlic"], ["s-soy"]];
  const parts = (n: number) =>
    [...layer(`sauce-${String(n)}`).querySelectorAll("[data-part]")].map((p) =>
      p.getAttribute("data-part"),
    );

  it("draws each sauce's own look, in parts the motion can move", () => {
    mount({ bowl: { ...FULL, sauces: PAIR } });
    const look = (n: number) =>
      layer(`sauce-${String(n)}`)
        .querySelector("[data-look]")
        ?.getAttribute("data-look");
    expect([look(0), look(1)]).toEqual(["mound", "wet"]);
    expect(new Set(parts(0))).toEqual(new Set(["hit", "body", "highlight"]));
    expect(parts(1)).toEqual(expect.arrayContaining(["hit", "body", "drips", "highlight"]));
  });

  it("paints flat, opaque shapes: no filter, mask or gradient", () => {
    mount({ bowl: { ...FULL, sauces: PAIR } });
    for (const n of [0, 1]) {
      const el = layer(`sauce-${String(n)}`);
      expect(el.querySelector("filter, mask, radialGradient, linearGradient")).toBeNull();
      expect(el.outerHTML).not.toMatch(/filter[=:(]|url\(|mix-blend/);
    }
  });

  it("gives each sauce one see-through tap area a finger wide", () => {
    mount({ bowl: { ...FULL, sauces: PAIR } });
    for (const n of [0, 1]) {
      const hits = layer(`sauce-${String(n)}`).querySelectorAll('[data-part="hit"]');
      expect(hits).toHaveLength(1);
      expect(hits[0]?.getAttribute("fill")).toBe("transparent");
      // 44 px on the 176 px bowl of a 375 px phone.
      for (const side of ["width", "height"]) {
        expect((Number(hits[0]?.getAttribute(side)) * 176) / 1000).toBeGreaterThanOrEqual(44);
      }
    }
  });

  it("has an outline for focus on the sauce itself, not on its tap area, at no extra node", () => {
    const looks = [["s-ketchup"], ["s-yogurt"], ["s-tahini"], ["s-honey-base"], ["s-soy"]];
    for (const sauce of looks) {
      mount({ bowl: { ...FULL, sauces: [sauce] } });
      const outlined = [...layer("sauce-0").querySelectorAll('[class*="utline"]')];
      expect(outlined.length, sauce.join()).toBeGreaterThan(0);
      for (const el of outlined) {
        expect(el.tagName).toBe("path");
        expect(el.closest("[data-look]")).not.toBeNull();
      }
      act(() => root?.unmount());
      document.body.replaceChildren();
    }
  });

  it("shows the states a topping shows: selected, highlighted and filtered out", () => {
    mount({ bowl: FULL, highlight: "sauce:1", filteredIds: ["s-soy"] });
    expect(layer("sauce-0").dataset["highlight"]).toBe("false");
    expect(layer("sauce-1").dataset["highlight"]).toBe("true");
    expect(layer("sauce-0").dataset["filtered"]).toBe("false");
    expect(layer("sauce-1").dataset["filtered"]).toBe("true");
    expect(layer("sauce-1").getAttribute("aria-label")).toMatch(/ sauce, filtered out$/);
    click(layer("sauce-0"));
    expect(layer("sauce-0").dataset["selected"]).toBe("true");
  });

  it("repeats no id", () => {
    mount({ bowl: { ...FULL, sauces: PAIR } });
    const ids = [...document.querySelectorAll("[id]")].map((el) => el.id);
    expect(new Set(ids).size).toBe(ids.length);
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
    ).toEqual(["chicken-thigh", "kimchi", "broccoli", "edamame", "corn"]);
    expect(document.querySelector('[data-leaving="true"]')).toBeNull();
    // The next part in tab order took focus, since the wedge that opened the popover is gone.
    expect(document.activeElement).toBe(q('[data-key="veg:edamame"]'));
  });

  it("a topping being removed leaves in its own place in the drawing order", () => {
    mount({ bowl: FULL });
    toggle("protein", "chicken-thigh");
    const drawn = [...document.querySelectorAll('[data-layer^="wedge-"]')].map((w) =>
      w.getAttribute("data-key"),
    );
    expect(drawn).toEqual([
      "protein:chicken-thigh:out",
      "protein:tofu",
      "veg:kimchi",
      "veg:broccoli",
      "veg:edamame",
      "veg:corn",
    ]);
  });
});

function toggle(step: Step, id: string) {
  act(() => {
    latest.dispatch({ type: "toggle", step, id });
  });
}

function focus(sel: string): SVGGElement {
  const el = q(sel);
  act(() => {
    el.focus();
  });
  return el;
}

describe("focus while the drawing order changes", () => {
  it("tab order follows drawing order, the summary stays in pick order", () => {
    mount({ bowl: FULL });
    const stops = [...document.querySelectorAll('[data-testid="bowl-svg"] [tabindex="0"]')];
    expect(stops.map((el) => el.getAttribute("data-key"))).toEqual([
      "base:rice-jasmine",
      "base:quinoa",
      "protein:chicken-thigh",
      "veg:kimchi",
      "protein:tofu",
      "veg:edamame",
      "veg:broccoli",
      "veg:corn",
      "sauce:0",
      "sauce:1",
    ]);
    expect(byTestId("bowl-svg").getAttribute("aria-label")).toMatch(
      /chicken thigh extra, tofu, broccoli light, corn, edamame, kimchi, /,
    );
  });

  it("focus survives a reorder", () => {
    mount({ bowl: { ...FULL, veg: FULL.veg.slice(0, 1) } });
    const order = () =>
      [...document.querySelectorAll('[data-layer^="wedge-"]')].map((w) =>
        w.getAttribute("data-key"),
      );
    expect(order().indexOf("veg:broccoli")).toBe(1);
    const w = focus('[data-key="veg:broccoli"]');
    toggle("veg", "corn");
    expect(order().indexOf("veg:broccoli")).toBe(3);
    expect(document.activeElement).toBe(w);
    const first = focus('[data-key="protein:tofu"]');
    toggle("veg", "edamame");
    toggle("veg", "kimchi");
    expect(document.activeElement).toBe(first);
  });

  it("removing the focused topping moves focus to a control, never body", () => {
    mount({ bowl: { ...FULL, base: [], sauces: [] } });
    // From outside the bowl (Undo, a filter's Remove): the next part in tab order takes over.
    focus('[data-key="protein:tofu"]');
    toggle("protein", "tofu");
    expect(document.activeElement).toBe(q('[data-key="veg:edamame"]'));
    // The last part in tab order hands over to the one before it.
    focus('[data-key="veg:corn"]');
    toggle("veg", "corn");
    expect(document.activeElement?.getAttribute("role")).toBe("button");
    expect(document.activeElement?.getAttribute("data-leaving")).toBeNull();
    // Nothing left: the bowl itself.
    toggle("protein", "chicken-thigh");
    toggle("veg", "broccoli");
    toggle("veg", "edamame");
    focus('[data-key="veg:kimchi"]');
    toggle("veg", "kimchi");
    expect(document.activeElement).toBe(byTestId("bowl-svg"));
  });

  it("does not pull focus back once the last focused part is gone", () => {
    mount({ bowl: { base: [], protein: [], veg: FULL.veg.slice(-1), sauces: [] } });
    focus('[data-key="veg:kimchi"]');
    toggle("veg", "kimchi");
    expect(document.activeElement).toBe(byTestId("bowl-svg"));
    act(() => {
      byTestId("bowl-svg").blur();
    });
    expect(document.activeElement).toBe(document.body);
    // Later picks and edits redraw the bowl; the person's focus is theirs.
    toggle("protein", "tofu");
    expect(document.activeElement).toBe(document.body);
    toggle("veg", "kimchi");
    expect(document.activeElement).toBe(document.body);
  });

  it("does not pull focus back after a removal in the collapsed bowl", () => {
    mount({ bowl: FULL, zone: "scrolled" });
    focus('[data-key="protein:tofu"]');
    toggle("protein", "tofu");
    expect(document.activeElement).toBe(byTestId("bowl-svg"));
    act(() => {
      byTestId("bowl-svg").blur();
    });
    toggle("veg", "corn");
    expect(document.activeElement).toBe(document.body);
  });

  it("leaves focus alone when it is outside the bowl", () => {
    mount({ bowl: FULL });
    const other = document.createElement("button");
    document.body.append(other);
    focus('[data-key="protein:tofu"]');
    other.focus();
    toggle("protein", "tofu");
    expect(document.activeElement).toBe(other);
  });
});

describe("full motion: the shadow and front strip scale with the food", () => {
  const num = (t: string | null | undefined) => {
    const m = /scale\(([\d.]+)\)/.exec(t ?? "");
    return m ? Number(m[1]) : 1;
  };
  const read = (sel: string) => {
    const g = q(sel);
    const part = (s: string) => g.querySelector(s)?.getAttribute("transform");
    return {
      pose: num(part('[data-part="pose"]')),
      rot: /rotate\(([-\d.]+)\)/.exec(part('[data-part="pose"]') ?? "")?.[1],
      shadow: num(part('[data-part="shadow"]')),
      front: num(part("clipPath[id$='-front'] > path")),
    };
  };
  const settle = async () => {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 450));
    });
  };

  beforeEach(() => {
    delete document.documentElement.dataset["reducedMotion"];
  });

  it("when Portion changes, from the old size to exactly the static bowl", async () => {
    mount({ bowl: { ...FULL, protein: [{ id: "tofu", portion: "extra" }] } });
    act(() => {
      latest.dispatch({ type: "portion", step: "protein", id: "tofu", portion: "light" });
    });
    const sel = '[data-key="protein:tofu"]';
    const start = read(sel);
    expect(start.pose).toBeCloseTo(1.15, 2);
    expect(start.shadow).toBeCloseTo(1.15 / 0.7, 2);
    expect(start.front).toBeCloseTo(1.15 / 0.7, 2);
    await settle();
    expect(read(sel)).toMatchObject({ pose: 0.7, shadow: 1, front: 1 });
    const g = q(sel);
    expect(g.querySelector('[data-part="shadow"]')?.hasAttribute("transform")).toBe(false);
    expect(g.querySelector("clipPath[id$='-front'] > path")?.hasAttribute("transform")).toBe(false);
  });

  it("when the ring changes size, without turning", async () => {
    mount({ bowl: { ...FULL, protein: [{ id: "tofu", portion: "regular" }], veg: [] } });
    toggle("veg", "corn");
    toggle("veg", "kimchi");
    const sel = '[data-key="protein:tofu"]';
    const start = read(sel);
    expect(start.pose).toBeGreaterThan(1);
    expect(start.shadow).toBeCloseTo(start.pose, 2);
    expect(start.front).toBeCloseTo(start.pose, 2);
    await settle();
    expect(read(sel)).toEqual({ pose: 1, rot: start.rot, shadow: 1, front: 1 });
  });

  it("when Portion changes in the middle of a glide, it still ends at the new portion", async () => {
    mount({ bowl: { ...FULL, protein: [{ id: "tofu", portion: "extra" }] } });
    toggle("veg", "corn");
    act(() => {
      latest.dispatch({ type: "portion", step: "protein", id: "tofu", portion: "light" });
    });
    const sel = '[data-key="protein:tofu"]';
    expect(read(sel).pose).toBeCloseTo(1.15, 2);
    await settle();
    expect(read(sel)).toMatchObject({ pose: 0.7, shadow: 1, front: 1 });
  });

  it("when a portion and the layout change together, it ends at the new portion", async () => {
    mount({ bowl: { ...FULL, protein: [{ id: "tofu", portion: "extra" }] } });
    act(() => {
      latest.dispatch({ type: "portion", step: "protein", id: "tofu", portion: "light" });
      latest.dispatch({ type: "toggle", step: "veg", id: "corn" });
    });
    await settle();
    expect(read('[data-key="protein:tofu"]')).toMatchObject({ pose: 0.7, shadow: 1, front: 1 });
  });
});

describe("full motion: a sauce with its topping", () => {
  const TWO: Bowl = {
    base: [{ id: "rice-jasmine", portion: "regular" }],
    protein: [{ id: "chicken-thigh", portion: "regular" }],
    veg: [],
    sauces: [["s-tahini"]],
  };
  /** An element and all in it, whatever order React wrote its attributes in. */
  const written = (e: Element): string =>
    `${e.tagName} ${Array.from(e.attributes, (x) => `${x.name}="${x.value}"`)
      .sort()
      .join(" ")} [${Array.from(e.children, written).join(" ")}]`;
  /** What the static bowl draws for the sauces now, from a second bowl that never moved. */
  const still = (): string[] => {
    const host = document.createElement("div");
    const other = createRoot(host);
    document.documentElement.dataset["reducedMotion"] = "true";
    act(() => {
      other.render(
        <store.BowlProvider initial={{ ...initialState, bowl: latest.state.bowl }}>
          <Inner bowl={latest.state.bowl} />
        </store.BowlProvider>,
      );
    });
    const drawn = [...host.querySelectorAll('[data-layer^="sauce-"]')].map(written);
    act(() => {
      other.unmount();
    });
    delete document.documentElement.dataset["reducedMotion"];
    return drawn;
  };
  const drawn = () => [...document.querySelectorAll('[data-layer^="sauce-"]')].map(written);
  const place = (n = 0) =>
    layer(`sauce-${String(n)}`)
      .querySelector("[data-look]")
      ?.getAttribute("transform")
      ?.trim();
  const wait = async (ms: number) => {
    await act(async () => {
      await new Promise((r) => setTimeout(r, ms));
    });
  };
  const change = (sauces: Bowl["sauces"]) => {
    act(() => {
      latest.dispatch({ type: "load", source: "surprise", bowl: { ...latest.state.bowl, sauces } });
    });
  };
  const pouring = () => document.querySelector("[data-pour]") !== null;

  beforeEach(() => {
    delete document.documentElement.dataset["reducedMotion"];
  });

  it("glides with the topping in the same reflow, and is not poured again", async () => {
    mount({ bowl: TWO });
    const before = place();
    toggle("veg", "corn");
    // Both start where they were and end together.
    expect(place()).toBe(before);
    expect(pouring()).toBe(false);
    await wait(150);
    const mid = place();
    expect(mid).not.toBe(before);
    expect(mid).not.toBe(/ transform="([^"]+)"/.exec(still()[0] ?? "")?.[1]);
    await wait(700);
    expect(drawn()).toEqual(still());
  });

  it("settles onto its next topping when its own is removed", async () => {
    mount({ bowl: { ...TWO, veg: [{ id: "corn", portion: "regular" }] } });
    const before = place();
    toggle("protein", "chicken-thigh");
    expect(place()).toBe(before);
    expect(pouring()).toBe(false);
    await wait(900);
    expect(place()).not.toBe(before);
    expect(drawn()).toEqual(still());
  });

  it("settles onto the base when its last topping is removed", async () => {
    mount({ bowl: TWO });
    toggle("protein", "chicken-thigh");
    await wait(900);
    expect(layer("sauce-0").querySelector("[data-look]")?.getAttribute("data-pool")).toBe("puddle");
    expect(drawn()).toEqual(still());
  });

  it("grows with its topping when the portion changes", async () => {
    mount({ bowl: TWO });
    const before = place();
    act(() => {
      latest.dispatch({ type: "portion", step: "protein", id: "chicken-thigh", portion: "extra" });
    });
    expect(place()).toBe(before);
    await wait(400);
    expect(place()).not.toBe(before);
    expect(drawn()).toEqual(still());
  });

  it("pours an edited sauce over the old one, which goes once it is covered", async () => {
    mount({ bowl: TWO });
    change([["s-soy"]]);
    const under = q("[data-under]");
    expect(under.nextElementSibling).toBe(layer("sauce-0").querySelector("[data-look]"));
    expect(under.querySelector("[data-part], [class], [id]")).toBeNull();
    expect(pouring()).toBe(true);
    await wait(900);
    expect(document.querySelector("[data-under], [data-pour]")).toBeNull();
    expect(drawn()).toEqual(still());
  });

  it("stays put when its topping's move is undone before the first frame", async () => {
    mount({ bowl: TWO });
    for (const portion of ["extra", "regular"] as const) {
      act(() => {
        latest.dispatch({ type: "portion", step: "protein", id: "chicken-thigh", portion });
      });
    }
    await wait(400);
    expect(drawn()).toEqual(still());
  });

  it("the sauce that stays when the first is removed glides over, and is not poured again", async () => {
    mount({
      bowl: {
        ...TWO,
        veg: [{ id: "corn", portion: "regular" }],
        sauces: [["s-tahini"], ["s-soy"]],
      },
    });
    const before = place(1);
    act(() => {
      latest.dispatch({ type: "sauceRemove", index: 0 });
    });
    expect(place()).toBe(before);
    expect(pouring()).toBe(false);
    await wait(500);
    expect(drawn()).toEqual(still());
  });

  // Every change that can cut a pour short, 200 ms into it.
  const CUTS: Record<string, () => void> = {
    "another sauce": () => {
      change([["s-yogurt"]]);
    },
    "the sauce's removal": () => {
      change([]);
    },
    "its topping's removal": () => {
      toggle("protein", "chicken-thigh");
    },
    "a new topping": () => {
      toggle("veg", "corn");
    },
    "a portion change": () => {
      act(() => {
        latest.dispatch({
          type: "portion",
          step: "protein",
          id: "chicken-thigh",
          portion: "light",
        });
      });
    },
    "a second sauce": () => {
      change([["s-honey-base"], ["s-soy"]]);
    },
    undo: () => {
      act(() => {
        latest.dispatch({ type: "undo" });
      });
    },
    "a jump to the end": () => {
      act(() => {
        motion.finishAll();
      });
    },
  };
  it.each(Object.keys(CUTS))("a pour cut short by %s leaves only the static bowl", async (cut) => {
    mount({ bowl: { ...TWO, sauces: [] } });
    change([["s-honey-base"]]);
    await wait(200);
    expect(pouring()).toBe(true);
    CUTS[cut]?.();
    await wait(1300);
    expect(document.querySelector("[data-pour], [data-under], [mask*='sauce-pour']")).toBeNull();
    expect(drawn()).toEqual(still());
  });

  it("a full step's wobble lets the pour run on", async () => {
    mount({ bowl: { ...TWO, sauces: [] } });
    change([["s-tahini"]]);
    act(() => {
      root?.render(
        <store.BowlProvider initial={initialState}>
          <Inner
            bowl={TWO}
            rejection={{ target: { kind: "step", step: "veg" }, reason: "full", at: 1 }}
          />
        </store.BowlProvider>,
      );
    });
    expect(pouring()).toBe(true);
    await wait(900);
    expect(drawn()).toEqual(still());
  });

  it("pours a second sauce like the first, which stays where it is", async () => {
    mount({ bowl: TWO });
    const before = place();
    change([["s-tahini"], ["s-tahini"]]);
    expect(place()).toBe(before);
    expect(layer("sauce-0").querySelector("[data-pour]")).toBeNull();
    expect(layer("sauce-1").querySelector("[data-pour]")).not.toBeNull();
    await wait(900);
    expect(drawn()).toEqual(still());
  });

  it("pours a sauce edited into a copy of the other over the old one", async () => {
    mount({ bowl: { ...TWO, sauces: [["s-tahini"], ["s-soy"]] } });
    const before = place();
    change([["s-tahini"], ["s-tahini"]]);
    expect(place()).toBe(before);
    expect(layer("sauce-0").querySelector("[data-pour]")).toBeNull();
    expect(layer("sauce-1").querySelector("[data-pour]")).not.toBeNull();
    expect(layer("sauce-1").querySelector("[data-under]")).not.toBeNull();
    await wait(900);
    expect(drawn()).toEqual(still());
  });

  it("pours two new sauces one after the other, neither popping in", async () => {
    mount({ bowl: { ...TWO, sauces: [] } });
    change([["s-honey-base"], ["s-soy"]]);
    const pours = () => [0, 1].map((n) => layer(`sauce-${String(n)}`).querySelector("[data-pour]"));
    expect(pours()).not.toContain(null);
    await wait(150);
    expect(pours()).not.toContain(null);
    await wait(1200);
    expect(pours()).toEqual([null, null]);
    expect(drawn()).toEqual(still());
  });

  it("leaves nothing running when the bowl goes in the middle of a pour", async () => {
    const { gsap } = await import("gsap");
    mount({ bowl: { ...TWO, sauces: [] } });
    change([["s-tahini"], ["s-soy"]]);
    await wait(150);
    expect(pouring()).toBe(true);
    act(() => {
      root?.unmount();
    });
    root = null;
    expect(document.querySelector("[data-pour], [data-under]")).toBeNull();
    expect(gsap.globalTimeline.getChildren()).toEqual([]);
  });

  it("a filter badge follows its topping while a sauce pours on it, and when that is cut short", async () => {
    mount({ bowl: { ...TWO, sauces: [] }, filteredIds: ["chicken-thigh"] });
    const badge = () => q('[data-badge="protein:chicken-thigh"]').getAttribute("transform");
    const spot = () =>
      q('[data-key="protein:chicken-thigh"] [data-part="spot"]').getAttribute("transform");
    const before = spot();
    change([["s-tahini"]]);
    for (let i = 0; i < 10; i++) {
      expect(pouring()).toBe(true);
      expect(badge()).toBe(spot());
      await wait(16);
    }
    toggle("veg", "corn");
    for (let i = 0; i < 30; i++) {
      await wait(16);
      expect(badge()).toBe(spot());
    }
    expect(spot()).not.toBe(before);
  });

  describe("between the base and a topping, or onto a new one", () => {
    const BARE: Bowl = { ...TWO, protein: [] };
    const CORN: Bowl = { ...BARE, veg: [{ id: "corn", portion: "regular" }] };
    /** How much of the sauce shows: the more solid of its new drawing and the copy of its old one. */
    const seen = () => {
      const l = layer("sauce-0");
      /** The share of its drawn opacity that an element shows, with the fullest of its parts. */
      const alone = (e: SVGElement) =>
        e.getAttribute("visibility") === "hidden"
          ? 0
          : Number(e.style.opacity || 1) /
            (e.style.opacity ? Number(e.getAttribute("opacity") ?? 1) : 1);
      const share = (e: SVGElement | null) =>
        e
          ? alone(e) *
            Math.max(...Array.from(e.children, (c) => (c instanceof SVGElement ? alone(c) : 0)))
          : 0;
      const copy = l.querySelector<SVGElement>("[data-under]");
      const now = l.querySelector<SVGElement>("[data-look]");
      return { most: Math.max(share(copy), share(now)), now: share(now), copy: copy !== null };
    };
    /** Whether a topping is down: its contact shadow shows from the moment it lands. */
    const down = (key: string) =>
      q(`[data-key="${key}"]`).style.opacity !== "0" &&
      q(`[data-key="${key}"] [data-part="shadow"]`).style.opacity !== "0";
    /** Follows the sauce for `ms`, about every frame. */
    const follow = async (key: string, ms: number) => {
      const frames: (ReturnType<typeof seen> & { at: string; down: boolean })[] = [];
      const from = performance.now();
      while (performance.now() - from < ms) {
        frames.push({ ...seen(), at: place() ?? "", down: down(key) });
        await wait(8);
      }
      return frames;
    };

    it("lies on the base until the first topping lands, then climbs it without a gap", async () => {
      mount({ bowl: BARE });
      const before = place();
      toggle("protein", "chicken-thigh");
      const frames = await follow("protein:chicken-thigh", 1300);
      const waiting = frames.filter((f) => !f.down);
      expect(waiting.length).toBeGreaterThan(3);
      for (const f of waiting) expect(f).toMatchObject({ most: 1, now: 0, copy: true, at: before });
      expect(Math.min(...frames.map((f) => f.most))).toBeGreaterThan(0.9);
      expect(frames.some((f) => f.copy && f.now > 0 && f.now < 1)).toBe(true);
      expect(document.querySelector("[data-under], [data-pour]")).toBeNull();
      expect(drawn()).toEqual(still());
    });

    it("sinks onto the base without a gap when the last topping goes", async () => {
      mount({ bowl: TWO });
      toggle("protein", "chicken-thigh");
      const shares: number[] = [];
      for (let i = 0; i < 40; i++) {
        shares.push(seen().most);
        await wait(8);
      }
      expect(Math.min(...shares)).toBeGreaterThan(0.9);
      await wait(500);
      expect(document.querySelector("[data-under]")).toBeNull();
      expect(drawn()).toEqual(still());
    });

    it("stays on its topping until the new one it goes to has landed", async () => {
      mount({ bowl: CORN });
      const spot = () => q('[data-key="veg:corn"] [data-part="spot"]').getAttribute("transform");
      const [x0 = 0, y0 = 0] = (spot()?.match(/-?[\d.]+/g) ?? []).map(Number);
      const [sx = 0, sy = 0] = (place()?.match(/-?[\d.]+/g) ?? []).map(Number);
      toggle("protein", "tofu");
      expect(layer("sauce-0").querySelector("[data-look]")?.getAttribute("data-target")).toBe(
        "protein:tofu",
      );
      let waited = 0;
      while (!down("protein:tofu") && waited++ < 200) {
        const [x = 0, y = 0] = (spot()?.match(/-?[\d.]+/g) ?? []).map(Number);
        const [px = 0, py = 0] = (place()?.match(/-?[\d.]+/g) ?? []).map(Number);
        // It rides on the corn, which makes room meanwhile.
        expect(Math.hypot(px - sx - (x - x0), py - sy - (y - y0))).toBeLessThan(30);
        await wait(8);
      }
      expect(waited).toBeGreaterThan(3);
      const left = place();
      await wait(900);
      expect(place()).not.toBe(left);
      expect(drawn()).toEqual(still());
    });

    it("is not poured in the air: it waits for a topping that comes with it", async () => {
      mount({ bowl: { ...BARE, sauces: [] } });
      act(() => {
        latest.dispatch({ type: "load", source: "surprise", bowl: TWO });
      });
      let waited = 0;
      while (!down("protein:chicken-thigh") && waited++ < 200) {
        expect(seen().most).toBe(0);
        expect(pouring()).toBe(false);
        await wait(8);
      }
      expect(waited).toBeGreaterThan(3);
      let poured = false;
      for (let i = 0; i < 60; i++) {
        poured ||= pouring();
        await wait(8);
      }
      expect(poured).toBe(true);
      await wait(900);
      expect(drawn()).toEqual(still());
    });

    it("goes with a topping that is swapped, and is poured on the next one", async () => {
      mount({ bowl: TWO });
      act(() => {
        latest.dispatch({ type: "load", source: "surprise", bowl: CORN });
      });
      await wait(230);
      if (!down("veg:corn")) expect(seen().most).toBe(0);
      await wait(1500);
      expect(drawn()).toEqual(still());
    });

    const DURING: Record<string, () => void> = {
      undo: () => {
        act(() => {
          latest.dispatch({ type: "undo" });
        });
      },
      "the new topping's removal": () => {
        toggle("protein", "tofu");
      },
      "another topping": () => {
        toggle("protein", "chicken-thigh");
      },
      "the old topping's removal": () => {
        toggle("veg", "corn");
      },
      "another sauce": () => {
        change([["s-soy"]]);
      },
      "a second sauce": () => {
        change([["s-tahini"], ["s-soy"]]);
      },
      "the sauce's removal": () => {
        change([]);
      },
      "a portion change": () => {
        act(() => {
          latest.dispatch({ type: "portion", step: "protein", id: "tofu", portion: "light" });
        });
      },
      "a jump to the end": () => {
        act(() => {
          motion.finishAll();
        });
        expect(document.querySelector("[data-pour], [data-under]")).toBeNull();
        expect(drawn()).toEqual(still());
      },
    };
    describe.each([
      ["on the base", BARE],
      ["on a topping", CORN],
    ])("a wait %s", (_, bowl) => {
      const cuts = Object.keys(DURING).filter((c) => bowl === CORN || !c.startsWith("the old"));
      it.each(cuts)("cut short by %s leaves only the static bowl", async (cut) => {
        mount({ bowl });
        toggle("protein", "tofu");
        await wait(60);
        expect(down("protein:tofu"), "it still waits").toBe(false);
        DURING[cut]?.();
        await wait(1700);
        expect(
          document.querySelector("[data-pour], [data-under], [mask*='sauce-pour']"),
        ).toBeNull();
        expect(drawn()).toEqual(still());
      });
    });

    it("an undo during the wait moves the sauce nowhere", async () => {
      mount({ bowl: BARE });
      const before = place();
      toggle("protein", "tofu");
      await wait(60);
      toggle("protein", "tofu");
      expect(place()).toBe(before);
      expect(seen()).toEqual({ most: 1, now: 1, copy: false });
    });
  });

  it("fades once under reduced motion, and moves nothing", async () => {
    document.documentElement.dataset["reducedMotion"] = "true";
    mount({ bowl: TWO });
    change([["s-soy"]]);
    expect(document.querySelector("[data-pour], [data-under]")).toBeNull();
    expect(Number(layer("sauce-0").style.opacity)).toBeLessThan(1);
    await wait(300);
    const after = drawn();
    expect(after).toEqual(still());
    document.documentElement.dataset["reducedMotion"] = "true";
    toggle("veg", "corn");
    expect(drawn()).toEqual(still());
  });
});

describe("full motion: the limit wobble", () => {
  it("rocks the bowl on its foot and ends upright", async () => {
    // The instance the freshly imported Bowl animates with (modules reset per test).
    const { gsap } = await import("gsap");
    delete document.documentElement.dataset["reducedMotion"];
    mount({ bowl: FULL });
    const rejection: Rejection = { target: { kind: "step", step: "veg" }, reason: "full", at: 1 };
    // A keyframes tween is not listed by getTweensOf, so its vars are read as it is built.
    const to = vi.spyOn(gsap.core.Timeline.prototype, "to");
    act(() => {
      root?.render(
        <store.BowlProvider initial={{ ...initialState, bowl: FULL }}>
          <Inner bowl={FULL} rejection={rejection} />
        </store.BowlProvider>,
      );
    });
    const stage = q('[data-part="stage"]');
    const wobble: unknown = to.mock.calls.find(([target]) => target === stage)?.[1];
    expect((wobble as { svgOrigin?: string } | undefined)?.svgOrigin).toBe(
      `${String(BOWL.cx)} ${String(BOWL.image.foot)}`,
    );
    act(() => {
      motion.finishAll();
    });
    expect(Number(gsap.getProperty(stage, "rotation"))).toBeCloseTo(0, 6);
    to.mockRestore();
  });
});

describe("full motion: the strip of base in front of a topping waits for that base", () => {
  const TOPPED: Bowl = {
    base: [],
    protein: [{ id: "tofu", portion: "regular" }],
    veg: [
      { id: "corn", portion: "regular" },
      { id: "kimchi", portion: "regular" },
      { id: "carrot", portion: "regular" },
    ],
    sauces: [],
  };
  // Four toppings: tofu and corn rest on the right half, kimchi and carrot on the left.
  const RIGHT = ["protein:tofu", "veg:corn"];
  const LEFT = ["veg:kimchi", "veg:carrot"];
  const ALL = [...RIGHT, ...LEFT].sort();
  /** The toppings whose strip is held back now. */
  const held = () =>
    [...document.querySelectorAll<SVGElement>('[data-part="front"][visibility="hidden"]')]
      .map((e) => e.closest("[data-key]")?.getAttribute("data-key") ?? "")
      .sort();
  const strips = () => document.querySelectorAll('[data-part="front"]').length;
  /** Lets the art decode, so the held base starts its entrance. */
  const decoded = async () => {
    await act(async () => {
      await new Promise((r) => setTimeout(r, 20));
    });
  };
  const wait = async (ms: number) => {
    await act(async () => {
      await new Promise((r) => setTimeout(r, ms));
    });
  };

  beforeEach(() => {
    delete document.documentElement.dataset["reducedMotion"];
  });

  it("when the first base comes after the toppings, until it lands", async () => {
    mount({ bowl: TOPPED });
    toggle("base", "quinoa");
    expect(strips()).toBe(4);
    expect(held()).toEqual(ALL);
    await decoded();
    expect(held(), "still rising").toEqual(ALL);
    await wait(700);
    expect(held()).toEqual([]);
  });

  it("only over the half that a second base fills", async () => {
    mount({ bowl: { ...TOPPED, base: [{ id: "quinoa", portion: "regular" }] } });
    expect(held()).toEqual([]);
    toggle("base", "rice-jasmine");
    expect(held()).toEqual(RIGHT);
    await wait(700);
    expect(held()).toEqual([]);
  });

  it("when a base is swapped in the middle of its entrance", async () => {
    mount({ bowl: TOPPED });
    toggle("base", "quinoa");
    await decoded();
    toggle("base", "quinoa");
    expect(strips()).toBe(0);
    toggle("base", "rice-jasmine");
    expect(held()).toEqual(ALL);
    await wait(900);
    expect(held()).toEqual([]);
  });

  it("when a base is picked, unpicked and picked again before its art decodes", async () => {
    mount({ bowl: TOPPED });
    // The first pick's decode then starts the entrance of the layer the last pick drew.
    for (let i = 0; i < 3; i++) toggle("base", "quinoa");
    expect(held()).toEqual(ALL);
    await wait(900);
    expect(held()).toEqual([]);
  });

  it("shows every strip at once when the bowl is skipped to its end, decoded or not", async () => {
    for (const until of [() => Promise.resolve(), decoded]) {
      mount({ bowl: TOPPED });
      toggle("base", "quinoa");
      await until();
      act(() => {
        motion.finishAll();
      });
      expect(held()).toEqual([]);
      act(() => {
        root?.unmount();
      });
    }
  });

  it("stays held through a rapid pick on top, also for the new topping", async () => {
    mount({ bowl: TOPPED });
    toggle("veg", "broccoli");
    toggle("base", "quinoa");
    expect(held()).toHaveLength(5);
    await wait(900);
    expect(held()).toEqual([]);
  });

  it("shows no strip under a base that is removed again before it lands", async () => {
    mount({ bowl: { ...TOPPED, base: [{ id: "quinoa", portion: "regular" }] } });
    toggle("base", "rice-jasmine");
    toggle("base", "rice-jasmine");
    expect(held(), "the base that stayed fills the bowl").toEqual([]);
    await wait(700);
    expect(held()).toEqual([]);
  });

  it("waits for the fade under reduced motion", async () => {
    document.documentElement.dataset["reducedMotion"] = "true";
    mount({ bowl: TOPPED });
    toggle("base", "quinoa");
    expect(held()).toEqual(ALL);
    await wait(300);
    expect(held()).toEqual([]);
  });

  describe("on the seam of two bases, for both of them", () => {
    const TWO: Bowl["base"] = [
      { id: "quinoa", portion: "regular" },
      { id: "rice-jasmine", portion: "regular" },
    ];
    // Extra toppings, one resting on each half: both strips reach over the seam.
    const PAIR: Bowl = {
      base: [],
      protein: [{ id: "tofu", portion: "extra" }],
      veg: [{ id: "corn", portion: "extra" }],
      sauces: [],
    };
    const BOTH = ["protein:tofu", "veg:corn"];
    const seams = () => document.querySelectorAll('g[data-part="front"]').length;
    const load = (bowl: Bowl) => {
      act(() => {
        latest.dispatch({ type: "load", bowl, source: "surprise" });
      });
    };
    /** Holds each base's entrance until the test lets its art decode. */
    const decodes = () => {
      const go = new Map<string, () => void>();
      vi.stubGlobal(
        "Image",
        class {
          src = "";
          decode() {
            return new Promise<void>((r) => go.set(this.src, r));
          }
        },
      );
      return async (id: string) => {
        const { getArt } = await import("../../src/art/placement.ts");
        const art = getArt(id);
        go.get((art.portion ?? art.base ?? art.hero).src)?.();
        await wait(0);
      };
    };

    afterEach(() => {
      vi.unstubAllGlobals();
    });

    it.each([
      ["left", "quinoa", "rice-jasmine"],
      ["right", "rice-jasmine", "quinoa"],
    ])("when both arrive and the %s one lands first", async (_, first, second) => {
      const decode = decodes();
      mount({ bowl: PAIR });
      load({ ...PAIR, base: TWO });
      expect(seams()).toBe(2);
      expect(held()).toEqual(BOTH);
      await decode(first);
      // The second starts now, which ends the first: it is down, the second still rises.
      await decode(second);
      expect(held(), "one base down").toEqual(BOTH);
      await wait(700);
      expect(held()).toEqual([]);
    });

    it("when the second base is added while the first still lands", async () => {
      mount({ bowl: PAIR });
      toggle("base", "quinoa");
      await decoded();
      toggle("base", "rice-jasmine");
      await decoded();
      expect(seams()).toBe(2);
      expect(held()).toEqual(BOTH);
      await wait(700);
      expect(held()).toEqual([]);
    });

    it("when a second base joins one at rest", async () => {
      mount({ bowl: { ...PAIR, base: TWO.slice(0, 1) } });
      expect(held()).toEqual([]);
      toggle("base", "rice-jasmine");
      expect(held()).toEqual(BOTH);
      await wait(700);
      expect(held()).toEqual([]);
    });

    it.each(["quinoa", "rice-jasmine"])("never for a base (%s) that is gone", async (gone) => {
      const decode = decodes();
      mount({ bowl: PAIR });
      load({ ...PAIR, base: TWO });
      const stays = gone === "quinoa" ? "rice-jasmine" : "quinoa";
      await decode(stays);
      await wait(250);
      expect(held(), "one base down").toEqual(BOTH);
      toggle("base", gone);
      expect(seams()).toBe(0);
      expect(held()).toEqual([]);
    });

    it("when a base is swapped while the strip waits", async () => {
      mount({ bowl: PAIR });
      load({ ...PAIR, base: TWO });
      toggle("base", "quinoa");
      toggle("base", "rice-brown");
      expect(seams()).toBe(2);
      expect(held()).toEqual(BOTH);
      await wait(900);
      expect(held()).toEqual([]);
    });

    it("when a portion change makes the strip reach the seam", async () => {
      const decode = decodes();
      mount({
        bowl: { ...PAIR, protein: [{ id: "tofu", portion: "light" }], base: TWO.slice(0, 1) },
      });
      toggle("base", "rice-jasmine");
      act(() => {
        latest.dispatch({ type: "portion", step: "veg", id: "corn", portion: "light" });
      });
      expect(seams()).toBe(0);
      expect(held(), "one on the resting half shows").toEqual(["protein:tofu"]);
      act(() => {
        latest.dispatch({ type: "portion", step: "veg", id: "corn", portion: "extra" });
      });
      expect(held()).toEqual(BOTH);
      await decode("rice-jasmine");
      await wait(700);
      expect(held()).toEqual([]);
    });

    it("shows at once when the bowl is skipped to its end, decoded or not", async () => {
      for (const until of [() => Promise.resolve(), decoded]) {
        mount({ bowl: PAIR });
        load({ ...PAIR, base: TWO });
        await until();
        act(() => {
          motion.finishAll();
        });
        expect(held()).toEqual([]);
        act(() => {
          root?.unmount();
        });
      }
    });

    it("waits for both fades under reduced motion", async () => {
      document.documentElement.dataset["reducedMotion"] = "true";
      mount({ bowl: PAIR });
      load({ ...PAIR, base: TWO });
      expect(held()).toEqual(BOTH);
      await wait(300);
      expect(held()).toEqual([]);
    });

    it("shows from the start in a bowl at rest, and a replay leaves it shown", () => {
      mount({ bowl: { ...PAIR, base: TWO } });
      expect(seams()).toBe(2);
      expect(held()).toEqual([]);
      const svg = q('[data-testid="bowl-svg"]') as Element as SVGSVGElement;
      const tl = motion.masterReplay(svg, latest.state.bowl, { maxSeconds: 4, reduced: false });
      const hidden = () =>
        [...svg.querySelectorAll<SVGElement>('[data-part="front"]')].map((e) => e.style.opacity);
      // The second base starts at 0.3 s and is down within 0.3 s; no topping has landed by then.
      tl.time(0.6);
      expect(hidden()).toEqual(["0", "0"]);
      tl.progress(1);
      expect(hidden()).toEqual(["", ""]);
      expect(held()).toEqual([]);
    });
  });
});
