// The T21 fixtures (F01 to F03, T01) render the builder zones through /dev/fixture/:id.
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { FixtureRoute } from "../../src/dev/FixtureRoute.tsx";

afterEach(() => {
  cleanup();
  sessionStorage.clear();
  delete document.documentElement.dataset["reducedMotion"];
});

describe("shell fixtures", () => {
  it.each([
    ["f01", "protein"],
    ["f02", "veg"],
    ["f03", "protein"],
    ["t01", "protein"],
  ])("%s renders the builder zones on the %s step", async (id, step) => {
    render(<FixtureRoute id={id} />);
    expect(screen.getByTestId("fixture-root").getAttribute("data-fixture")).toBe(id);
    expect(await screen.findByTestId("builder")).toBeTruthy();
    for (const zone of ["header", "bowl", "meter", "tabs", "steprow", "grid", "actionbar"]) {
      expect(screen.getByTestId(zone)).toBeTruthy();
    }
    expect(screen.getByTestId("bowl").getAttribute("data-zone")).toBe("picked");
    expect(screen.getByTestId(`tab-${step}`).getAttribute("aria-selected")).toBe("true");
  });
});
