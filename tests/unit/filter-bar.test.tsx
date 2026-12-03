// T23 filter bar (spec, Diet and allergens; Mobile layout (375); W04, W05): the phone button with
// its count badge, the inline chips, the per-step option count, the empty-step state and filters
// that survive a reload.
import { act, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  EmptyStep,
  FilterBar,
  NO_FILTERS,
  activeFilterCount,
  showLabel,
  stepOptionCount,
  type Catalog,
} from "../../src/components/FilterBar/index.ts";
import type { Filters, Ingredient, SauceComponent } from "../../src/contracts/domain.ts";
import { INGREDIENTS, SAUCE_COMPONENTS } from "../../src/data/index.ts";

let roots: Root[] = [];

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
  act(() => {
    byId(id)?.click();
  });
}

beforeEach(() => {
  localStorage.clear();
});

afterEach(() => {
  act(() => {
    for (const r of roots) r.unmount();
  });
  roots = [];
  document.body.innerHTML = "";
});

describe("FilterBar, button layout (phones)", () => {
  it("shows the active count and opens the sheet", () => {
    const onOpen = vi.fn();
    mount(
      <FilterBar
        filters={{ diet: "vegetarian", freeOf: ["peanut", "sesame"] }}
        layout="button"
        onFilters={vi.fn()}
        onOpen={onOpen}
      />,
    );
    const button = byId("filterbar-open");
    expect(byId("filterbar-count")?.textContent).toBe("3");
    expect(button?.getAttribute("aria-label")).toBe("Filters, 3 on");
    expect(button?.getAttribute("aria-haspopup")).toBe("dialog");
    click("filterbar-open");
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("reads none on when nothing is filtered", () => {
    mount(<FilterBar filters={NO_FILTERS} layout="button" onFilters={vi.fn()} onOpen={vi.fn()} />);
    expect(byId("filterbar-open")?.getAttribute("aria-label")).toBe("Filters, none on");
    expect(byId("filterbar-count")?.dataset["active"]).toBe("false");
  });
});

describe("FilterBar, chips layout (tablet and desktop)", () => {
  function chips(filters: Filters) {
    const onFilters = vi.fn<(f: Filters) => void>();
    mount(<FilterBar filters={filters} layout="chips" onFilters={onFilters} onOpen={vi.fn()} />);
    return onFilters;
  }

  it("shows one diet chip pressed at a time, inside labelled groups", () => {
    chips({ diet: "vegan", freeOf: [] });
    expect(byId("filterbar-diet-vegan")?.getAttribute("aria-pressed")).toBe("true");
    expect(byId("filterbar-diet-all")?.getAttribute("aria-pressed")).toBe("false");
    const groups = [...document.querySelectorAll('[role="group"]')].map((g) => {
      const label = document.getElementById(g.getAttribute("aria-labelledby") ?? "");
      return label?.textContent;
    });
    expect(groups).toEqual(["Diet", "Free of"]);
  });

  it("switches the diet and leaves the allergens alone", () => {
    const onFilters = chips({ diet: "all", freeOf: ["soy"] });
    click("filterbar-diet-vegetarian");
    expect(onFilters).toHaveBeenCalledWith({ diet: "vegetarian", freeOf: ["soy"] });
  });

  it("does nothing when the pressed diet is tapped again", () => {
    const onFilters = chips({ diet: "vegan", freeOf: [] });
    click("filterbar-diet-vegan");
    expect(onFilters).not.toHaveBeenCalled();
  });

  it("toggles a Free of chip on and off, keeping the allergen order", () => {
    const onFilters = chips({ diet: "all", freeOf: ["fish"] });
    click("filterbar-free-peanut");
    expect(onFilters).toHaveBeenLastCalledWith({ diet: "all", freeOf: ["peanut", "fish"] });
    click("filterbar-free-fish");
    expect(onFilters).toHaveBeenLastCalledWith({ diet: "all", freeOf: [] });
  });

  it("has a chip for every allergen, labelled in words, not color alone", () => {
    chips(NO_FILTERS);
    const labels = [...document.querySelectorAll('[data-testid^="filterbar-free-"]')].map(
      (b) => b.textContent,
    );
    expect(labels).toEqual([
      "Peanut",
      "Tree nut",
      "Sesame",
      "Soy",
      "Gluten",
      "Dairy",
      "Egg",
      "Fish",
      "Shellfish",
    ]);
  });
});

describe("step option counts", () => {
  it("counts the active filters for the badge", () => {
    expect(activeFilterCount(NO_FILTERS)).toBe(0);
    expect(activeFilterCount({ diet: "vegan", freeOf: ["soy", "fish"] })).toBe(3);
  });

  it("counts what a step still offers under the filters", () => {
    const proteins = INGREDIENTS.filter((i) => i.step === "protein" && i.retired !== true);
    expect(stepOptionCount("protein", NO_FILTERS)).toBe(proteins.length);
    // Vegetarian keeps the plant proteins plus eggs and paneer.
    const vegetarian = proteins.filter((i) => i.diet !== "omni").length;
    expect(stepOptionCount("protein", { diet: "vegetarian", freeOf: [] })).toBe(vegetarian);
    expect(stepOptionCount("protein", { diet: "vegetarian", freeOf: ["egg", "dairy"] })).toBe(
      vegetarian - 2,
    );
  });

  it("counts the sauce step by its allowed sauce bases", () => {
    const bases = SAUCE_COMPONENTS.filter((c) => c.slot === "base");
    expect(stepOptionCount("sauce", NO_FILTERS)).toBe(bases.length);
    expect(stepOptionCount("sauce", { diet: "all", freeOf: ["egg"] })).toBe(
      bases.filter((c) => !c.allergens.includes("egg")).length,
    );
  });

  it("reaches zero when the filters leave a step with nothing", () => {
    const only = (step: Ingredient["step"]) => INGREDIENTS.filter((i) => i.step === step);
    const catalog: Catalog = {
      ingredients: only("veg").filter((i) => i.id === "kimchi" || i.id === "edamame"),
      components: SAUCE_COMPONENTS.filter((c: SauceComponent) => c.id === "s-tahini"),
    };
    expect(stepOptionCount("veg", { diet: "vegan", freeOf: ["soy"] }, catalog)).toBe(0);
    expect(stepOptionCount("sauce", { diet: "all", freeOf: ["sesame"] }, catalog)).toBe(0);
  });

  it("labels the Show button with the step's noun", () => {
    expect(showLabel("protein", 8)).toBe("Show 8 proteins");
    expect(showLabel("veg", 1)).toBe("Show 1 veggie");
    expect(showLabel("sauce", 0)).toBe("Show 0 sauce bases");
  });
});

describe("EmptyStep", () => {
  it("says nothing fits and clears the filters", () => {
    const onClear = vi.fn();
    mount(<EmptyStep onClear={onClear} />);
    expect(byId("filters-empty")?.textContent).toContain("Nothing fits your filters");
    expect(byId("filters-empty-clear")?.textContent).toBe("Clear filters");
    click("filters-empty-clear");
    expect(onClear).toHaveBeenCalledTimes(1);
  });
});

describe("filters persist", () => {
  // The filters module is a shared store, so each "page load" needs fresh modules.
  async function page() {
    vi.resetModules();
    const { useFilters } = await import("../../src/state/filters.ts");
    function Bar() {
      const [filters, setFilters] = useFilters();
      return <FilterBar filters={filters} layout="chips" onFilters={setFilters} onOpen={vi.fn()} />;
    }
    mount(<Bar />);
  }

  it("keeps the chips after a reload", async () => {
    await page();
    click("filterbar-diet-vegan");
    click("filterbar-free-sesame");
    expect(localStorage.getItem("sbc:v1:filters")).toBe('{"diet":"vegan","freeOf":["sesame"]}');

    act(() => {
      for (const r of roots) r.unmount();
    });
    roots = [];
    document.body.innerHTML = "";

    await page();
    expect(byId("filterbar-diet-vegan")?.getAttribute("aria-pressed")).toBe("true");
    expect(byId("filterbar-free-sesame")?.getAttribute("aria-pressed")).toBe("true");
    expect(byId("filterbar-free-peanut")?.getAttribute("aria-pressed")).toBe("false");
  });
});
