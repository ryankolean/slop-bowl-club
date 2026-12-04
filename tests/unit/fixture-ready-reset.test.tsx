import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, describe, expect, it } from "vitest";
import { FixtureRoute } from "../../src/dev/FixtureRoute";

// T11b (SUMMIT-534): switching a mounted fixture route to another id, without a reload, must drop
// `data-fixture-ready` until the new fixture settles, or a spec reads the old fixture's flag.
let root: Root | null = null;

function wrapper(host: HTMLElement): Element | null {
  return host.querySelector('[data-testid="fixture-root"]');
}

async function untilReady(host: HTMLElement): Promise<void> {
  // act() flushes React's work when each scope ends, so step it until the flag flips.
  for (let i = 0; i < 200 && wrapper(host)?.getAttribute("data-fixture-ready") !== "true"; i++) {
    await act(() => new Promise((r) => setTimeout(r, 10)));
  }
}

describe("fixture ready flag on an id change", () => {
  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    document.body.innerHTML = "";
    delete document.documentElement.dataset["reducedMotion"];
  });

  it("reads false right after the id changes, then true once the new fixture settles", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => {
      root?.render(<FixtureRoute id="w11" />);
    });
    await untilReady(host);
    expect(wrapper(host)?.getAttribute("data-fixture-ready")).toBe("true");

    act(() => {
      root?.render(<FixtureRoute id="primitives" />);
    });
    expect(wrapper(host)?.getAttribute("data-fixture")).toBe("primitives");
    expect(wrapper(host)?.getAttribute("data-fixture-ready")).toBe("false");

    await untilReady(host);
    expect(wrapper(host)?.getAttribute("data-fixture-ready")).toBe("true");
  });

  it("does not carry an earlier settle over when it switches back before the other id settles", async () => {
    const host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    act(() => {
      root?.render(<FixtureRoute id="w11" />);
    });
    await untilReady(host);

    act(() => {
      root?.render(<FixtureRoute id="primitives" />);
    });
    act(() => {
      root?.render(<FixtureRoute id="w11" />);
    });
    expect(wrapper(host)?.getAttribute("data-fixture")).toBe("w11");
    expect(wrapper(host)?.getAttribute("data-fixture-ready")).toBe("false");

    await untilReady(host);
    expect(wrapper(host)?.getAttribute("data-fixture-ready")).toBe("true");
  });
});
