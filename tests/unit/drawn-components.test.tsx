// T67: the builder's components wear the drawn frames (T66). The frame classes have no specificity,
// so what can go wrong is a module that quietly clears the drawing; these tests pin that.
import { readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AllergenTags } from "../../src/components/AllergenTags";
import { EmptyStep, FilterBar } from "../../src/components/FilterBar";
import { FilterConflicts } from "../../src/components/FiltersSheet";
import { LegendButton } from "../../src/components/Legend";
import { PortionControl } from "../../src/components/PortionControl";
import { SauceChip } from "../../src/components/SauceChip";
import { SaucePad } from "../../src/components/SauceStation/SaucePad";
import { SauceSummary } from "../../src/components/SauceSummary";
import { ServingsStepper } from "../../src/components/ServingsStepper";
import { StepTabs } from "../../src/components/StepTabs";
import { ActionBar } from "../../src/pages/build/ActionBar";
import { initialState } from "../../src/state/reducer";

const noop = (): void => undefined;

function draw(node: ReactNode): HTMLElement {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(node);
  return host;
}

function q(host: HTMLElement, selector: string): Element {
  const el = host.querySelector(selector);
  if (!el) throw new Error(`missing ${selector}`);
  return el;
}

const id = (testId: string): string => `[data-testid="${testId}"]`;

/** Every module with a framed element, and the selectors of those elements. */
const FRAMED: Readonly<Record<string, readonly string[]>> = {
  "IngredientCard/IngredientCard": [".surface", ".flag"],
  "CheckBadge/CheckBadge": [".badge"],
  "PortionControl/PortionControl": [".group"],
  "ServingsStepper/ServingsStepper": [".stepper"],
  "FilterBar/FilterBar": [".chip", ".pill", ".clear"],
  "FiltersSheet/FiltersSheet": [".conflict", ".show"],
  "ProteinMeter/ProteinMeter": [".track", ".fill"],
  "Legend/Legend": [".open > span"],
  "AllergenTags/AllergenTags": [".tag"],
  "SauceStation/SaucePad": [".launch", ".open", ".second"],
  "SauceStation/SauceStation": [".stamp", ".commit"],
  "SauceChip/SauceChip": [".chip"],
  "SauceSummary/SauceSummary": [".card", ".edit", ".allergen"],
};

describe("drawn frames on the builder's components", () => {
  it.each(Object.entries(FRAMED))("%s never clears its drawing", (file, selectors) => {
    const css = readFileSync(`src/components/${file}.module.css`, "utf8").replace(
      /\/\*[\s\S]*?\*\//g,
      "",
    );
    const rules = [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((r) => ({
      on: (r[1] ?? "").split(",").map((s) => s.trim()),
      body: r[2] ?? "",
    }));
    for (const selector of selectors) {
      const own = rules.filter((r) => r.on.includes(selector));
      expect(own.length, selector).toBeGreaterThan(0);
      for (const { body } of own) {
        // The `border` shorthand resets border-image; `background` resets the clip.
        expect(body, selector).not.toMatch(/(^|[\s;])(border|background|border-radius):/);
      }
    }
  });

  it("frames filter chips, and marks a pressed one with a drawn check", () => {
    const host = draw(
      <FilterBar
        filters={{ diet: "vegan", freeOf: [] }}
        layout="chips"
        onFilters={noop}
        onOpen={noop}
      />,
    );
    const on = q(host, id("filterbar-diet-vegan"));
    const off = q(host, id("filterbar-diet-all"));
    expect(on.classList.contains("frame-pill")).toBe(true);
    expect(off.classList.contains("frame-pill")).toBe(true);
    expect(on.querySelector('.frame-circle[aria-hidden="true"]')).not.toBeNull();
    expect(off.querySelector(".frame-circle")).toBeNull();
    expect(on.textContent).toBe("Vegan");
  });

  it("frames the phone's Filters button and the empty step's button", () => {
    const bar = draw(
      <FilterBar
        filters={{ diet: "all", freeOf: [] }}
        layout="button"
        onFilters={noop}
        onOpen={noop}
      />,
    );
    expect(bar.querySelector(`${id("filterbar-open")} > .frame-pill`)).not.toBeNull();
    const empty = draw(<EmptyStep onClear={noop} />);
    expect(q(empty, id("filters-empty-clear")).classList.contains("frame-pill")).toBe(true);
  });

  it("frames a filter warning as a card", () => {
    const host = draw(
      <FilterConflicts
        bowl={{ ...initialState.bowl, protein: [{ id: "chicken-thigh", portion: "regular" }] }}
        filters={{ diet: "vegan", freeOf: [] }}
        onRemove={noop}
      />,
    );
    expect(q(host, id("conflict-chicken-thigh")).classList.contains("frame-card")).toBe(true);
  });

  it("draws the portion control as one pill, not three", () => {
    const host = draw(<PortionControl label="Portion" value="light" onChange={noop} />);
    expect(q(host, '[role="radiogroup"]').classList.contains("frame-pill")).toBe(true);
    expect(host.querySelectorAll('[class*="frame-"]')).toHaveLength(1);
  });

  it("frames the servings stepper", () => {
    const host = draw(<ServingsStepper value={2} onChange={noop} />);
    expect(q(host, id("servings")).classList.contains("frame-pill")).toBe(true);
  });

  it("underlines only the current step, with a brush stroke", () => {
    const host = draw(<StepTabs step="veg" bowl={initialState.bowl} onStep={noop} />);
    expect(host.querySelectorAll("svg[data-stroke]")).toHaveLength(1);
    expect(q(host, `${id("tab-veg")} svg`).getAttribute("aria-hidden")).toBe("true");
  });

  it("frames allergen tags and varies the line along the row", () => {
    const host = draw(<AllergenTags allergens={["soy", "egg"]} />);
    const tag = q(host, id("tag-soy"));
    expect(tag.classList.contains("frame-pill")).toBe(true);
    expect(tag.parentElement?.classList.contains("frame-slot")).toBe(true);
  });

  it("draws the legend button's ring", () => {
    const host = draw(<LegendButton onOpen={noop} />);
    expect(q(host, `${id("legend-open")} > span`).classList.contains("frame-circle")).toBe(true);
  });

  it("frames sauce chips, and marks a pressed one with a drawn check", () => {
    const chip = (pressed: boolean) =>
      draw(<SauceChip label="Lime" pressed={pressed} testId="chip" onPress={noop} />);
    expect(q(chip(false), id("chip")).classList.contains("frame-pill")).toBe(true);
    expect(chip(false).querySelector(".frame-circle")).toBeNull();
    expect(chip(true).querySelector(".frame-circle")).not.toBeNull();
  });

  it("frames the sauce pad's launch card and button, and each sauce's card", () => {
    const pad = (sauces: string[][]) =>
      draw(
        <SaucePad
          sauces={sauces}
          presets={[]}
          onOpen={noop}
          onQuickPick={noop}
          onEdit={noop}
          onRemove={noop}
        />,
      );
    const open = q(pad([]), id("sauce-pad-open"));
    expect(open.classList.contains("frame-pill")).toBe(true);
    expect(open.parentElement?.classList.contains("frame-card")).toBe(true);
    expect(
      q(pad([["s-kewpie"]]), id("sauce-pad-add-second")).classList.contains("frame-card"),
    ).toBe(true);
    const sauce = draw(
      <SauceSummary sauce={["s-kewpie"]} index={0} onEdit={noop} onRemove={noop} />,
    );
    expect(q(sauce, id("sauce-summary-0")).classList.contains("frame-card")).toBe(true);
    expect(q(sauce, id("sauce-summary-edit-0")).classList.contains("frame-pill")).toBe(true);
  });

  it("frames the action bar's main button, with no shade while it is disabled", () => {
    const host = draw(<ActionBar state={initialState} onStep={noop} onReveal={noop} />);
    expect(q(host, id("actionbar-next")).classList.contains("frame-pill")).toBe(true);
    const css = readFileSync("src/pages/build/Build.module.css", "utf8");
    expect(css).toMatch(
      /\.next:disabled \{[^}]*border-image-source: var\(--frame-pill-disabled\);/,
    );
    const station = readFileSync("src/components/SauceStation/SauceStation.module.css", "utf8");
    expect(station).toMatch(
      /\.commit\[aria-disabled="true"\] \{[^}]*border-image-source: var\(--frame-pill-disabled\);/,
    );
  });
});
