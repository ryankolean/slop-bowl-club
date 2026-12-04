// T30e: the W18 fixture seeds the `popover` overlay (C9) before the Build page mounts the Bowl. A
// Bowl that mounts with that overlay already open and no part chosen starts on its first wedge, so
// the overlay never sits open with nothing showing.
import { act, useEffect, useLayoutEffect, type ReactNode } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Bowl } from "../../src/contracts/domain.ts";
import { initialState } from "../../src/state/reducer.ts";
import type { Overlay } from "../../src/state/types.ts";

type BowlMod = typeof import("../../src/components/Bowl/index.ts");
type StoreMod = typeof import("../../src/state/store.tsx");
type UiMod = typeof import("../../src/state/ui.ts");

let roots: Root[] = [];
let B: BowlMod;
let store: StoreMod;
let ui: UiMod;
const latest: { overlay: Overlay } = { overlay: null };

const W18: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "extra" }],
  veg: [
    { id: "broccoli", portion: "light" },
    { id: "corn", portion: "regular" },
  ],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};

function render(node: ReactNode) {
  const host = document.createElement("div");
  document.body.append(host);
  const root = createRoot(host);
  roots.push(root);
  act(() => {
    root.render(node);
  });
}

function Seed({ overlay }: { overlay: Overlay }) {
  const [, setOverlay] = ui.useOverlay();
  useLayoutEffect(() => {
    setOverlay(overlay);
  }, [overlay, setOverlay]);
  return null;
}

function Inner() {
  const { state, live } = store.useBowl();
  const [overlay] = ui.useOverlay();
  useEffect(() => {
    latest.overlay = overlay;
  });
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

// The fixture route seeds the overlay first; the lazy Build page mounts the Bowl after it.
function mount(bowl: Bowl, overlay: Overlay) {
  render(<Seed overlay={overlay} />);
  render(
    <store.BowlProvider initial={{ ...initialState, bowl }}>
      <Inner />
    </store.BowlProvider>,
  );
}

function byTestId(id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
}

function layer(id: string): SVGGElement {
  const el = document.querySelector<SVGGElement>(`[data-layer="${id}"]`);
  if (!el) throw new Error(`no layer ${id}`);
  return el;
}

beforeEach(async () => {
  vi.resetModules();
  document.documentElement.dataset["reducedMotion"] = "true";
  B = await import("../../src/components/Bowl/index.ts");
  store = await import("../../src/state/store.tsx");
  ui = await import("../../src/state/ui.ts");
});

afterEach(() => {
  act(() => {
    for (const r of roots) r.unmount();
  });
  roots = [];
  document.body.innerHTML = "";
  sessionStorage.clear();
  delete document.documentElement.dataset["reducedMotion"];
});

describe("a Bowl mounted while the popover overlay is open", () => {
  it("opens the popover on the first wedge, the first protein", () => {
    mount(W18, "popover");
    expect(layer("wedge-0").dataset["item"]).toBe("chicken-thigh");
    expect(layer("wedge-0").dataset["selected"]).toBe("true");
    expect(layer("wedge-0").getAttribute("aria-expanded")).toBe("true");
    expect(byTestId("popover-bowl")?.getAttribute("aria-label")).toBe("Chicken thigh");
    expect(byTestId("bowl-popover-chicken-thigh")).not.toBeNull();
    expect(latest.overlay).toBe("popover");
  });

  it("opens on the first wedge when the overlay is seeded in the same commit, as App does once the Build chunk is loaded", () => {
    render(
      <store.BowlProvider initial={{ ...initialState, bowl: W18 }}>
        <Seed overlay="popover" />
        <Inner />
      </store.BowlProvider>,
    );
    expect(layer("wedge-0").dataset["selected"]).toBe("true");
    expect(byTestId("bowl-popover-chicken-thigh")).not.toBeNull();
    expect(latest.overlay).toBe("popover");
  });

  it("keeps the part the user chose", () => {
    mount(W18, null);
    act(() => {
      layer("wedge-2").dispatchEvent(new MouseEvent("click", { bubbles: true }));
    });
    expect(layer("wedge-2").dataset["selected"]).toBe("true");
    expect(layer("wedge-0").dataset["selected"]).toBe("false");
    expect(byTestId("popover-bowl")?.getAttribute("aria-label")).toBe("Corn");
  });

  it("opens on the base when the bowl has no wedge yet", () => {
    mount(
      { base: [{ id: "rice-jasmine", portion: "regular" }], protein: [], veg: [], sauces: [] },
      "popover",
    );
    expect(layer("floor-0").dataset["selected"]).toBe("true");
    expect(byTestId("bowl-popover-rice-jasmine")).not.toBeNull();
  });

  it("Esc closes it, clears the overlay and puts focus on the part", () => {
    mount(W18, "popover");
    const pop = byTestId("popover-bowl");
    act(() => {
      (document.activeElement ?? pop)?.dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true, cancelable: true }),
      );
    });
    expect(layer("wedge-0").getAttribute("aria-expanded")).toBe("false");
    expect(latest.overlay).toBeNull();
    expect(document.activeElement).toBe(layer("wedge-0"));
  });
});

describe("a Bowl mounted without the popover overlay", () => {
  it("chooses no part when nothing is open", () => {
    mount(W18, null);
    expect(layer("wedge-0").dataset["selected"]).toBe("false");
    expect(byTestId("popover-bowl")).toBeNull();
  });

  it("chooses no part when another overlay is open", () => {
    mount(W18, "sauce");
    expect(layer("wedge-0").dataset["selected"]).toBe("false");
    expect(byTestId("popover-bowl")).toBeNull();
  });
});
