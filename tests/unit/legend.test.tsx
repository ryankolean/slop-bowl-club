import { act, createRef } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { Legend, LegendButton, legendLayout } from "../../src/components/Legend";
import { ALLERGENS } from "../../src/contracts/constants";
import type { LegendProps } from "../../src/contracts/ui";

let root: Root | null = null;
let host: HTMLElement;

function render(p: Partial<LegendProps> = {}): LegendProps {
  const props: LegendProps = { open: true, layout: "sheet", onClose: vi.fn(), ...p };
  act(() => {
    root?.render(<Legend {...props} />);
  });
  return props;
}

const byId = (id: string): HTMLElement | null =>
  document.querySelector<HTMLElement>(`[data-testid="${id}"]`);

describe("allergen legend", () => {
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

  it("lists all nine tags plus No major allergens, each with a description", () => {
    render();
    const rows = [...document.querySelectorAll<HTMLElement>("[data-legend-row]")];
    expect(rows.map((r) => r.dataset["legendRow"])).toEqual([...ALLERGENS, "none"]);
    for (const r of rows) {
      expect(r.querySelector("[data-allergen]")).not.toBeNull();
      expect(r.querySelector("[data-description]")?.textContent.length).toBeGreaterThan(0);
    }
    expect(document.body.textContent).toContain("Approximate. Always check labels.");
  });

  it("opens as a bottom sheet dialog on phones", () => {
    render({ layout: "sheet" });
    const dialog = byId("sheet-legend");
    expect(dialog?.getAttribute("role")).toBe("dialog");
    expect(dialog?.getAttribute("aria-label")).toBe("Allergen tags");
    expect(byId("popover-legend")).toBeNull();
  });

  it("opens as a popover by its anchor on desktop", () => {
    const anchor = createRef<HTMLButtonElement>();
    act(() => {
      root?.render(
        <>
          <LegendButton ref={anchor} onOpen={vi.fn()} />
          <Legend open layout="popover" anchor={anchor} onClose={vi.fn()} />
        </>,
      );
    });
    expect(byId("popover-legend")?.getAttribute("role")).toBe("dialog");
    expect(byId("sheet-legend")).toBeNull();
  });

  it("closes from the Close button and from Esc", () => {
    const props = render();
    act(() => {
      byId("legend-close")?.click();
    });
    expect(props.onClose).toHaveBeenCalledTimes(1);
    act(() => {
      (document.activeElement ?? document.body).dispatchEvent(
        new KeyboardEvent("keydown", { key: "Escape", bubbles: true }),
      );
    });
    expect(props.onClose).toHaveBeenCalledTimes(2);
  });

  it("marks the highlighted allergen's row", () => {
    render({ highlight: "sesame" });
    const row = document.querySelector<HTMLElement>('[data-legend-row="sesame"]');
    expect(row?.dataset["highlight"]).toBe("true");
    expect(row?.getAttribute("aria-current")).toBe("true");
    expect(document.querySelectorAll('[data-highlight="true"]')).toHaveLength(1);
  });

  it("renders nothing while closed", () => {
    render({ open: false });
    expect(byId("sheet-legend")).toBeNull();
  });

  it("has a 'What do these mean?' trigger that opens it", () => {
    const onOpen = vi.fn();
    act(() => {
      root?.render(<LegendButton onOpen={onOpen} />);
    });
    const button = byId("legend-open");
    expect(button?.getAttribute("aria-label")).toBe("What do these mean?");
    expect(button?.getAttribute("aria-haspopup")).toBe("dialog");
    act(() => {
      button?.click();
    });
    expect(onOpen).toHaveBeenCalledTimes(1);
  });

  it("picks the sheet below desktop width and the popover from it", () => {
    expect(legendLayout(375)).toBe("sheet");
    expect(legendLayout(768)).toBe("sheet");
    expect(legendLayout(1024)).toBe("popover");
    expect(legendLayout(1280)).toBe("popover");
  });
});
