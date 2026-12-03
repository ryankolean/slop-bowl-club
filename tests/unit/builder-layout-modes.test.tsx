// BuilderLayout's Reveal mode and desktop side pane (T30a edit scope).
import { cleanup, render, screen } from "@testing-library/react";
import { afterEach, describe, expect, it } from "vitest";
import { BuilderLayout } from "../../src/components/Shell/index.ts";
import { BowlProvider } from "../../src/state/store.tsx";

type Extra = { reveal?: boolean; pane?: React.ReactNode };

function mount(extra: Extra = {}) {
  return render(
    <BowlProvider>
      <BuilderLayout
        bowl={<div data-testid="bowl-art" />}
        meter={<p>meter</p>}
        stepTools={<button type="button">Filters</button>}
        actionBar={<p>actions</p>}
        {...extra}
      >
        <p data-testid="content">content</p>
      </BuilderLayout>
    </BowlProvider>,
  );
}

afterEach(() => {
  cleanup();
  sessionStorage.clear();
});

describe("BuilderLayout Reveal mode", () => {
  it("shows only the content, outside the card grid and the tabpanel role", () => {
    mount({ reveal: true });
    expect(screen.getByTestId("content")).toBeTruthy();
    for (const zone of ["bowl", "meter", "steprow", "grid", "actionbar"]) {
      expect(screen.queryByTestId(zone)).toBeNull();
    }
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.queryByRole("tabpanel")).toBeNull();
    expect(screen.getByTestId("builder").getAttribute("data-mode")).toBe("reveal");
  });

  it("keeps every zone in build mode", () => {
    mount();
    for (const zone of ["bowl", "meter", "steprow", "grid", "actionbar"]) {
      expect(screen.getByTestId(zone)).toBeTruthy();
    }
    expect(screen.getByRole("tabpanel")).toBeTruthy();
    expect(screen.getByTestId("builder").getAttribute("data-mode")).toBe("build");
  });
});

describe("BuilderLayout side pane", () => {
  it("replaces the tabs, step row, grid and action bar while the bowl and meter stay", () => {
    mount({ pane: <div data-testid="station-pane">station</div> });
    expect(screen.getByTestId("builder-pane").textContent).toBe("station");
    for (const zone of ["steprow", "grid", "actionbar"]) {
      expect(screen.queryByTestId(zone)).toBeNull();
    }
    expect(screen.queryByRole("tablist")).toBeNull();
    expect(screen.getByTestId("bowl")).toBeTruthy();
    expect(screen.getByTestId("meter")).toBeTruthy();
  });
});
