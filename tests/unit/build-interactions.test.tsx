// T30b: the builder's keyboard shortcuts, first-visit prompt and wiggle, hover cross-highlight and
// Surprise me with Undo, on the real Build page. The lazy page loads once before the tests
// (support/buildPage.ts), so no test races its import and the fake-timer tests do not depend on order.
import { act, cleanup, fireEvent, render, screen } from "@testing-library/react";
import { useEffect } from "react";
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { App } from "../../src/App.tsx";
import { clearToast } from "../../src/components/Toast/index.ts";
import type { Bowl } from "../../src/contracts/domain.ts";
import { encode } from "../../src/lib/codec.ts";
import { validateBowl } from "../../src/lib/rules.ts";
import { gsap } from "../../src/motion/gsap.ts";
import { crossHighlight } from "../../src/pages/build/useCrossHighlight.ts";
import { commandFor, isTyping } from "../../src/pages/build/useShortcuts.ts";
import { getPlatform } from "../../src/platform/index.ts";
import { saveBowl } from "../../src/state/myBowls.ts";
import { initialState } from "../../src/state/reducer.ts";
import type { BowlState } from "../../src/state/types.ts";
import { useOverlay } from "../../src/state/ui.ts";
import { BUILD_PAGE_LOAD_MS, loadBuildPage } from "./support/buildPage.ts";

const BOWL: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "regular" }],
  veg: [{ id: "broccoli", portion: "regular" }],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};
const READY: BowlState = { ...initialState, step: "sauce", bowl: BOWL };
const REVEALED: BowlState = { ...READY, revealed: true };

let closeOverlay: () => void = () => undefined;
function OverlayReset() {
  const [, set] = useOverlay();
  useEffect(() => {
    closeOverlay = () => {
      set(null);
    };
  }, [set]);
  return null;
}

beforeAll(loadBuildPage, BUILD_PAGE_LOAD_MS);

beforeEach(() => {
  // jsdom 31.3 ships matchMedia; these tests cover the narrow layout, which the page picks when
  // matchMedia is missing. Tests that need a media query stub their own.
  vi.stubGlobal("matchMedia", undefined);
  sessionStorage.clear();
  localStorage.clear();
  vi.spyOn(getPlatform().history, "push").mockImplementation(() => undefined);
  vi.spyOn(getPlatform().history, "pop").mockImplementation(() => undefined);
});

afterEach(() => {
  act(() => {
    closeOverlay();
    clearToast();
  });
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

async function mount(state?: BowlState) {
  render(
    <>
      <OverlayReset />
      <App initialPath="/build" {...(state ? { initialState: state } : {})} />
    </>,
  );
  return screen.findByTestId("page-build");
}

const key = (k: string, target: Element = document.body) => {
  fireEvent.keyDown(target, { key: k });
};
const selectedTab = () => document.querySelector('[role="tab"][aria-selected="true"]')?.id ?? "";

describe("shortcut keys", () => {
  it("maps 1 to 4, N, R, M and ? and nothing else", () => {
    expect(commandFor("1")).toEqual({ type: "step", index: 0 });
    expect(commandFor("4")).toEqual({ type: "step", index: 3 });
    expect(commandFor("N")).toEqual({ type: "next" });
    expect(commandFor("r")).toEqual({ type: "reveal" });
    expect(commandFor("m")).toEqual({ type: "sound" });
    expect(commandFor("?")).toEqual({ type: "list" });
    expect(commandFor("5")).toBeNull();
    expect(commandFor("x")).toBeNull();
    expect(commandFor("Enter")).toBeNull();
  });

  it("treats text fields as typing and buttons as not", () => {
    const text = document.createElement("input");
    const box = document.createElement("input");
    box.type = "checkbox";
    expect(isTyping(text)).toBe(true);
    expect(isTyping(document.createElement("textarea"))).toBe(true);
    expect(isTyping(box)).toBe(false);
    expect(isTyping(document.createElement("button"))).toBe(false);
  });
});

describe("Build page shortcuts", () => {
  it("jumps to a step with 1 to 4", async () => {
    await mount();
    key("3");
    expect(selectedTab()).toContain("veg");
    key("1");
    expect(selectedTab()).toContain("base");
  });

  it("moves on with N only once the step minimum is met", async () => {
    await mount();
    key("n");
    expect(selectedTab()).toContain("base");
    fireEvent.click(screen.getByTestId("card-rice-jasmine-body"));
    key("n");
    expect(selectedTab()).toContain("protein");
  });

  it("does not reveal with R before the bowl is ready", async () => {
    await mount({ ...READY, bowl: { ...BOWL, sauces: [] } });
    key("r");
    expect(screen.queryByTestId("reveal")).toBeNull();
  });

  it("reveals with R once the bowl is ready", async () => {
    await mount(READY);
    key("r");
    expect(await screen.findByTestId("reveal")).toBeTruthy();
  });

  it("toggles sound with M through the header toggle", async () => {
    await mount();
    const sound = screen.getByTestId("header-sound");
    const before = sound.getAttribute("aria-pressed");
    key("m");
    expect(sound.getAttribute("aria-pressed")).not.toBe(before);
  });

  it("ignores single keys while typing in a field", async () => {
    await mount();
    const field = document.createElement("input");
    document.body.append(field);
    key("3", field);
    expect(selectedTab()).toContain("base");
    field.remove();
  });

  it("shows the Shortcuts button only after the first key press", async () => {
    await mount();
    expect(screen.queryByTestId("shortcut-list-open")).toBeNull();
    key("Tab");
    expect(screen.getByTestId("shortcut-list-open")).toBeTruthy();
  });

  it("opens the list with ? and turns single keys off from it, remembered", async () => {
    await mount();
    key("?");
    const toggle = await screen.findByTestId<HTMLInputElement>("shortcut-list-toggle");
    expect(screen.getByTestId("shortcut-list").textContent).toContain("Jump to a step");
    expect(toggle.checked).toBe(true);
    fireEvent.click(toggle);
    expect(localStorage.getItem("sbc:v1:shortcuts")).toBe("false");
    fireEvent.click(screen.getByTestId("shortcut-list-close"));
    key("3");
    expect(selectedTab()).toContain("base");
  });

  it("leaves keys to an open sheet", async () => {
    await mount();
    act(() => {
      fireEvent.click(screen.getByTestId("filterbar-open"));
    });
    key("3");
    expect(selectedTab()).toContain("base");
  });
});

describe("first visit", () => {
  it("shows the prompt on an empty step 1 and fades it after the first pick", async () => {
    await mount();
    const prompt = screen.getByTestId("first-visit-prompt");
    expect(prompt.textContent).toBe("Pick a base. Watch it drop.");
    expect(prompt.getAttribute("data-visible")).toBe("true");
    fireEvent.click(screen.getByTestId("card-rice-jasmine-body"));
    expect(prompt.getAttribute("data-visible")).toBe("false");
    fireEvent.click(screen.getByTestId("card-rice-jasmine-body"));
    expect(prompt.getAttribute("data-visible")).toBe("false");
  });

  it("does not show the prompt once the bowl has picks", async () => {
    await mount({ ...initialState, bowl: { ...initialState.bowl, base: BOWL.base } });
    expect(screen.getByTestId("first-visit-prompt").getAttribute("data-visible")).toBe("false");
  });

  it("skips the prompt for a returning visitor with saved bowls", async () => {
    saveBowl(encode(BOWL), "Old faithful");
    await mount();
    expect(screen.getByTestId("first-visit-prompt").getAttribute("data-visible")).toBe("false");
  });

  it("wiggles the first card once after 4 s without input", () => {
    vi.useFakeTimers();
    render(<App initialPath="/build" />);
    const card = document.querySelector<HTMLElement>(
      '[data-testid="grid"] > [data-testid^="card-"]',
    );
    expect(card).toBeTruthy();
    act(() => {
      vi.advanceTimersByTime(3900);
    });
    expect(gsap.getTweensOf(card)).toHaveLength(0);
    act(() => {
      vi.advanceTimersByTime(200);
    });
    expect(gsap.getTweensOf(card).length).toBeGreaterThan(0);
  });

  it("does not wiggle under reduced motion", () => {
    vi.useFakeTimers();
    vi.stubGlobal("matchMedia", (q: string) => ({
      matches: q === "(prefers-reduced-motion: reduce)",
      addEventListener: () => undefined,
      removeEventListener: () => undefined,
    }));
    render(<App initialPath="/build" />);
    const card = document.querySelector<HTMLElement>(
      '[data-testid="grid"] > [data-testid^="card-"]',
    );
    act(() => {
      vi.advanceTimersByTime(5000);
    });
    expect(gsap.getTweensOf(card)).toHaveLength(0);
  });
});

describe("hover cross-highlight", () => {
  it("maps a selected card to its wedge and a wedge to its card on the same step", () => {
    const card = { from: "card", step: "base", id: "rice-jasmine" } as const;
    expect(crossHighlight(card, BOWL, "base")).toEqual({ wedge: "base:rice-jasmine", card: null });
    const unpicked = { from: "card", step: "base", id: "quinoa" } as const;
    expect(crossHighlight(unpicked, BOWL, "base").wedge).toBeNull();
    const wedge = { from: "wedge", key: "protein:chicken-thigh" } as const;
    expect(crossHighlight(wedge, BOWL, "protein")).toEqual({ wedge: null, card: "chicken-thigh" });
    expect(crossHighlight(wedge, BOWL, "base").card).toBeNull();
    expect(crossHighlight({ from: "wedge", key: "sauce:0" }, BOWL, "sauce").card).toBeNull();
  });

  it("highlights the wedge of a hovered selected card and the card of a hovered wedge", async () => {
    await mount({ ...initialState, bowl: BOWL });
    fireEvent.mouseEnter(screen.getByTestId("card-rice-jasmine"));
    const wedge = screen.getByTestId("bowl").querySelector('[data-key="base:rice-jasmine"]');
    expect(wedge?.getAttribute("data-highlight")).toBe("true");
    fireEvent.mouseLeave(screen.getByTestId("card-rice-jasmine"));
    expect(wedge?.getAttribute("data-highlight")).toBe("false");

    fireEvent.pointerEnter(wedge as Element);
    expect(screen.getByTestId("card-rice-jasmine").getAttribute("data-highlight")).toBe("true");
    fireEvent.pointerLeave(wedge as Element);
    expect(screen.getByTestId("card-rice-jasmine").getAttribute("data-highlight")).toBe("false");
  });
});

describe("hover after a shortcut", () => {
  it("drops a card's wedge highlight when a key changes the step under a still pointer", async () => {
    await mount({ ...initialState, bowl: BOWL });
    fireEvent.mouseEnter(screen.getByTestId("card-rice-jasmine"));
    key("2");
    const wedge = screen.getByTestId("bowl").querySelector('[data-key="base:rice-jasmine"]');
    expect(wedge?.getAttribute("data-highlight")).toBe("false");
  });
});

describe("hover handoff", () => {
  it("keeps the card highlight when the pointer moves from a card straight onto a wedge", async () => {
    await mount({ ...initialState, bowl: BOWL });
    const card = screen.getByTestId("card-rice-jasmine");
    const wedge = screen.getByTestId("bowl").querySelector('[data-key="base:rice-jasmine"]');
    fireEvent.mouseEnter(card);
    // Browsers fire pointer events on the new target before mouse events on the old one.
    fireEvent.pointerEnter(wedge as Element);
    fireEvent.mouseLeave(card);
    expect(card.getAttribute("data-highlight")).toBe("true");
  });
});

describe("Surprise me", () => {
  it("loads a valid surprise bowl on the Reveal and Undo brings the earlier one back", async () => {
    await mount(REVEALED);
    const before = screen.getByTestId("reveal-name").textContent;
    fireEvent.click(screen.getByTestId("reveal-surprise"));
    expect(screen.getByTestId("reveal")).toBeTruthy();
    const draft = JSON.parse(sessionStorage.getItem("sbc:v1:draft") ?? "null") as Bowl;
    expect(validateBowl(draft)).toEqual([]);
    fireEvent.click(screen.getByRole("button", { name: "Undo" }));
    expect(screen.getByTestId("reveal-name").textContent).toBe(before);
    expect(JSON.parse(sessionStorage.getItem("sbc:v1:draft") ?? "null")).toEqual(BOWL);
  });
});
