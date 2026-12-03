// BuilderLayout: the F01 to F03 zones, the bowl zone states, focus on step change, and the
// history rules from the spec's Navigation and history section.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { readFileSync } from "node:fs";
import { useEffect } from "react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { BuilderLayout } from "../../src/components/Shell/index.ts";
import type { BowlAction, BowlState } from "../../src/state/types.ts";
import { getPlatform } from "../../src/platform/index.ts";
import { initialState } from "../../src/state/reducer.ts";
import { BowlProvider, useBowl } from "../../src/state/store.tsx";
import { BP } from "../../src/styles/tokens.ts";

let send: (a: BowlAction) => void = () => undefined;

function Driver() {
  const { dispatch } = useBowl();
  useEffect(() => {
    send = dispatch;
  }, [dispatch]);
  return null;
}

function mount(state: BowlState = initialState) {
  return render(
    <BowlProvider initial={state}>
      <BuilderLayout
        bowl={<div data-testid="bowl-art" />}
        meter={<p>meter</p>}
        stepTools={<button type="button">Filters</button>}
        actionBar={<Driver />}
      >
        <p>cards</p>
      </BuilderLayout>
    </BowlProvider>,
  );
}

function act$(a: BowlAction) {
  act(() => {
    send(a);
  });
}

const PICKED: BowlState = {
  ...initialState,
  bowl: { ...initialState.bowl, base: [{ id: "rice-jasmine", portion: "regular" }] },
};

const READY: BowlState = {
  ...initialState,
  step: "sauce",
  bowl: {
    base: [{ id: "rice-jasmine", portion: "regular" }],
    protein: [{ id: "chicken-thigh", portion: "regular" }],
    veg: [],
    sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
  },
};

function zone(): string | null {
  return screen.getByTestId("bowl").getAttribute("data-zone");
}

function scrollGrid(top: number) {
  const grid = screen.getByTestId("grid");
  grid.scrollTop = top;
  fireEvent.scroll(grid);
}

beforeEach(() => {
  sessionStorage.clear();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe("BuilderLayout zones", () => {
  it("renders the zones in F01 order", () => {
    mount();
    const ids = ["bowl", "meter", "tabs", "steprow", "grid", "actionbar"];
    const els = ids.map((id) => screen.getByTestId(id));
    for (let i = 1; i < els.length; i++) {
      const prev = els[i - 1];
      const cur = els[i];
      if (!prev || !cur) throw new Error("missing zone");
      expect(prev.compareDocumentPosition(cur) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    }
  });

  it("makes the grid the step tabpanel, labelled by the current tab", () => {
    mount();
    const grid = screen.getByTestId("grid");
    expect(grid.getAttribute("role")).toBe("tabpanel");
    expect(grid.getAttribute("aria-labelledby")).toBe(screen.getByTestId("tab-base").id);
  });

  it("states the step rule in the step row heading", () => {
    mount();
    expect(screen.getByTestId("steprow-heading").textContent).toBe("Pick 1 or 2 bases");
    fireEvent.click(screen.getByTestId("tab-veg"));
    expect(screen.getByTestId("steprow-heading").textContent).toBe("Up to 4 veggies");
  });

  it("opens the bowl zone before the first pick and shrinks it after", () => {
    mount();
    expect(zone()).toBe("open");
    act$({ type: "toggle", step: "base", id: "rice-jasmine" });
    expect(zone()).toBe("picked");
  });

  it("collapses past 24 px of grid scroll and expands back at the top", () => {
    mount(PICKED);
    scrollGrid(24);
    expect(zone()).toBe("picked");
    scrollGrid(25);
    expect(zone()).toBe("scrolled");
    expect(screen.getByTestId("bowl-summary").textContent).toContain("Jasmine rice");
    scrollGrid(0);
    expect(zone()).toBe("picked");
  });

  it("collapses before the first pick too", () => {
    mount();
    scrollGrid(100);
    expect(zone()).toBe("scrolled");
  });

  it("scrolls to the top and expands when the collapsed bowl is tapped", () => {
    mount(PICKED);
    scrollGrid(200);
    fireEvent.click(screen.getByTestId("bowl-summary"));
    expect(screen.getByTestId("grid").scrollTop).toBe(0);
    expect(zone()).toBe("picked");
  });

  it("resets the grid, expands the bowl and focuses the step heading on step change", () => {
    mount(PICKED);
    scrollGrid(200);
    fireEvent.click(screen.getByTestId("tab-protein"));
    expect(screen.getByTestId("grid").scrollTop).toBe(0);
    expect(zone()).toBe("picked");
    const heading = screen.getByTestId("steprow-heading");
    expect(document.activeElement).toBe(heading);
    expect(heading.tabIndex).toBe(-1);
  });

  it("does not steal focus on first render", () => {
    mount();
    expect(document.activeElement).toBe(document.body);
  });
});

describe("BuilderLayout history", () => {
  it("replaces the history entry on step change instead of pushing", () => {
    const { history } = getPlatform();
    const replace = vi.spyOn(history, "replaceStep");
    const push = vi.spyOn(history, "push");
    mount();
    fireEvent.click(screen.getByTestId("tab-protein"));
    expect(replace).toHaveBeenLastCalledWith("protein");
    expect(push).not.toHaveBeenCalled();
  });

  it("pushes a reveal entry, and Back from it returns to the builder", () => {
    const { history } = getPlatform();
    let onPop: (() => void) | undefined;
    const push = vi.spyOn(history, "push").mockImplementation((_kind, cb) => {
      onPop = cb;
    });
    const pop = vi.spyOn(history, "pop").mockImplementation(() => undefined);
    mount(READY);
    act$({ type: "reveal" });
    expect(push).toHaveBeenCalledTimes(1);
    expect(push.mock.calls[0]?.[0]).toBe("reveal");
    act(() => {
      onPop?.();
    });
    expect(screen.getByTestId("grid")).toBeTruthy();
    // Back already removed the entry, so closing must not pop again.
    expect(pop).not.toHaveBeenCalled();
    act$({ type: "reveal" });
    expect(push).toHaveBeenCalledTimes(2);
  });

  it("pops the reveal entry when Edit bowl leaves the Reveal", () => {
    const { history } = getPlatform();
    vi.spyOn(history, "push").mockImplementation(() => undefined);
    const pop = vi.spyOn(history, "pop").mockImplementation(() => undefined);
    mount(READY);
    act$({ type: "reveal" });
    act$({ type: "edit" });
    expect(pop).toHaveBeenCalledTimes(1);
  });

  it("pushes nothing when a shared bowl loads straight onto the Reveal", () => {
    const { history } = getPlatform();
    const push = vi.spyOn(history, "push").mockImplementation(() => undefined);
    mount();
    act$({ type: "load", bowl: READY.bowl, source: "shared", reveal: true });
    expect(push).not.toHaveBeenCalled();
  });
});

describe("BuilderLayout breakpoints", () => {
  it("uses the C8 breakpoints in its media queries", () => {
    const css = readFileSync("src/components/Shell/BuilderLayout.module.css", "utf8");
    const widths = [...css.matchAll(/(min|max)-width:\s*(\d+)px/g)].map(([, kind, px]) =>
      kind === "max" ? Number(px) + 1 : Number(px),
    );
    const heights = [...css.matchAll(/(min|max)-height:\s*(\d+)px/g)].map(([, kind, px]) =>
      kind === "max" ? Number(px) + 1 : Number(px),
    );
    const known = new Set<number>(Object.values(BP));
    // Phone landscape (height under 500) is the spec's one extra condition (F03).
    known.add(500);
    expect(widths.length).toBeGreaterThan(0);
    for (const w of [...widths, ...heights]) expect(known.has(w), String(w)).toBe(true);
  });
});
