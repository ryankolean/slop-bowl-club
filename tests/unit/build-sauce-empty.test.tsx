// T30f, Review Focus 4: the sauce step on `/build` shows "Nothing fits your filters" + Clear when the
// filters leave no sauce base, like the card steps. The real catalog never empties a step, so this
// stubs it: every sauce base carries sesame, and "Free of" sesame leaves none.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { beforeAll, beforeEach, afterEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App.tsx";
import { clearToast } from "../../src/components/Toast/index.ts";
import type { Allergen, Bowl, Filters, SauceComponent } from "../../src/contracts/domain.ts";
import { getPlatform } from "../../src/platform/index.ts";
import { initialState } from "../../src/state/reducer.ts";
import type { BowlState } from "../../src/state/types.ts";
import { BUILD_PAGE_LOAD_MS, loadBuildPage } from "./support/buildPage.ts";

vi.mock("../../src/data/sauces.ts", async (importOriginal) => {
  const real = await importOriginal<{ SAUCE_COMPONENTS: readonly SauceComponent[] }>();
  const sesame: Allergen = "sesame";
  return {
    ...real,
    SAUCE_COMPONENTS: real.SAUCE_COMPONENTS.map((c) =>
      c.slot === "base" && !c.allergens.includes(sesame)
        ? { ...c, allergens: [...c.allergens, sesame] }
        : c,
    ),
  };
});

const NO_SESAME: Filters = { diet: "all", freeOf: ["sesame"] };
const PICKS: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "regular" }],
  veg: [{ id: "broccoli", portion: "regular" }],
  sauces: [],
};
const SAUCE_STEP: BowlState = { ...initialState, step: "sauce", bowl: PICKS };

beforeAll(loadBuildPage, BUILD_PAGE_LOAD_MS);

beforeEach(() => {
  sessionStorage.clear();
  localStorage.clear();
  vi.spyOn(getPlatform().history, "push").mockImplementation(() => undefined);
  vi.spyOn(getPlatform().history, "pop").mockImplementation(() => undefined);
});

afterEach(() => {
  act(() => {
    clearToast();
  });
  cleanup();
  vi.restoreAllMocks();
});

function mount(state: BowlState, filters: Filters) {
  render(<App initialPath="/build" initialState={state} filters={filters} />);
}

describe("sauce step empty state", () => {
  it("shows Nothing fits your filters in place of the sauce pad when no sauce base is left", () => {
    mount(SAUCE_STEP, NO_SESAME);
    const grid = screen.getByTestId("grid");
    const empty = grid.querySelector('[data-testid="filters-empty"]');
    expect(empty?.textContent).toContain("Nothing fits your filters");
    expect(screen.queryByTestId("sauce-pad")).toBeNull();
  });

  it("brings the sauce pad back on Clear filters", () => {
    mount(SAUCE_STEP, NO_SESAME);
    fireEvent.click(screen.getByTestId("filters-empty-clear"));
    expect(screen.queryByTestId("filters-empty")).toBeNull();
    expect(screen.getByTestId("sauce-pad")).toBeTruthy();
  });

  it("keeps the sauce pad when the bowl already has a sauce", () => {
    const sauced = { ...PICKS, sauces: [["s-kewpie", "s-sriracha", "s-lime"]] };
    mount({ ...SAUCE_STEP, bowl: sauced }, NO_SESAME);
    expect(screen.queryByTestId("filters-empty")).toBeNull();
    expect(screen.getByTestId("sauce-pad")).toBeTruthy();
  });

  it("shows the sauce pad when a sauce base is still allowed", () => {
    mount(SAUCE_STEP, { diet: "all", freeOf: ["egg"] });
    expect(screen.queryByTestId("filters-empty")).toBeNull();
    expect(screen.getByTestId("sauce-pad")).toBeTruthy();
  });
});
