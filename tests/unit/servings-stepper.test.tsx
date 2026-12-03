import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ServingsStepper } from "../../src/components/ServingsStepper";

let root: Root | null = null;
let host: HTMLElement;

function render(value: number, onChange = vi.fn()): typeof onChange {
  act(() => {
    root?.render(<ServingsStepper value={value} onChange={onChange} />);
  });
  return onChange;
}

function q(testId: string): HTMLElement {
  const el = host.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  if (!el) throw new Error(`missing ${testId}`);
  return el;
}

function btn(testId: string): HTMLButtonElement {
  const el = q(testId);
  if (!(el instanceof HTMLButtonElement)) throw new Error(`${testId} is not a button`);
  return el;
}

describe("servings stepper", () => {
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

  it("is a labeled group that announces the count politely", () => {
    render(2);
    const group = q("servings");
    expect(group.getAttribute("role")).toBe("group");
    expect(group.getAttribute("aria-label")).toBe("Servings");
    expect(q("servings-value").textContent).toBe("2 servings");
    expect(q("servings-value").getAttribute("aria-live")).toBe("polite");
    render(1);
    expect(q("servings-value").textContent).toBe("1 serving");
  });

  it("steps up and down by one", () => {
    const onChange = render(3);
    act(() => {
      q("servings-more").click();
    });
    expect(onChange).toHaveBeenLastCalledWith(4);
    act(() => {
      q("servings-less").click();
    });
    expect(onChange).toHaveBeenLastCalledWith(2);
  });

  it("stops at 1 and 7 with the end buttons disabled", () => {
    const onChange = render(1);
    expect(btn("servings-less").disabled).toBe(true);
    expect(btn("servings-more").disabled).toBe(false);
    render(7, onChange);
    expect(btn("servings-more").disabled).toBe(true);
    act(() => {
      q("servings-more").click();
    });
    expect(onChange).not.toHaveBeenCalled();
  });

  it("names its buttons for screen readers", () => {
    render(2);
    expect(q("servings-less").getAttribute("aria-label")).toBe("Fewer servings");
    expect(q("servings-more").getAttribute("aria-label")).toBe("More servings");
  });

  it("styles with tokens only: no raw hex or px values", () => {
    const css = readFileSync("src/components/ServingsStepper/ServingsStepper.module.css", "utf8");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\d+(\.\d+)?px/);
  });
});
