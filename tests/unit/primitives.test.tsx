// T21a primitives wired the way every caller wires them: open from useOverlay, onClose sets the
// overlay to null, which pops the history entry (spec: Navigation and history, Gestures, Focus
// management, Reduced motion; W21).
import { gsap } from "gsap";
import { act, useRef, type ComponentType } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Popover } from "../../src/components/Popover/index.ts";
import { Sheet } from "../../src/components/Sheet/index.ts";

type UiMod = typeof import("../../src/state/ui.ts");

let root: Root | null = null;
let ui: UiMod;

function mount(Node: ComponentType) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => {
    root?.render(<Node />);
  });
}

// Runs every running tween to its end, as if the exit animation finished.
function finishMotion() {
  act(() => {
    for (const t of gsap.globalTimeline.getChildren(true, true, false)) t.progress(1);
  });
}

function byId(id: string): HTMLElement | null {
  return document.querySelector(`[data-testid="${id}"]`);
}

function click(el: Element | null) {
  act(() => {
    (el as HTMLElement).click();
  });
}

function key(k: string, opts: KeyboardEventInit = {}) {
  act(() => {
    (document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts }),
    );
  });
}

function pointer(el: Element, type: string, clientY: number, at: number) {
  vi.spyOn(performance, "now").mockReturnValue(at);
  act(() => {
    el.dispatchEvent(new PointerEvent(type, { clientY, pointerId: 1, bubbles: true }));
  });
}

function SheetDemo() {
  const [overlay, setOverlay] = ui.useOverlay();
  return (
    <>
      <button
        data-testid="opener"
        onClick={() => {
          setOverlay("filters");
        }}
      >
        Filters
      </button>
      <Sheet
        id="filters"
        label="Filters"
        open={overlay === "filters"}
        onClose={() => {
          setOverlay(null);
        }}
      >
        <button data-testid="first">All</button>
        <button data-testid="last">Vegan</button>
      </Sheet>
    </>
  );
}

function PopoverDemo() {
  const [overlay, setOverlay] = ui.useOverlay();
  const anchor = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button
        ref={anchor}
        data-testid="opener"
        onClick={() => {
          setOverlay("popover");
        }}
      >
        Wedge
      </button>
      <Popover
        id="wedge"
        label="Chicken"
        anchor={anchor}
        open={overlay === "popover"}
        onClose={() => {
          setOverlay(null);
        }}
      >
        <button data-testid="first">Swap</button>
        <button data-testid="last">Remove</button>
      </Popover>
    </>
  );
}

function openWith(Demo: ComponentType) {
  mount(Demo);
  const opener = byId("opener");
  opener?.focus();
  click(opener);
  return opener;
}

beforeEach(async () => {
  // useOverlay and the platform are module singletons.
  vi.resetModules();
  ui = await import("../../src/state/ui.ts");
  window.history.replaceState(null, "");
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
  vi.restoreAllMocks();
});

describe("Sheet", () => {
  it("opens as a modal dialog and moves focus into it", () => {
    openWith(SheetDemo);
    const sheet = byId("sheet-filters");
    expect(sheet?.getAttribute("role")).toBe("dialog");
    expect(sheet?.getAttribute("aria-modal")).toBe("true");
    expect(sheet?.getAttribute("aria-label")).toBe("Filters");
    expect(document.activeElement).toBe(byId("first"));
  });

  it("traps Tab and Shift+Tab inside the sheet", () => {
    openWith(SheetDemo);
    byId("last")?.focus();
    key("Tab");
    expect(document.activeElement).toBe(byId("first"));
    key("Tab", { shiftKey: true });
    expect(document.activeElement).toBe(byId("last"));
  });

  it("Esc closes it through history and returns focus to the opener", () => {
    const opener = openWith(SheetDemo);
    const back = vi.spyOn(window.history, "back");
    key("Escape");
    expect(back).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(opener);
    finishMotion();
    expect(byId("sheet-filters")).toBeNull();
  });

  it("returns focus to a tapped opener that never took focus (Safari)", () => {
    mount(SheetDemo);
    const opener = byId("opener") as HTMLElement;
    act(() => {
      opener.dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    });
    expect(document.activeElement).toBe(document.body);
    click(opener);
    key("Escape");
    expect(document.activeElement).toBe(opener);
  });

  it("a scrim tap closes it through history", () => {
    openWith(SheetDemo);
    const back = vi.spyOn(window.history, "back");
    click(byId("scrim"));
    expect(back).toHaveBeenCalledTimes(1);
    finishMotion();
    expect(byId("sheet-filters")).toBeNull();
  });

  it("closes when the handle is released past 30% of its height", () => {
    const opener = openWith(SheetDemo);
    finishMotion();
    const back = vi.spyOn(window.history, "back");
    const handle = byId("sheet-filters-handle") as HTMLElement;
    pointer(handle, "pointerdown", 0, 0);
    pointer(handle, "pointermove", 130, 1000);
    pointer(handle, "pointerup", 130, 2000);
    expect(back).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(opener);
    finishMotion();
    expect(byId("sheet-filters")).toBeNull();
  });

  it("closes on a downward flick faster than 0.5 px/ms", () => {
    openWith(SheetDemo);
    finishMotion();
    const back = vi.spyOn(window.history, "back");
    const handle = byId("sheet-filters-handle") as HTMLElement;
    pointer(handle, "pointerdown", 0, 0);
    pointer(handle, "pointermove", 40, 20);
    pointer(handle, "pointerup", 40, 25);
    expect(back).toHaveBeenCalledTimes(1);
  });

  it("snaps back after a short, slow drag and stays open", () => {
    openWith(SheetDemo);
    finishMotion();
    const back = vi.spyOn(window.history, "back");
    const handle = byId("sheet-filters-handle") as HTMLElement;
    pointer(handle, "pointerdown", 0, 0);
    pointer(handle, "pointermove", 100, 1000);
    const panel = byId("sheet-filters") as HTMLElement;
    expect(gsap.getProperty(panel, "y")).toBe(100);
    pointer(handle, "pointerup", 100, 1500);
    finishMotion();
    expect(back).not.toHaveBeenCalled();
    expect(gsap.getProperty(panel, "y")).toBe(0);
    expect(byId("sheet-filters")).not.toBeNull();
  });

  it("browser Back closes the open sheet without going back twice", async () => {
    const opener = openWith(SheetDemo);
    const back = vi.spyOn(window.history, "back");
    await act(async () => {
      window.history.back();
      await new Promise((r) => setTimeout(r, 30));
    });
    expect(back).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(opener);
    finishMotion();
    expect(byId("sheet-filters")).toBeNull();
  });

  it("slides under normal motion and only fades under reduced motion", () => {
    openWith(SheetDemo);
    const panel = byId("sheet-filters") as HTMLElement;
    expect(gsap.getProperty(panel, "yPercent")).toBe(100);
    act(() => {
      root?.unmount();
    });
    document.body.innerHTML = "";

    document.documentElement.dataset["reducedMotion"] = "true";
    openWith(SheetDemo);
    const reduced = byId("sheet-filters") as HTMLElement;
    expect(gsap.getProperty(reduced, "yPercent")).toBe(0);
    expect(gsap.getProperty(reduced, "opacity")).toBe(0);
    finishMotion();
    expect(gsap.getProperty(reduced, "opacity")).toBe(1);
  });
});

describe("Popover", () => {
  it("opens as a labelled dialog, traps focus and Esc returns it", () => {
    const opener = openWith(PopoverDemo);
    const pop = byId("popover-wedge");
    expect(pop?.getAttribute("role")).toBe("dialog");
    expect(pop?.getAttribute("aria-label")).toBe("Chicken");
    expect(document.activeElement).toBe(byId("first"));
    byId("last")?.focus();
    key("Tab");
    expect(document.activeElement).toBe(byId("first"));

    const back = vi.spyOn(window.history, "back");
    key("Escape");
    expect(back).toHaveBeenCalledTimes(1);
    expect(document.activeElement).toBe(opener);
    finishMotion();
    expect(byId("popover-wedge")).toBeNull();
  });

  it("a tap outside closes it through history", () => {
    openWith(PopoverDemo);
    const back = vi.spyOn(window.history, "back");
    click(byId("scrim"));
    expect(back).toHaveBeenCalledTimes(1);
  });
});
