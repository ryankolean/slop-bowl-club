// T23 fixtures render with their state and filters (w04 on the Build page, w05-filtered in the
// gallery), and every test id their `expect.visible` lists is on the page.
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { FixtureRoute } from "../../src/dev/FixtureRoute.tsx";
import w04 from "../../src/dev/fixtures/w04.ts";
import w05 from "../../src/dev/fixtures/w05-filtered.ts";

let root: Root | null = null;

async function mount(id: string) {
  window.history.replaceState(null, "", `/dev/fixture/${id}`);
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(<FixtureRoute id={id} />);
    await new Promise((r) => setTimeout(r, 0));
  });
}

const byId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

beforeEach(() => {
  localStorage.clear();
  sessionStorage.clear();
  vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockReturnValue(
    DOMRect.fromRect({ x: 0, y: 0, width: 300, height: 400 }),
  );
});

afterEach(() => {
  act(() => {
    root?.unmount();
  });
  root = null;
  document.body.innerHTML = "";
  delete document.documentElement.dataset["reducedMotion"];
  window.history.replaceState(null, "", "/");
  vi.restoreAllMocks();
});

describe("filter fixtures", () => {
  it("w04 opens the filters sheet with both warnings and the live count", async () => {
    await mount("w04");
    // w04 renders on the Build page, a lazy chunk, so the sheet arrives after the first render.
    await vi.waitFor(() => {
      expect(byId("sheet-filters")).not.toBeNull();
    });
    for (const id of w04.expect.visible) expect(byId(id), id).not.toBeNull();
    expect(byId("filters-diet-vegetarian")?.getAttribute("aria-pressed")).toBe("true");
    expect(byId("filters-free-peanut")?.getAttribute("aria-pressed")).toBe("true");
    expect(byId("filters-show")?.textContent).toMatch(/^Show \d+ proteins$/);
  });

  it("w05-filtered shows the step row count and the allergen-row warnings, sheet closed", async () => {
    await mount("w05-filtered");
    for (const id of w05.expect.visible) expect(byId(id), id).not.toBeNull();
    expect(byId("filterbar-count")?.textContent).toBe("2");
    expect(byId("conflict-edamame")?.textContent).toContain("contains soy");
    expect(byId("conflict-kimchi")?.textContent).toContain("isn't vegan");
    expect(byId("sheet-filters")).toBeNull();
  });

  it("w05-filtered opens the sheet from the Filters button, on the Veggies count", async () => {
    await mount("w05-filtered");
    act(() => {
      byId("filterbar-open")?.click();
    });
    expect(byId("sheet-filters")).not.toBeNull();
    expect(byId("filters-show")?.textContent).toMatch(/^Show \d+ veggies$/);
  });
});
