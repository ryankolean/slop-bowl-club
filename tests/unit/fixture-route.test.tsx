import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { FixtureRoute } from "../../src/dev/FixtureRoute";

let root: Root | null = null;

async function mount(id: string): Promise<HTMLElement> {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  await act(async () => {
    root?.render(<FixtureRoute id={id} />);
    await new Promise((r) => setTimeout(r, 0));
  });
  return host;
}

describe("dev fixture route", () => {
  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    document.body.innerHTML = "";
    delete document.documentElement.dataset["reducedMotion"];
  });

  it("mounts the real app for w02 and marks the page ready", async () => {
    const host = await mount("w02");
    const wrapper = host.querySelector('[data-testid="fixture-root"]');
    // The flag waits for the lazy Build page to mount (T11a), which takes more than one tick here.
    for (let i = 0; i < 200 && wrapper?.getAttribute("data-fixture-ready") !== "true"; i++) {
      await act(() => new Promise((r) => setTimeout(r, 10)));
    }
    expect(wrapper?.getAttribute("data-fixture")).toBe("w02");
    expect(wrapper?.getAttribute("data-fixture-ready")).toBe("true");
    expect(host.querySelector('[data-testid="app-shell"] h1')?.textContent).toBe("Slop Bowl Club");
  });

  it("forces reduced motion while a fixture is shown", async () => {
    await mount("w02");
    expect(document.documentElement.dataset["reducedMotion"]).toBe("true");
  });

  it("says so when the fixture id is unknown", async () => {
    const host = await mount("nope");
    expect(host.querySelector('[data-testid="fixture-missing"]')?.textContent).toContain("nope");
    expect(host.querySelector('[data-testid="app-shell"]')).toBeNull();
  });

  it("renders the primitives gallery instead of the app", async () => {
    const host = await mount("primitives");
    expect(host.querySelector('[data-testid="primitives-harness"]')).not.toBeNull();
    expect(host.querySelector('[data-testid="app-shell"]')).toBeNull();
  });
});
