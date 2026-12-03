import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { PortionControl } from "../../src/components/PortionControl";
import type { Portion } from "../../src/contracts/domain";

let root: Root | null = null;
let host: HTMLElement;

function render(value: Portion, onChange = vi.fn()): typeof onChange {
  act(() => {
    root?.render(<PortionControl label="Portion for Tofu" value={value} onChange={onChange} />);
  });
  return onChange;
}

const radios = (): HTMLElement[] => [...host.querySelectorAll<HTMLElement>('[role="radio"]')];
const radio = (p: Portion): HTMLElement => {
  const el = host.querySelector<HTMLElement>(`[data-testid="card-portion-${p}"]`);
  if (!el) throw new Error(`missing ${p}`);
  return el;
};

function key(el: HTMLElement, k: string): void {
  act(() => {
    el.dispatchEvent(new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true }));
  });
}

describe("portion control", () => {
  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    document.body.innerHTML = "";
  });

  it("is a labeled radio group of Light, Regular and Extra", () => {
    render("regular");
    const group = host.querySelector('[role="radiogroup"]');
    expect(group?.getAttribute("aria-label")).toBe("Portion for Tofu");
    expect(radios().map((r) => r.getAttribute("aria-label"))).toEqual([
      "Light",
      "Regular",
      "Extra",
    ]);
    expect(radios().map((r) => r.textContent)).toEqual(["Light", "Reg", "Extra"]);
  });

  it("checks the current portion and makes it the only tab stop", () => {
    render("extra");
    expect(radios().map((r) => r.getAttribute("aria-checked"))).toEqual(["false", "false", "true"]);
    expect(radios().map((r) => r.tabIndex)).toEqual([-1, -1, 0]);
  });

  it("moves the choice with the arrow keys and wraps at the ends", () => {
    const onChange = render("regular");
    key(radio("regular"), "ArrowRight");
    expect(onChange).toHaveBeenLastCalledWith("extra");
    expect(document.activeElement).toBe(radio("extra"));
    key(radio("regular"), "ArrowLeft");
    expect(onChange).toHaveBeenLastCalledWith("light");
    key(radio("regular"), "ArrowDown");
    expect(onChange).toHaveBeenLastCalledWith("extra");
    key(radio("regular"), "ArrowUp");
    expect(onChange).toHaveBeenLastCalledWith("light");

    render("extra", onChange);
    key(radio("extra"), "ArrowRight");
    expect(onChange).toHaveBeenLastCalledWith("light");
    render("light", onChange);
    key(radio("light"), "ArrowLeft");
    expect(onChange).toHaveBeenLastCalledWith("extra");
  });

  it("jumps to the ends with Home and End", () => {
    const onChange = render("regular");
    key(radio("regular"), "End");
    expect(onChange).toHaveBeenLastCalledWith("extra");
    key(radio("regular"), "Home");
    expect(onChange).toHaveBeenLastCalledWith("light");
  });

  it("ignores other keys", () => {
    const onChange = render("regular");
    key(radio("regular"), "a");
    expect(onChange).not.toHaveBeenCalled();
  });

  it("sets the portion on click", () => {
    const onChange = render("regular");
    act(() => {
      radio("light").click();
    });
    expect(onChange).toHaveBeenCalledWith("light");
  });
});
