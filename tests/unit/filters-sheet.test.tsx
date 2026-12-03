// T23 filters sheet (W04; spec, Diet and allergens): chips, Clear all, the legend link, the live
// "Show n" count, and the warning with a one-tap remove for items the filters now exclude.
import { gsap } from "gsap";
import { act, useEffect, useState, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  FilterConflicts,
  FiltersSheet,
  conflictText,
  removeAction,
  useRemoveFiltered,
} from "../../src/components/FiltersSheet/index.ts";
import { clearToast } from "../../src/components/Toast/index.ts";
import { currentToast } from "../../src/components/Toast/store.ts";
import type { Bowl, BuilderStep, Filters } from "../../src/contracts/domain.ts";
import { initialState } from "../../src/state/reducer.ts";
import { BowlProvider, useBowl } from "../../src/state/store.tsx";
import type { BowlState } from "../../src/state/types.ts";

const BOWL: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "regular" }],
  veg: [{ id: "broccoli", portion: "regular" }],
  sauces: [["s-tahini", "s-sriracha"]],
};
const STATE: BowlState = { ...initialState, step: "protein", bowl: BOWL };
const NO_FILTER: Filters = { diet: "all", freeOf: [] };
const W04: Filters = { diet: "vegetarian", freeOf: ["peanut", "sesame"] };

let roots: Root[] = [];
let seen: BowlState | null = null;

function mount(node: ReactNode) {
  const host = document.createElement("div");
  document.body.append(host);
  const r = createRoot(host);
  roots.push(r);
  act(() => {
    r.render(node);
  });
}

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

function click(id: string) {
  const el = byId(id);
  if (!el) throw new Error(`no ${id}`);
  act(() => {
    el.click();
  });
}

// Wired the way T30 wires it: the store, useRemoveFiltered and controlled filters.
function Wired(p: {
  filters?: Filters;
  step?: BuilderStep;
  onLegend?: () => void;
  onClose?: () => void;
}) {
  const { state } = useBowl();
  const [filters, setFilters] = useState(p.filters ?? W04);
  const remove = useRemoveFiltered();
  useEffect(() => {
    seen = state;
  });
  return (
    <FiltersSheet
      open
      bowl={state.bowl}
      step={p.step ?? state.step}
      filters={filters}
      onFilters={setFilters}
      onRemove={remove}
      onLegend={p.onLegend ?? vi.fn()}
      onClose={p.onClose ?? vi.fn()}
    />
  );
}

function open(p: Parameters<typeof Wired>[0] = {}, state: BowlState = STATE) {
  mount(
    <BowlProvider initial={state}>
      <Wired {...p} />
    </BowlProvider>,
  );
}

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  window.history.replaceState(null, "");
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width: 300, height: 400 }),
  );
});

afterEach(() => {
  act(() => {
    for (const r of roots) r.unmount();
  });
  roots = [];
  seen = null;
  clearToast();
  document.body.innerHTML = "";
  delete document.documentElement.dataset["reducedMotion"];
  vi.restoreAllMocks();
});

describe("FiltersSheet", () => {
  it("is a dialog named Filters with every diet and allergen chip", () => {
    open();
    const sheet = byId("sheet-filters");
    expect(sheet?.getAttribute("role")).toBe("dialog");
    expect(sheet?.getAttribute("aria-label")).toBe("Filters");
    expect(document.querySelectorAll('[data-testid^="filters-diet-"]')).toHaveLength(3);
    expect(document.querySelectorAll('[data-testid^="filters-free-"]')).toHaveLength(9);
    expect(byId("filters-diet-vegetarian")?.getAttribute("aria-pressed")).toBe("true");
    expect(byId("filters-free-sesame")?.getAttribute("aria-pressed")).toBe("true");
  });

  it("shows the live count for the current step and updates it as chips change", () => {
    open({ filters: { diet: "all", freeOf: [] } });
    const before = byId("filters-show")?.textContent ?? "";
    expect(before).toMatch(/^Show \d+ proteins$/);
    click("filters-diet-vegan");
    const after = byId("filters-show")?.textContent ?? "";
    expect(after).not.toBe(before);
    expect(after).toMatch(/^Show \d+ proteins$/);
  });

  it("Show n closes the sheet", () => {
    const onClose = vi.fn();
    open({ onClose });
    click("filters-show");
    expect(onClose).toHaveBeenCalledTimes(1);
  });

  it("Clear all resets every filter and is off when nothing is set", () => {
    open();
    click("filters-clear");
    expect(byId("filters-diet-all")?.getAttribute("aria-pressed")).toBe("true");
    expect(
      document.querySelectorAll('[data-testid^="filters-free-"][aria-pressed="true"]'),
    ).toHaveLength(0);
    expect((byId("filters-clear") as HTMLButtonElement).disabled).toBe(true);
  });

  it("What do these mean? opens the legend", () => {
    const onLegend = vi.fn();
    open({ onLegend });
    click("filters-legend");
    expect(onLegend).toHaveBeenCalledTimes(1);
  });

  it("warns about bowl items the filters exclude, in bowl order", () => {
    open();
    const rows = [
      ...document.querySelectorAll(
        '[data-testid^="filters-conflict-"]:not([data-testid*="remove"])',
      ),
    ];
    expect(rows.map((r) => r.getAttribute("data-testid"))).toEqual([
      "filters-conflict-chicken-thigh",
      "filters-conflict-s-tahini",
    ]);
    expect(byId("filters-conflict-chicken-thigh")?.textContent).toContain(
      "Your bowl has chicken thigh, which isn't vegetarian.",
    );
    expect(byId("filters-conflict-s-tahini")?.textContent).toContain(
      "Tahini: contains sesame, which you filtered out.",
    );
    expect(byId("filters-conflict-remove-s-tahini")?.getAttribute("aria-label")).toBe(
      "Remove tahini",
    );
  });

  it("shows no warnings when nothing in the bowl is filtered", () => {
    open({ filters: { diet: "all", freeOf: ["fish"] } });
    expect(byId("filters-conflicts")).toBeNull();
  });

  it("a warning appears as soon as a new filter excludes an item already in the bowl", () => {
    open({ filters: { diet: "all", freeOf: [] } });
    expect(byId("filters-conflicts")).toBeNull();
    click("filters-free-sesame");
    expect(byId("filters-conflict-s-tahini")).not.toBeNull();
    // It stays in the bowl until the user removes it.
    expect(seen?.bowl.sauces).toEqual([["s-tahini", "s-sriracha"]]);
  });

  it("Remove drops an ingredient, offers Undo and keeps focus in the sheet", () => {
    open();
    click("filters-conflict-remove-chicken-thigh");
    expect(seen?.bowl.protein).toEqual([]);
    expect(byId("filters-conflict-chicken-thigh")).toBeNull();
    expect(document.activeElement).toBe(byId("filters-show"));
    const t = currentToast();
    expect(t?.text).toBe("Removed chicken thigh");
    expect(t?.hold).toBe("long");
    act(() => {
      t?.undo?.();
    });
    expect(seen?.bowl.protein).toEqual([{ id: "chicken-thigh", portion: "regular" }]);
  });

  it("Remove drops the sauce that holds a filtered component", () => {
    open();
    click("filters-conflict-remove-s-tahini");
    expect(seen?.bowl.sauces).toEqual([]);
    expect(currentToast()?.text).toBe("Removed tahini");
  });
});

describe("conflict helpers", () => {
  it("lists several allergens in words", () => {
    expect(
      conflictText("s-soy", ["soy", "gluten"], { diet: "all", freeOf: ["soy", "gluten"] }),
    ).toBe("Soy sauce: contains soy and gluten, which you filtered out");
  });

  it("names the diet a diet conflict breaks", () => {
    expect(conflictText("kimchi", ["diet"], { diet: "vegan", freeOf: [] })).toBe(
      "Your bowl has kimchi, which isn't vegan",
    );
  });

  it("finds the right reducer action, or none for an item not in the bowl", () => {
    expect(removeAction(BOWL, "broccoli")).toEqual({ type: "toggle", step: "veg", id: "broccoli" });
    expect(removeAction(BOWL, "s-sriracha")).toEqual({ type: "sauceRemove", index: 0 });
    expect(removeAction(BOWL, "tofu")).toBeNull();
    expect(removeAction(BOWL, "s-mayo")).toBeNull();
  });
});

describe("FilterConflicts motion", () => {
  function show() {
    // GSAP adds its own keys to the vars object, so copy what the component passed.
    const passed: gsap.TweenVars[] = [];
    const real = gsap.from.bind(gsap);
    vi.spyOn(gsap, "from").mockImplementation((target, vars) => {
      passed.push({ ...vars });
      return real(target, vars);
    });
    mount(<FilterConflicts bowl={BOWL} filters={NO_FILTER} onRemove={vi.fn()} />);
    // The filter change is what makes the warnings new.
    act(() => {
      roots[0]?.render(<FilterConflicts bowl={BOWL} filters={W04} onRemove={vi.fn()} />);
    });
    return passed;
  }

  it("shows warnings already there at mount without animating them", () => {
    const from = vi.spyOn(gsap, "from");
    mount(<FilterConflicts bowl={BOWL} filters={W04} onRemove={vi.fn()} />);
    expect(byId("conflict-chicken-thigh")).not.toBeNull();
    expect(from).not.toHaveBeenCalled();
  });

  it("eases a new warning in with opacity and transform only", () => {
    const vars = show();
    expect(vars).toHaveLength(2);
    for (const v of vars) {
      expect(
        Object.keys(v)
          .filter((k) => !["duration", "ease"].includes(k))
          .sort(),
      ).toEqual(["opacity", "y"]);
    }
  });

  it("only fades under reduced motion", () => {
    document.documentElement.dataset["reducedMotion"] = "true";
    const vars = show();
    expect(vars).toHaveLength(2);
    for (const v of vars) expect(v).toEqual({ opacity: 0, duration: 0.15 });
  });

  it("uses its own test id prefix outside the sheet", () => {
    mount(<FilterConflicts bowl={BOWL} filters={W04} onRemove={vi.fn()} />);
    expect(byId("conflict-chicken-thigh")).not.toBeNull();
    expect(byId("conflicts")).not.toBeNull();
  });
});
