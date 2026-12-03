// T27 sauce station, wired the way the page wires it: the real reducer holds the draft, the sheet
// opens from useOverlay (spec: Sauce station, Focus management, Screen readers; W06, W17, D01).
type GsapMod = typeof import("gsap");
import { readFileSync } from "node:fs";
import { act, useEffect, useReducer } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Sauce } from "../../src/contracts/domain.ts";
import { PRESETS, SAUCE_COMPONENTS } from "../../src/data/index.ts";
import { initialState, reducer } from "../../src/state/reducer.ts";
import type { BowlState } from "../../src/state/types.ts";

type StationMod = typeof import("../../src/components/SauceStation/index.ts");
type SummaryMod = typeof import("../../src/components/SauceSummary/index.ts");
type UiMod = typeof import("../../src/state/ui.ts");
type PlatformMod = typeof import("../../src/platform/index.ts");

let root: Root | null = null;
let station: StationMod;
let summary: SummaryMod;
let ui: UiMod;
let gsap: GsapMod["gsap"];
// The station resolves the platform from the fresh module graph, so spies must use the same one.
let getPlatform: PlatformMod["getPlatform"];

function mount(node: React.ReactNode) {
  const host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => {
    root?.render(node);
  });
}

function byId(id: string): HTMLElement {
  const el = document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
  if (!el) throw new Error(`no element ${id}`);
  return el;
}

function maybe(id: string): HTMLElement | null {
  return document.querySelector<HTMLElement>(`[data-testid="${id}"]`);
}

function click(id: string) {
  act(() => {
    byId(id).click();
  });
}

function key(k: string, opts: KeyboardEventInit = {}) {
  act(() => {
    (document.activeElement ?? document.body).dispatchEvent(
      new KeyboardEvent("keydown", { key: k, bubbles: true, cancelable: true, ...opts }),
    );
  });
}

// The Host's latest state, read by the assertions.
const latest = { state: initialState };

function Host({ layout, start }: { layout: "sheet" | "pane"; start: BowlState }) {
  const [s, dispatch] = useReducer(reducer, start);
  const [overlay, setOverlay] = ui.useOverlay();
  useEffect(() => {
    latest.state = s;
  });
  return (
    <>
      <button
        data-testid="opener"
        onClick={() => {
          dispatch({ type: "draftOpen", index: null });
          setOverlay("sauce");
        }}
      >
        Open sauce station
      </button>
      <station.SauceStation
        open={layout === "pane" || overlay === "sauce"}
        draft={s.draft}
        components={[...SAUCE_COMPONENTS]}
        presets={[...PRESETS]}
        rejection={s.rejection}
        layout={layout}
        onToggle={(componentId) => {
          dispatch({ type: "draftToggle", componentId });
        }}
        onPreset={(presetId) => {
          dispatch({ type: "draftPreset", presetId });
        }}
        onCommit={() => {
          dispatch({ type: "draftCommit" });
          setOverlay(null);
        }}
        onClose={() => {
          setOverlay(null);
        }}
      />
    </>
  );
}

const withDraft = (components: string[]): BowlState => ({
  ...initialState,
  step: "sauce",
  draft: { components, editing: null },
});

function openSheet() {
  mount(<Host layout="sheet" start={{ ...initialState, step: "sauce" }} />);
  byId("opener").focus();
  click("opener");
}

beforeEach(async () => {
  vi.resetModules();
  ui = await import("../../src/state/ui.ts");
  ({ gsap } = await import("gsap"));
  station = await import("../../src/components/SauceStation/index.ts");
  summary = await import("../../src/components/SauceSummary/index.ts");
  ({ getPlatform } = await import("../../src/platform/index.ts"));
  window.history.replaceState(null, "", "/");
  latest.state = initialState;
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

describe("sauce station sheet (W06)", () => {
  it("is a modal dialog that takes focus, wraps Tab, closes on Esc and returns focus", () => {
    openSheet();
    const dialog = byId("sheet-sauce");
    expect(dialog.getAttribute("role")).toBe("dialog");
    expect(dialog.getAttribute("aria-modal")).toBe("true");
    expect(dialog.contains(document.activeElement)).toBe(true);

    const focusables = Array.from(
      dialog.querySelectorAll<HTMLElement>('button:not([disabled]), [tabindex="0"]'),
    );
    focusables.at(-1)?.focus();
    key("Tab");
    expect(dialog.contains(document.activeElement)).toBe(true);
    expect(document.activeElement).toBe(focusables[0]);

    key("Escape");
    expect(byId("sheet-sauce").dataset["state"]).toBe("closing");
    expect(document.activeElement).toBe(byId("opener"));
  });

  it("keeps the draft when it closes, so reopening resumes the sauce", () => {
    openSheet();
    click("sauce-chip-s-mayo");
    click("sauce-close");
    expect(latest.state.draft?.components).toEqual(["s-mayo"]);
  });

  it("fills every slot from a preset and marks the preset pressed", () => {
    openSheet();
    click("sauce-preset-spicy-mayo");
    expect(latest.state.draft?.components).toEqual(["s-kewpie", "s-sriracha", "s-lime"]);
    expect(byId("sauce-preset-spicy-mayo").getAttribute("aria-pressed")).toBe("true");
    expect(byId("sauce-name").textContent).toBe("Spicy mayo");
    expect(byId("sauce-tab-base").textContent).toContain("✓");
    expect(byId("sauce-tab-heat").textContent).toContain("✓");
    expect(byId("sauce-tab-sweet").textContent).not.toContain("✓");
  });

  it("enforces slot limits: a third heat is rejected with feedback and the draft is unchanged", () => {
    const play = vi.spyOn(getPlatform().audio, "play");
    vi.spyOn(getPlatform().audio, "muted").mockReturnValue(false);
    openSheet();
    click("sauce-tab-heat");
    click("sauce-chip-s-sriracha");
    click("sauce-chip-s-gochujang");
    const before = latest.state.draft?.components;
    click("sauce-chip-s-chipotle");
    expect(latest.state.draft?.components).toEqual(before);
    expect(latest.state.rejection?.target).toEqual({ kind: "slot", slot: "heat" });
    expect(byId("sauce-hint").textContent).toBe("The heat slot is full");
    expect(byId("sauce-live").textContent).toBe("The heat slot is full");
    expect(play).toHaveBeenCalledWith("error");
  });

  it("swaps the pick in a one-pick slot instead of rejecting", () => {
    openSheet();
    click("sauce-chip-s-mayo");
    click("sauce-chip-s-kewpie");
    expect(latest.state.draft?.components).toEqual(["s-kewpie"]);
    expect(latest.state.rejection).toBeNull();
  });

  it("stamps Named it!, plays the stamp and announces it when a custom mix matches a preset", () => {
    const play = vi.spyOn(getPlatform().audio, "play");
    vi.spyOn(getPlatform().audio, "muted").mockReturnValue(false);
    openSheet();
    click("sauce-chip-s-kewpie");
    click("sauce-tab-heat");
    click("sauce-chip-s-sriracha");
    expect(maybe("sauce-stamp")).toBeNull();
    click("sauce-tab-acid");
    click("sauce-chip-s-lime");
    expect(byId("sauce-stamp").textContent).toBe("Named it!");
    expect(byId("sauce-name").textContent).toBe("Spicy mayo");
    expect(byId("sauce-live").textContent).toBe("Sauce recognized: spicy mayo");
    expect(play).toHaveBeenCalledWith("stamp");
  });

  it("keeps the name with one extra and highlights the extra in the recipe line", () => {
    mount(
      <Host layout="sheet" start={withDraft(["s-kewpie", "s-sriracha", "s-lime", "s-garlic"])} />,
    );
    click("opener");
    // draftOpen(null) keeps an existing new-sauce draft.
    expect(byId("sauce-name").textContent).toBe("Spicy mayo");
    expect(byId("sauce-extra-s-garlic").textContent).toContain("Garlic");
    expect(byId("sauce-recipe").textContent).toContain("Kewpie mayo");
  });

  it("generates a name when nothing matches", () => {
    mount(<Host layout="sheet" start={withDraft(["s-yogurt", "s-lime", "s-garlic", "s-dill"])} />);
    click("opener");
    expect(maybe("sauce-stamp")).toBeNull();
    expect(byId("sauce-name").textContent).toMatch(/sauce$/);
  });

  it("blocks Add to bowl with a hint until there is a base, then commits", () => {
    openSheet();
    click("sauce-tab-heat");
    click("sauce-chip-s-sriracha");
    const commit = byId("sauce-commit");
    expect(commit.getAttribute("aria-disabled")).toBe("true");
    click("sauce-commit");
    expect(latest.state.bowl.sauces).toEqual([]);
    expect(byId("sauce-hint").textContent).toBe("Pick a base first");
    click("sauce-tab-base");
    click("sauce-chip-s-mayo");
    expect(byId("sauce-commit").getAttribute("aria-disabled")).toBe("false");
    click("sauce-commit");
    expect(latest.state.bowl.sauces).toEqual([["s-sriracha", "s-mayo"]]);
    expect(latest.state.draft).toBeNull();
  });

  it("moves between slot tabs with the arrow keys, Home and End", () => {
    openSheet();
    byId("sauce-tab-base").focus();
    key("ArrowRight");
    expect(document.activeElement).toBe(byId("sauce-tab-heat"));
    expect(byId("sauce-tab-heat").getAttribute("aria-selected")).toBe("true");
    expect(byId("sauce-slot-heat").getAttribute("role")).toBe("tabpanel");
    key("End");
    expect(document.activeElement).toBe(byId("sauce-tab-aromatic"));
    key("ArrowRight");
    expect(document.activeElement).toBe(byId("sauce-tab-base"));
    key("ArrowLeft");
    expect(document.activeElement).toBe(byId("sauce-tab-aromatic"));
    expect(byId("sauce-tab-heat").getAttribute("tabindex")).toBe("-1");
  });

  it("chips are toggle buttons with their slot rule as the group label", () => {
    openSheet();
    click("sauce-tab-aromatic");
    expect(byId("sauce-slot-aromatic").textContent).toContain("Up to 3");
    click("sauce-chip-s-garlic");
    expect(byId("sauce-chip-s-garlic").getAttribute("aria-pressed")).toBe("true");
    expect(byId("sauce-chip-s-ginger").getAttribute("aria-pressed")).toBe("false");
  });

  it("shows the sauce number, the components' allergens and kcal", () => {
    mount(<Host layout="sheet" start={withDraft(["s-kewpie", "s-sriracha", "s-lime"])} />);
    click("opener");
    expect(byId("sauce-title").textContent).toBe("Sauce 1 of 2");
    expect(byId("sauce-facts").textContent).toMatch(/Egg/);
    expect(byId("sauce-facts").textContent).toMatch(/40 g · \d+ kcal/);
  });
});

describe("sauce station pane (D01)", () => {
  it("shows all five slots as rows with +n expanders and no tabs", () => {
    mount(<Host layout="pane" start={withDraft(["s-mayo"])} />);
    expect(maybe("sheet-sauce")).toBeNull();
    expect(byId("sauce-station").getAttribute("role")).toBe("region");
    expect(maybe("sauce-tab-base")).toBeNull();
    for (const slot of ["base", "heat", "acid", "sweet", "aromatic"]) {
      expect(maybe(`sauce-slot-${slot}`)).not.toBeNull();
    }
    const more = byId("sauce-slot-base-more");
    expect(more.textContent).toMatch(/^\+\d+$/);
    expect(maybe("sauce-chip-s-salsa-verde")).toBeNull();
    click("sauce-slot-base-more");
    expect(maybe("sauce-chip-s-salsa-verde")).not.toBeNull();
  });

  it("fits the presets in two rows and expands the rest in place", () => {
    mount(<Host layout="pane" start={withDraft([])} />);
    const more = byId("sauce-presets-more");
    expect(more.textContent).toBe(`+${String(PRESETS.length - 7)}`);
    expect(maybe("sauce-preset-salsa-verde")).toBeNull();
    click("sauce-presets-more");
    expect(maybe("sauce-preset-salsa-verde")).not.toBeNull();
  });

  it("keeps a selected chip visible even when it sits past the fold", () => {
    mount(<Host layout="pane" start={withDraft(["s-salsa-verde"])} />);
    expect(maybe("sauce-chip-s-salsa-verde")?.getAttribute("aria-pressed")).toBe("true");
  });

  it("closes on Esc and from Back to steps", () => {
    const onClose = vi.fn();
    mount(
      <station.SauceStation
        draft={{ components: [], editing: null }}
        components={[...SAUCE_COMPONENTS]}
        presets={[...PRESETS]}
        rejection={null}
        layout="pane"
        onToggle={vi.fn()}
        onPreset={vi.fn()}
        onCommit={vi.fn()}
        onClose={onClose}
      />,
    );
    key("Escape");
    click("sauce-close");
    expect(onClose).toHaveBeenCalledTimes(2);
  });
});

describe("sauce summary and pad (W17)", () => {
  const spicy: Sauce = ["s-kewpie", "s-sriracha", "s-lime", "s-garlic"];

  it("shows name, style, components, allergens and kcal, with Edit and Remove", () => {
    const onEdit = vi.fn();
    const onRemove = vi.fn();
    mount(<summary.SauceSummary sauce={spicy} index={0} onEdit={onEdit} onRemove={onRemove} />);
    const card = byId("sauce-summary-0");
    expect(card.textContent).toContain("Spicy mayo");
    expect(card.textContent).toContain("drizzle");
    expect(card.textContent).toContain("Kewpie mayo · Sriracha · Lime · Garlic");
    expect(card.textContent).toContain("Egg");
    expect(card.textContent).toMatch(/\d+ kcal/);
    expect(byId("sauce-summary-edit-0").getAttribute("aria-label")).toBe("Edit Spicy mayo");
    click("sauce-summary-edit-0");
    click("sauce-summary-remove-0");
    expect(onEdit).toHaveBeenCalledWith(0);
    expect(onRemove).toHaveBeenCalledWith(0);
  });

  it("offers the station and quick picks before a sauce", () => {
    const onOpen = vi.fn();
    const onQuickPick = vi.fn();
    mount(
      <station.SaucePad
        sauces={[]}
        presets={[...PRESETS]}
        onOpen={onOpen}
        onQuickPick={onQuickPick}
        onEdit={vi.fn()}
        onRemove={vi.fn()}
      />,
    );
    click("sauce-pad-open");
    expect(onOpen).toHaveBeenCalledWith(null);
    click("sauce-pad-quick-teriyaki");
    expect(onQuickPick).toHaveBeenCalledWith("teriyaki");
    expect(maybe("sauce-pad-add-second")).toBeNull();
  });

  it("shows a card per sauce and Add a second sauce, hidden once there are two", () => {
    const onOpen = vi.fn();
    const props = {
      presets: [...PRESETS],
      onOpen,
      onQuickPick: vi.fn(),
      onEdit: vi.fn(),
      onRemove: vi.fn(),
    };
    mount(<station.SaucePad sauces={[spicy]} {...props} />);
    expect(maybe("sauce-summary-0")).not.toBeNull();
    expect(maybe("sauce-pad-quick-teriyaki")).toBeNull();
    click("sauce-pad-add-second");
    expect(onOpen).toHaveBeenCalledWith(null);
    act(() => {
      root?.render(<station.SaucePad sauces={[spicy, ["s-soy", "s-honey"]]} {...props} />);
    });
    expect(maybe("sauce-summary-1")).not.toBeNull();
    expect(maybe("sauce-pad-add-second")).toBeNull();
  });
});

describe("sauce station motion", () => {
  function hitHeatLimit() {
    openSheet();
    click("sauce-tab-heat");
    click("sauce-chip-s-sriracha");
    click("sauce-chip-s-gochujang");
    click("sauce-chip-s-chipotle");
    return byId("sauce-slot-heat").querySelector("[data-slot-group]");
  }

  it("shakes the full slot's chips on a rejection", () => {
    const group = hitHeatLimit();
    expect(gsap.getTweensOf(group).length).toBeGreaterThan(0);
  });

  it("does not shake under reduced motion, but still says the slot is full", () => {
    document.documentElement.dataset["reducedMotion"] = "true";
    const group = hitHeatLimit();
    expect(gsap.getTweensOf(group)).toHaveLength(0);
    expect(byId("sauce-hint").textContent).toBe("The heat slot is full");
  });

  it("fades the Named it! stamp in under reduced motion instead of slamming it", () => {
    document.documentElement.dataset["reducedMotion"] = "true";
    openSheet();
    click("sauce-preset-tzatziki");
    const tweens = gsap.getTweensOf(byId("sauce-stamp"));
    expect(tweens.length).toBeGreaterThan(0);
    for (const t of tweens) expect(Object.keys(t.vars)).not.toContain("scale");
  });
});

describe("sauce station fixtures", () => {
  async function harnessAt(id: string) {
    window.history.replaceState(null, "", `/dev/fixture/${id}`);
    const Harness = (await import("../../src/components/SauceStation/SauceStation.harness.tsx"))
      .default;
    mount(<Harness />);
  }

  it("w06 opens the sheet on Spicy mayo with garlic as the extra", async () => {
    await harnessAt("w06");
    expect(byId("sheet-sauce").dataset["state"]).toBe("open");
    expect(byId("sauce-stamp").textContent).toBe("Named it!");
    expect(maybe("sauce-extra-s-garlic")).not.toBeNull();
  });

  it("w17 shows the summary card and the second-sauce slot; w17-empty the launch pad", async () => {
    await harnessAt("w17");
    expect(maybe("sauce-summary-0")).not.toBeNull();
    expect(maybe("sauce-pad-add-second")).not.toBeNull();
    act(() => {
      root?.unmount();
    });
    await harnessAt("w17-empty");
    expect(maybe("sauce-pad-open")).not.toBeNull();
  });

  it("d01 shows the desktop pane", async () => {
    await harnessAt("d01");
    expect(byId("sauce-station").dataset["layout"]).toBe("pane");
    expect(maybe("sheet-sauce")).toBeNull();
  });
});

describe("sauce styles", () => {
  it("use tokens only: no raw hex or px values", () => {
    for (const file of [
      "src/components/SauceStation/SauceStation.module.css",
      "src/components/SauceStation/SaucePad.module.css",
      "src/components/SauceChip/SauceChip.module.css",
      "src/components/SauceSummary/SauceSummary.module.css",
    ]) {
      const css = readFileSync(file, "utf8");
      expect(css, file).not.toMatch(/#[0-9a-f]{3,8}\b/i);
      expect(css, file).not.toMatch(/\d+(\.\d+)?px/);
    }
  });
});
