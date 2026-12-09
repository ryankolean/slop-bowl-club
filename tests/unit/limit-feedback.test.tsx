import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastHost, clearToast, rejectionText, useLimitToast } from "../../src/components/Toast";
import type { Rejection } from "../../src/state/types";

let root: Root | null = null;
let host: HTMLElement;

function Probe({ rejection }: { rejection: Rejection | null }) {
  useLimitToast(rejection);
  return <ToastHost />;
}

function render(rejection: Rejection | null): void {
  act(() => {
    root?.render(<Probe rejection={rejection} />);
  });
}

const full = (at: number): Rejection => ({
  target: { kind: "step", step: "veg" },
  reason: "full",
  at,
});

describe("limit feedback", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      clearToast();
      root?.unmount();
    });
    root = null;
    document.body.innerHTML = "";
    vi.useRealTimers();
  });

  it("says the bowl is full in plain words", () => {
    expect(rejectionText(full(1))).toBe("Bowl's full, chef.");
  });

  it("explains a filtered pick without blame", () => {
    expect(rejectionText({ ...full(1), reason: "filtered" })).toBe(
      "That one's filtered out. Change filters to add it.",
    );
  });

  it("shows a short toast when a step is full", () => {
    render(null);
    expect(host.querySelector('[data-testid="toast"]')).toBeNull();
    render(full(1));
    expect(host.querySelector('[data-testid="toast"]')?.textContent).toContain("Bowl's full, chef.");
    act(() => {
      vi.advanceTimersByTime(2200);
    });
    expect(host.querySelector('[data-testid="toast"]')).toBeNull();
  });

  it("toasts again for a new rejection but not for a re-render of the same one", () => {
    render(full(1));
    act(() => {
      vi.advanceTimersByTime(2200);
    });
    render(full(1));
    expect(host.querySelector('[data-testid="toast"]')).toBeNull();
    render(full(2));
    expect(host.querySelector('[data-testid="toast"]')).not.toBeNull();
  });
});
