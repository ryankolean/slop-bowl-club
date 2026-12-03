import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ALLERGEN_INFO, AllergenTags, NO_ALLERGENS } from "../../src/components/AllergenTags";
import { ALLERGENS } from "../../src/contracts/constants";
import type { AllergenTagsProps } from "../../src/contracts/ui";

let root: Root | null = null;
let host: HTMLElement;

function render(props: AllergenTagsProps): void {
  act(() => {
    root?.render(<AllergenTags {...props} />);
  });
}

const tags = (): HTMLElement[] => [...host.querySelectorAll<HTMLElement>("[data-allergen]")];

describe("allergen tags", () => {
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

  it("shows one labeled tag per allergen in the fixed allergen order", () => {
    render({ allergens: ["soy", "peanut", "gluten"] });
    expect(tags().map((t) => t.dataset["allergen"])).toEqual(["peanut", "soy", "gluten"]);
    expect(tags().map((t) => t.textContent)).toEqual(["Peanut", "Soy", "Gluten"]);
    for (const t of tags())
      expect(t.querySelector("svg")?.getAttribute("aria-hidden")).toBe("true");
  });

  it("has a label and a one-line description for all nine allergens", () => {
    for (const a of ALLERGENS) {
      expect(ALLERGEN_INFO[a].label.length).toBeGreaterThan(0);
      expect(ALLERGEN_INFO[a].description.length).toBeGreaterThan(0);
    }
    expect(NO_ALLERGENS.label).toBe("No major allergens");
  });

  it("says No major allergens when there are none", () => {
    render({ allergens: [] });
    expect(tags().map((t) => t.dataset["allergen"])).toEqual(["none"]);
    expect(host.textContent).toContain("No major allergens");
  });

  it("keeps the label as the accessible name of a compact tag", () => {
    render({ allergens: ["sesame"], compact: true });
    const tag = tags()[0];
    expect(tag?.dataset["compact"]).toBe("true");
    expect(tag?.textContent).toBe("Sesame");
    expect(tag?.querySelector("[data-sr]")?.textContent).toBe("Sesame");
  });

  it("renders plain tags without onOpenLegend, so card tags are not tap targets", () => {
    render({ allergens: ["egg", "dairy"] });
    expect(host.querySelectorAll("button")).toHaveLength(0);
  });

  it("makes standalone tags buttons that open the legend at their allergen", () => {
    const onOpenLegend = vi.fn();
    render({ allergens: ["egg", "fish"], onOpenLegend });
    const buttons = [...host.querySelectorAll("button")];
    expect(buttons.map((b) => b.textContent)).toEqual(["Egg", "Fish"]);
    expect(buttons[0]?.getAttribute("aria-haspopup")).toBe("dialog");
    act(() => {
      buttons[1]?.click();
    });
    expect(onOpenLegend).toHaveBeenCalledWith("fish");
  });
});
