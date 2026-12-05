// T21b (SUMMIT-540): a popover whose content grows after it opened (Save video appears once the
// encoder probe answers) is placed again, so it stays anchored to its control instead of keeping
// the position measured for its smaller self.
import { act, useRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Popover } from "../../src/components/Popover/index.ts";
import { finishAll } from "../../src/motion/registry.ts";
import { GUTTER, SPACE } from "../../src/styles/tokens.ts";

const VW = 1280;
const VH = 800;
const ANCHOR = DOMRect.fromRect({ x: 600, y: 600, width: 80, height: 40 });
const GAP = SPACE[1];

let root: Root | null = null;
let panelSize = { width: 200, height: 100 };
const observers: FakeResizeObserver[] = [];

class FakeResizeObserver {
  targets = new Set<Element>();
  constructor(readonly cb: ResizeObserverCallback) {
    observers.push(this);
  }
  observe(el: Element): void {
    this.targets.add(el);
  }
  unobserve(el: Element): void {
    this.targets.delete(el);
  }
  disconnect(): void {
    this.targets.clear();
  }
}

function resize(): void {
  for (const o of observers) {
    if (o.targets.size === 0) continue;
    const entries = [...o.targets].map((target) => ({ target }) as ResizeObserverEntry);
    o.cb(entries, o);
  }
}

function watching(): number {
  return observers.reduce((n, o) => n + o.targets.size, 0);
}

function Demo({ open }: { open: boolean }) {
  const anchor = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={anchor} data-testid="anchor">
        Share image
      </button>
      <Popover id="share" label="Share" anchor={anchor} open={open} onClose={() => undefined}>
        <button>Save image</button>
      </Popover>
    </>
  );
}

function panel(): HTMLElement | null {
  return document.querySelector<HTMLElement>('[data-testid="popover-share"]');
}

describe("a popover whose content grows while open", () => {
  beforeEach(() => {
    observers.length = 0;
    panelSize = { width: 200, height: 100 };
    vi.stubGlobal("ResizeObserver", FakeResizeObserver);
    Object.defineProperty(document.documentElement, "clientWidth", { configurable: true, value: VW });
    Object.defineProperty(document.documentElement, "clientHeight", { configurable: true, value: VH });
    vi.spyOn(HTMLElement.prototype, "getBoundingClientRect").mockImplementation(function (
      this: HTMLElement,
    ) {
      if (this.dataset["testid"] === "anchor") return ANCHOR;
      return DOMRect.fromRect({ x: 0, y: 0, ...panelSize });
    });
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    document.body.innerHTML = "";
    vi.restoreAllMocks();
    vi.unstubAllGlobals();
  });

  function render(open: boolean): void {
    act(() => {
      root?.render(<Demo open={open} />);
    });
  }

  function mount(): void {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    render(true);
  }

  it("is placed again for its new size, still anchored and centered on its control", () => {
    mount();
    expect(panel()?.style.top).toBe(`${ANCHOR.bottom + GAP}px`);
    expect(panel()?.style.left).toBe(`${ANCHOR.left + ANCHOR.width / 2 - 100}px`);

    // Taller than the room below the control, and wider: it flips above and re-centers.
    panelSize = { width: 300, height: 300 };
    act(() => {
      resize();
    });
    expect(ANCHOR.bottom + GAP + 300 > VH - GUTTER).toBe(true);
    expect(panel()?.style.top).toBe(`${ANCHOR.top - GAP - 300}px`);
    expect(panel()?.style.left).toBe(`${ANCHOR.left + ANCHOR.width / 2 - 150}px`);
  });

  it("stops watching its size once it closes and once it unmounts", () => {
    mount();
    expect(watching()).toBe(1);
    render(false);
    expect(watching()).toBe(0);
    act(() => {
      finishAll();
    });
    expect(panel()).toBeNull();
    render(true);
    expect(watching()).toBe(1);
    act(() => {
      root?.unmount();
    });
    root = null;
    expect(watching()).toBe(0);
  });
});
