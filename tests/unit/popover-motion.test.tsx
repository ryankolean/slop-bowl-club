import { useRef } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Popover } from "../../src/components/Popover/index.ts";
import { finishAll } from "../../src/motion/registry.ts";

// T11b (SUMMIT-534): the Popover's open fade runs through the C7 registry, so `finishAll()` (the
// fixture route, navigation, rapid taps) lands it at its end state instead of mid-fade.
let root: Root | null = null;

function Demo() {
  const anchor = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={anchor}>Wedge</button>
      <Popover id="wedge" label="Chicken" anchor={anchor} open onClose={() => undefined}>
        <button>Swap</button>
      </Popover>
    </>
  );
}

describe("popover motion", () => {
  beforeEach(() => {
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
    vi.restoreAllMocks();
  });

  it("finishAll() ends the open fade at full opacity and scale", () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => {
      root?.render(<Demo />);
    });
    const panel = document.querySelector<HTMLElement>('[data-testid="popover-wedge"]');
    expect(panel?.style.opacity).toBe("0");
    finishAll();
    expect(panel?.style.opacity).toBe("1");
    expect(panel?.style.transform).not.toMatch(/scale\(0/);
  });
});
