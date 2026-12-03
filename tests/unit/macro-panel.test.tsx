import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it } from "vitest";
import { MacroPanel } from "../../src/components/MacroPanel";
import type { Macros } from "../../src/contracts/domain";

let root: Root | null = null;
let host: HTMLElement;

const MACROS: Macros = { kcal: 611.6, protein: 40.6, carbs: 68.2, fat: 18.4, fiber: 6.04 };

function render(macros: Macros, servings: number): void {
  act(() => {
    root?.render(<MacroPanel macros={macros} servings={servings} />);
  });
}

function q(testId: string): HTMLElement {
  const el = host.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  if (!el) throw new Error(`missing ${testId}`);
  return el;
}

describe("macro panel", () => {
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

  it("shows one bowl, rounded, and says it is approximate", () => {
    render(MACROS, 1);
    expect(q("macros-heading").textContent).toContain("1 bowl");
    expect(q("macros-heading").textContent).toContain("approximate");
    expect(q("macros-kcal").textContent).toBe("612 kcal");
    expect(q("macros-protein").textContent).toBe("41 g protein");
    expect(q("macros-carbs").textContent).toBe("68 g carbs");
    expect(q("macros-fat").textContent).toBe("18 g fat");
    expect(q("macros-fiber").textContent).toBe("6 g fiber");
  });

  it("keeps one decimal on fiber", () => {
    render({ ...MACROS, fiber: 6.44 }, 1);
    expect(q("macros-fiber").textContent).toBe("6.4 g fiber");
  });

  it("adds the servings total only above one serving", () => {
    render(MACROS, 1);
    expect(host.querySelector('[data-testid="macros-servings"]')).toBeNull();
    render(MACROS, 2);
    expect(q("macros-servings").textContent).toBe("2 servings = 1,224 kcal");
    expect(q("macros-kcal").textContent).toBe("612 kcal");
  });

  it("splits calories between protein, carbs and fat in a decorative bar", () => {
    render({ kcal: 500, protein: 25, carbs: 50, fat: 0, fiber: 0 }, 1);
    const bar = q("macros-bar");
    expect(bar.getAttribute("aria-hidden")).toBe("true");
    expect(q("macros-bar-protein").style.flexGrow).toBe("100");
    expect(q("macros-bar-carbs").style.flexGrow).toBe("200");
    expect(q("macros-bar-fat").style.flexGrow).toBe("0");
  });

  it("styles with tokens only: no raw hex or px values", () => {
    const css = readFileSync("src/components/MacroPanel/MacroPanel.module.css", "utf8");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\d+(\.\d+)?px/);
  });
});
