import { useRef } from "react";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Popover } from "../../src/components/Popover/index.ts";
import { Scrim } from "../../src/components/Scrim/index.ts";
import { finishAll } from "../../src/motion/registry.ts";

// T11c (SUMMIT-536): the Popover's close fade and the Scrim's fades run through the C7 registry,
// like the open fade (T11b), so `finishAll()` lands each at its end state instead of mid-fade.
let root: Root | null = null;

function render(node: React.ReactNode): void {
  if (!root) {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  }
  act(() => {
    root?.render(node);
  });
}

function Demo({ open }: { open: boolean }) {
  const anchor = useRef<HTMLButtonElement>(null);
  return (
    <>
      <button ref={anchor}>Wedge</button>
      <Popover id="wedge" label="Chicken" anchor={anchor} open={open} onClose={() => undefined}>
        <button>Swap</button>
      </Popover>
    </>
  );
}

const byTestId = (id: string) => document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

describe("overlay fades in the motion registry", () => {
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

  it("finishAll() ends the popover close fade, which unmounts the popover", () => {
    render(<Demo open />);
    act(() => {
      finishAll();
    });
    render(<Demo open={false} />);
    expect(byTestId("popover-wedge")?.dataset["state"]).toBe("closing");
    act(() => {
      finishAll();
    });
    expect(byTestId("popover-wedge")).toBeNull();
  });

  it("reopening during the close fade keeps the popover open", () => {
    render(<Demo open />);
    render(<Demo open={false} />);
    render(<Demo open />);
    act(() => {
      finishAll();
    });
    const panel = byTestId("popover-wedge");
    expect(panel?.dataset["state"]).toBe("open");
    expect(panel?.style.opacity).toBe("1");
  });

  it("finishAll() ends the scrim fade in at full opacity", () => {
    render(<Scrim visible onClose={() => undefined} />);
    act(() => {
      finishAll();
    });
    expect(byTestId("scrim")?.style.opacity).toBe("1");
  });

  it("a scrim reversed mid-fade never jumps to the end of the old fade first", () => {
    render(<Scrim visible onClose={() => undefined} />);
    render(<Scrim visible={false} onClose={() => undefined} />);
    expect(byTestId("scrim")?.style.opacity).not.toBe("1");
  });

  it("finishAll() ends the scrim fade out at zero opacity", () => {
    render(<Scrim visible onClose={() => undefined} />);
    act(() => {
      finishAll();
    });
    render(<Scrim visible={false} onClose={() => undefined} />);
    act(() => {
      finishAll();
    });
    expect(byTestId("scrim")?.style.opacity).toBe("0");
  });
});
