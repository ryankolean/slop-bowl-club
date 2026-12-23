import { gsap } from "gsap";
import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ProteinMeter } from "../../src/components/ProteinMeter";
import type { Macros } from "../../src/contracts/domain";
import { finishAll } from "../../src/motion/registry";
import { getPlatform } from "../../src/platform";

let root: Root | null = null;
let host: HTMLElement;

const m = (protein: number, kcal = 600, carbs = 70, fat = 20): Macros => ({
  kcal,
  protein,
  carbs,
  fat,
  fiber: 6,
});

function render(macros: Macros): void {
  act(() => {
    root?.render(<ProteinMeter macros={macros} />);
  });
}

function q(testId: string): HTMLElement {
  const el = host.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  if (!el) throw new Error(`missing ${testId}`);
  return el;
}

describe("protein meter", () => {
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
    delete document.documentElement.dataset["reducedMotion"];
    vi.restoreAllMocks();
  });

  it("is a meter with the rounded protein as its value", () => {
    render(m(31.6));
    const meter = host.querySelector('[role="meter"]');
    expect(meter?.getAttribute("aria-valuenow")).toBe("32");
    expect(meter?.getAttribute("aria-valuemin")).toBe("0");
    expect(meter?.getAttribute("aria-valuemax")).toBe("50");
    expect(meter?.getAttribute("aria-label")).toBe("Protein");
    expect(meter?.getAttribute("data-testid")).toBe("protein-meter-value");
  });

  it("reads the grams and the last mark passed", () => {
    const text = (p: number) => {
      render(m(p));
      return host.querySelector('[role="meter"]')?.getAttribute("aria-valuetext");
    };
    expect(text(0)).toBe("0 grams protein");
    expect(text(1)).toBe("1 gram protein");
    expect(text(12)).toBe("12 grams protein");
    expect(text(20)).toBe("20 grams protein, past the 20 gram mark");
    expect(text(32)).toBe("32 grams protein, past the 30 gram mark");
    expect(text(47)).toBe("47 grams protein, past the 40 gram mark");
  });

  it("keeps the value inside the range above 50 grams", () => {
    render(m(64));
    const meter = host.querySelector('[role="meter"]');
    expect(meter?.getAttribute("aria-valuenow")).toBe("64");
    expect(meter?.getAttribute("aria-valuemax")).toBe("64");
    expect(gsap.getProperty(q("protein-meter-fill"), "xPercent")).toBe(0);
  });

  it("draws ticks at 20, 30 and 40 grams and marks the ones reached", () => {
    render(m(32));
    expect(q("protein-meter-tick-20").style.left).toBe("40%");
    expect(q("protein-meter-tick-30").style.left).toBe("60%");
    expect(q("protein-meter-tick-40").style.left).toBe("80%");
    expect(q("protein-meter-tick-20").dataset["reached"]).toBe("true");
    expect(q("protein-meter-tick-30").dataset["reached"]).toBe("true");
    expect(q("protein-meter-tick-40").dataset["reached"]).toBe("false");
    expect(q("protein-meter-tick-20").closest('[aria-hidden="true"]')).not.toBeNull();
  });

  it("hides the counting numbers and gives screen readers the final values", () => {
    render(m(32, 612, 71, 19));
    for (const id of [
      "protein-meter-count",
      "protein-meter-kcal-count",
      "protein-meter-carbs-count",
      "protein-meter-fat-count",
    ]) {
      expect(q(id).getAttribute("aria-hidden")).toBe("true");
    }
    expect(q("protein-meter-kcal").textContent).toContain("612 kcal");
    expect(q("protein-meter-carbs").textContent).toContain("71 g carbs");
    expect(q("protein-meter-fat").textContent).toContain("19 g fat");
  });

  it("shows the values at once on first render", () => {
    render(m(32, 612, 71, 19));
    expect(q("protein-meter-count").textContent).toBe("32");
    expect(q("protein-meter-kcal-count").textContent).toBe("612");
    expect(gsap.getProperty(q("protein-meter-fill"), "xPercent")).toBe(-36);
  });

  it("counts up to a new value and fills the bar with a transform", () => {
    render(m(10, 300, 40, 10));
    render(m(32, 612, 71, 19));
    expect(q("protein-meter-count").textContent).not.toBe("32");
    expect(host.querySelector('[role="meter"]')?.getAttribute("aria-valuenow")).toBe("32");
    act(() => {
      finishAll();
    });
    expect(q("protein-meter-count").textContent).toBe("32");
    expect(q("protein-meter-kcal-count").textContent).toBe("612");
    expect(q("protein-meter-carbs-count").textContent).toBe("71");
    expect(q("protein-meter-fat-count").textContent).toBe("19");
    expect(gsap.getProperty(q("protein-meter-fill"), "xPercent")).toBe(-36);
    expect(q("protein-meter-fill").style.width).toBe("");
  });

  it("jumps to the new value under reduced motion", () => {
    document.documentElement.dataset["reducedMotion"] = "true";
    render(m(10));
    render(m(32));
    expect(q("protein-meter-count").textContent).toBe("32");
    expect(gsap.getProperty(q("protein-meter-fill"), "xPercent")).toBe(-36);
  });

  it("jumps to the new value when the system asks for reduced motion", () => {
    vi.stubGlobal(
      "matchMedia",
      (query: string) => ({ matches: query.includes("reduce"), media: query }) as MediaQueryList,
    );
    try {
      render(m(10));
      render(m(32));
      expect(q("protein-meter-count").textContent).toBe("32");
    } finally {
      vi.unstubAllGlobals();
    }
  });

  it("pops when a change crosses a mark on the way up, never on first render or on the way down", () => {
    const play = vi.spyOn(getPlatform().audio, "play");
    render(m(25));
    expect(play).not.toHaveBeenCalled();
    render(m(34));
    expect(play).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledWith("pop");
    render(m(20));
    expect(play).toHaveBeenCalledTimes(1);
    render(m(45));
    expect(play).toHaveBeenCalledTimes(2);
  });

  it("stays quiet when sound is off", () => {
    const audio = getPlatform().audio;
    const play = vi.spyOn(audio, "play");
    vi.spyOn(audio, "muted").mockReturnValue(true);
    render(m(10));
    render(m(35));
    expect(play).not.toHaveBeenCalled();
  });

  it("slides the drawn fill inside a clipped, drawn track, so its end keeps its shape", () => {
    render(m(32));
    const fill = q("protein-meter-fill");
    expect(fill.classList.contains("frame-fill")).toBe(true);
    expect(fill.parentElement?.classList.contains("frame-track")).toBe(true);
    expect(gsap.getProperty(fill, "scaleX")).toBe(1);
    const css = readFileSync("src/components/ProteinMeter/ProteinMeter.module.css", "utf8");
    expect(/\.track \{[^}]*overflow: hidden;/.test(css)).toBe(true);
  });

  it("styles with tokens only: no raw hex or px values", () => {
    const css = readFileSync("src/components/ProteinMeter/ProteinMeter.module.css", "utf8");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\d+(\.\d+)?px/);
  });
});
