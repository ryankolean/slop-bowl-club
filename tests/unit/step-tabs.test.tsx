// Spec, Focus management: the step tabs are a role="tablist" with arrow keys. Roving tabindex,
// Home/End, manual activation (Enter, Space or a click), and the done check and count per F01/F02.
import { cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useState } from "react";
import { afterEach, describe, expect, it, vi } from "vitest";
import type { Bowl, BuilderStep } from "../../src/contracts/domain.ts";
import { STEP_PANEL_ID, StepTabs } from "../../src/components/StepTabs/index.ts";

const EMPTY: Bowl = { base: [], protein: [], veg: [], sauces: [] };
const ONE_BASE: Bowl = { ...EMPTY, base: [{ id: "rice-jasmine", portion: "regular" }] };

function tab(step: BuilderStep): HTMLElement {
  return screen.getByTestId(`tab-${step}`);
}

function Controlled({ start = "base" as BuilderStep, bowl = EMPTY }) {
  const [step, setStep] = useState<BuilderStep>(start);
  return <StepTabs step={step} bowl={bowl} onStep={setStep} />;
}

afterEach(() => {
  cleanup();
});

describe("StepTabs", () => {
  it("is a labelled tablist of four tabs controlling the step panel", () => {
    render(<StepTabs step="protein" bowl={EMPTY} onStep={vi.fn()} />);
    const list = screen.getByRole("tablist");
    expect(list.getAttribute("aria-label")).toBe("Steps");
    const tabs = screen.getAllByRole("tab");
    expect(tabs.map((t) => t.textContent)).toEqual(["Base", "Protein", "Veggies", "Sauce"]);
    for (const t of tabs) expect(t.getAttribute("aria-controls")).toBe(STEP_PANEL_ID);
  });

  it("marks only the current step selected and tabbable", () => {
    render(<StepTabs step="veg" bowl={EMPTY} onStep={vi.fn()} />);
    expect(tab("veg").getAttribute("aria-selected")).toBe("true");
    expect(tab("veg").tabIndex).toBe(0);
    for (const s of ["base", "protein", "sauce"] as const) {
      expect(tab(s).getAttribute("aria-selected")).toBe("false");
      expect(tab(s).tabIndex).toBe(-1);
    }
  });

  it("moves focus with the arrow keys, wrapping at both ends, without selecting", () => {
    const onStep = vi.fn();
    render(<StepTabs step="base" bowl={EMPTY} onStep={onStep} />);
    tab("base").focus();
    fireEvent.keyDown(tab("base"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(tab("protein"));
    expect(tab("protein").tabIndex).toBe(0);
    expect(tab("base").tabIndex).toBe(-1);
    fireEvent.keyDown(tab("protein"), { key: "ArrowLeft" });
    fireEvent.keyDown(tab("base"), { key: "ArrowLeft" });
    expect(document.activeElement).toBe(tab("sauce"));
    fireEvent.keyDown(tab("sauce"), { key: "ArrowRight" });
    expect(document.activeElement).toBe(tab("base"));
    expect(onStep).not.toHaveBeenCalled();
  });

  it("jumps to the first and last tab with Home and End", () => {
    render(<StepTabs step="protein" bowl={EMPTY} onStep={vi.fn()} />);
    tab("protein").focus();
    fireEvent.keyDown(tab("protein"), { key: "End" });
    expect(document.activeElement).toBe(tab("sauce"));
    fireEvent.keyDown(tab("sauce"), { key: "Home" });
    expect(document.activeElement).toBe(tab("base"));
  });

  it("selects the focused tab with Enter or Space", () => {
    render(<Controlled />);
    tab("base").focus();
    fireEvent.keyDown(tab("base"), { key: "ArrowRight" });
    fireEvent.keyDown(tab("protein"), { key: "Enter" });
    expect(tab("protein").getAttribute("aria-selected")).toBe("true");
    fireEvent.keyDown(tab("protein"), { key: "ArrowRight" });
    fireEvent.keyDown(tab("veg"), { key: " " });
    expect(tab("veg").getAttribute("aria-selected")).toBe("true");
  });

  it("selects a tab on click", () => {
    render(<Controlled />);
    fireEvent.click(tab("sauce"));
    expect(tab("sauce").getAttribute("aria-selected")).toBe("true");
    expect(tab("sauce").tabIndex).toBe(0);
  });

  it("hands the tab stop back to the selected tab when focus leaves the list", () => {
    render(
      <>
        <StepTabs step="base" bowl={EMPTY} onStep={vi.fn()} />
        <button type="button">elsewhere</button>
      </>,
    );
    tab("base").focus();
    fireEvent.keyDown(tab("base"), { key: "ArrowRight" });
    expect(tab("protein").tabIndex).toBe(0);
    const out = screen.getByText("elsewhere");
    fireEvent.blur(tab("protein"), { relatedTarget: out });
    expect(tab("base").tabIndex).toBe(0);
    expect(tab("protein").tabIndex).toBe(-1);
  });

  it("checks steps that are done and counts the current one", () => {
    const bowl: Bowl = {
      ...ONE_BASE,
      protein: [{ id: "chicken-thigh", portion: "regular" }],
      veg: [{ id: "broccoli", portion: "regular" }],
    };
    render(<StepTabs step="veg" bowl={bowl} onStep={vi.fn()} />);
    expect(screen.getByTestId("tab-base-done")).toBeTruthy();
    expect(screen.getByTestId("tab-protein-done")).toBeTruthy();
    expect(screen.queryByTestId("tab-veg-done")).toBeNull();
    expect(screen.queryByTestId("tab-sauce-done")).toBeNull();
    expect(screen.getByTestId("tab-veg-count").textContent).toBe("1/4");
    // The check is decoration; screen readers hear "done".
    expect(tab("base").textContent).toContain("done");
  });

  it("shows no count on the current step before its first pick", () => {
    render(<StepTabs step="protein" bowl={ONE_BASE} onStep={vi.fn()} />);
    expect(screen.queryByTestId("tab-protein-count")).toBeNull();
  });
});
