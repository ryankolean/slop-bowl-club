// useFilters persists to sbc:v1:filters and is one shared value; useOverlay pushes one history
// entry per open overlay, and Back (the entry's onPop) closes it (spec, Navigation and history).
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Filters } from "../../src/contracts/domain.ts";
import type { Overlay } from "../../src/state/types.ts";

type FiltersMod = typeof import("../../src/state/filters.ts");
type UiMod = typeof import("../../src/state/ui.ts");
type PlatformMod = typeof import("../../src/platform/index.ts");

let roots: Root[] = [];

function mount(node: React.ReactNode) {
  const host = document.createElement("div");
  document.body.append(host);
  const r = createRoot(host);
  roots.push(r);
  act(() => {
    r.render(node);
  });
}

beforeEach(() => {
  // The hooks share module-level stores, so each test gets fresh modules.
  vi.resetModules();
  localStorage.clear();
  sessionStorage.clear();
});

afterEach(() => {
  act(() => {
    for (const r of roots) r.unmount();
  });
  roots = [];
  document.body.innerHTML = "";
});

describe("useFilters", () => {
  async function load(): Promise<FiltersMod> {
    return import("../../src/state/filters.ts");
  }

  it("starts at all diets with nothing excluded", async () => {
    const { useFilters } = await load();
    let seen: Filters | undefined;
    const Probe = () => {
      [seen] = useFilters();
      return null;
    };
    mount(<Probe />);
    expect(seen).toEqual({ diet: "all", freeOf: [] });
  });

  it("restores saved filters and ignores a corrupt value", async () => {
    localStorage.setItem("sbc:v1:filters", '{"diet":"vegan","freeOf":["soy","nonsense"]}');
    const { useFilters } = await load();
    let seen: Filters | undefined;
    const Probe = () => {
      [seen] = useFilters();
      return null;
    };
    mount(<Probe />);
    expect(seen).toEqual({ diet: "vegan", freeOf: ["soy"] });
  });

  it("falls back to the default for an old shape", async () => {
    localStorage.setItem("sbc:v1:filters", '"vegan"');
    const { useFilters } = await load();
    let seen: Filters | undefined;
    const Probe = () => {
      [seen] = useFilters();
      return null;
    };
    mount(<Probe />);
    expect(seen).toEqual({ diet: "all", freeOf: [] });
  });

  it("shares one value across callers and persists changes", async () => {
    const { useFilters } = await load();
    let a: ReturnType<FiltersMod["useFilters"]> | undefined;
    let b: Filters | undefined;
    const A = () => {
      a = useFilters();
      return null;
    };
    const B = () => {
      [b] = useFilters();
      return null;
    };
    mount(
      <>
        <A />
        <B />
      </>,
    );
    act(() => a?.[1]({ diet: "vegetarian", freeOf: ["sesame"] }));
    expect(b).toEqual({ diet: "vegetarian", freeOf: ["sesame"] });
    expect(JSON.parse(localStorage.getItem("sbc:v1:filters") ?? "null")).toEqual({
      diet: "vegetarian",
      freeOf: ["sesame"],
    });
  });
});

describe("useOverlay", () => {
  async function load(): Promise<{ ui: UiMod; platform: PlatformMod }> {
    return {
      ui: await import("../../src/state/ui.ts"),
      platform: await import("../../src/platform/index.ts"),
    };
  }

  it("opening pushes one sheet entry, switching reuses it, closing pops it", async () => {
    const { ui, platform } = await load();
    const history = platform.getPlatform().history;
    const push = vi.spyOn(history, "push");
    const pop = vi.spyOn(history, "pop");
    let o: ReturnType<UiMod["useOverlay"]> | undefined;
    let other: Overlay | undefined;
    const A = () => {
      o = ui.useOverlay();
      return null;
    };
    const B = () => {
      [other] = ui.useOverlay();
      return null;
    };
    mount(
      <>
        <A />
        <B />
      </>,
    );
    act(() => o?.[1]("popover"));
    act(() => o?.[1]("sauce"));
    expect(push).toHaveBeenCalledTimes(1);
    expect(push).toHaveBeenCalledWith("sheet", expect.any(Function));
    expect(other).toBe("sauce");
    act(() => o?.[1](null));
    expect(pop).toHaveBeenCalledTimes(1);
    expect(o?.[0]).toBeNull();
  });

  it("Back closes the open overlay without popping again", async () => {
    const { ui, platform } = await load();
    const history = platform.getPlatform().history;
    let onPop: (() => void) | undefined;
    vi.spyOn(history, "push").mockImplementation((_kind, cb) => {
      onPop = cb;
    });
    const pop = vi.spyOn(history, "pop");
    let o: ReturnType<UiMod["useOverlay"]> | undefined;
    const A = () => {
      o = ui.useOverlay();
      return null;
    };
    mount(<A />);
    act(() => o?.[1]("filters"));
    act(() => onPop?.());
    expect(o?.[0]).toBeNull();
    expect(pop).not.toHaveBeenCalled();
    act(() => o?.[1](null));
    expect(pop).not.toHaveBeenCalled();
  });
});
