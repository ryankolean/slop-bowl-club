// The Build page's polite live region (spec, Screen readers): debounced 400 ms, rapid taps collapse
// into one summary of everything that changed since the last announcement.
import { act, cleanup, render, screen } from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { LIVE_DEBOUNCE_MS, LiveRegion } from "../../src/pages/build/LiveRegion.tsx";
import { initialState, reducer } from "../../src/state/reducer.ts";
import type { BowlAction, BowlState } from "../../src/state/types.ts";

function text(): string {
  return screen.getByTestId("build-live").textContent;
}

let state: BowlState = initialState;
let rerender: (ui: React.ReactElement) => void = () => undefined;

function go(a: BowlAction) {
  state = reducer(state, a);
  act(() => {
    rerender(<LiveRegion state={state} />);
  });
}

function wait(ms: number) {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

beforeEach(() => {
  vi.useFakeTimers();
  state = initialState;
  ({ rerender } = render(<LiveRegion state={state} />));
});

afterEach(() => {
  cleanup();
  vi.useRealTimers();
});

describe("Build live region", () => {
  it("is a polite status region that starts empty", () => {
    const region = screen.getByTestId("build-live");
    expect(region.getAttribute("role")).toBe("status");
    expect(region.getAttribute("aria-live")).toBe("polite");
    expect(text()).toBe("");
  });

  it("announces a pick only after the 400 ms debounce", () => {
    go({ type: "toggle", step: "base", id: "rice-jasmine" });
    wait(LIVE_DEBOUNCE_MS - 1);
    expect(text()).toBe("");
    wait(1);
    expect(text()).toMatch(/^Jasmine rice added, \d+ g$/);
  });

  it("collapses rapid taps into one summary", () => {
    go({ type: "toggle", step: "veg", id: "broccoli" });
    wait(200);
    go({ type: "toggle", step: "veg", id: "corn" });
    wait(200);
    go({ type: "toggle", step: "veg", id: "carrot" });
    wait(LIVE_DEBOUNCE_MS);
    expect(text()).toBe("Bowl updated");
  });

  it("says nothing when the taps cancel out", () => {
    go({ type: "toggle", step: "base", id: "quinoa" });
    go({ type: "toggle", step: "base", id: "quinoa" });
    wait(LIVE_DEBOUNCE_MS);
    expect(text()).toBe("");
  });

  it("announces a rejected pick", () => {
    for (const id of ["rice-jasmine", "quinoa", "couscous"]) {
      go({ type: "toggle", step: "base", id });
      wait(LIVE_DEBOUNCE_MS);
    }
    expect(text()).toBe("Bases are full");
  });

  it("announces the same words again in a fresh node", () => {
    for (const id of ["rice-jasmine", "quinoa", "couscous"]) {
      go({ type: "toggle", step: "base", id });
      wait(LIVE_DEBOUNCE_MS);
    }
    const first = screen.getByTestId("build-live").firstElementChild;
    go({ type: "toggle", step: "base", id: "couscous" });
    wait(LIVE_DEBOUNCE_MS);
    expect(text()).toBe("Bases are full");
    expect(screen.getByTestId("build-live").firstElementChild).not.toBe(first);
  });
});
