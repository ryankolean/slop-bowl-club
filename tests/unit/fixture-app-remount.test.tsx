import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { FixtureRoute } from "../../src/dev/FixtureRoute";

// T11c (SUMMIT-536): switching a mounted fixture route to another id, without a reload, must mount
// a fresh app with the new fixture's state, not keep the first fixture's store.
let root: Root | null = null;

function wrapper(host: HTMLElement): Element | null {
  return host.querySelector('[data-testid="fixture-root"]');
}

async function untilReady(host: HTMLElement, id: string): Promise<void> {
  // act() flushes React's work when each scope ends, so step it until the flag flips.
  const ready = () =>
    wrapper(host)?.getAttribute("data-fixture") === id &&
    wrapper(host)?.getAttribute("data-fixture-ready") === "true";
  for (let i = 0; i < 200 && !ready(); i++) {
    await act(() => new Promise((r) => setTimeout(r, 10)));
  }
  expect(ready()).toBe(true);
}

const attr = (host: HTMLElement, id: string, name: string) =>
  host.querySelector(`[data-testid="${id}"]`)?.getAttribute(name);

describe("fixture app on an id change", () => {
  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    document.body.innerHTML = "";
    delete document.documentElement.dataset["reducedMotion"];
  });

  it("mounts the new fixture's state when the id changes without a reload", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => {
      root?.render(<FixtureRoute id="w02" />);
    });
    await untilReady(host, "w02");
    expect(attr(host, "tab-base", "aria-selected")).toBe("true");

    act(() => {
      root?.render(<FixtureRoute id="w03" />);
    });
    await untilReady(host, "w03");
    expect(attr(host, "tab-protein", "aria-selected")).toBe("true");
    expect(attr(host, "card-chicken-thigh-body", "aria-pressed")).toBe("true");
  });
});
