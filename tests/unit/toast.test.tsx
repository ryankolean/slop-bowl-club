import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { ToastHost, clearToast, toast } from "../../src/components/Toast";

let root: Root | null = null;
let host: HTMLElement;

function mount(): void {
  host = document.createElement("div");
  document.body.append(host);
  root = createRoot(host);
  act(() => {
    root?.render(<ToastHost />);
  });
}

function show(o: Parameters<typeof toast>[0]): void {
  act(() => {
    toast(o);
  });
}

function advance(ms: number): void {
  act(() => {
    vi.advanceTimersByTime(ms);
  });
}

const toasts = () => host.querySelectorAll('[data-testid="toast"]');
const region = () => host.querySelector('[data-testid="toast-region"]');
const undoButton = () => host.querySelector<HTMLButtonElement>('[data-testid="toast-undo"]');

function setReducedMotion(on: boolean): void {
  vi.stubGlobal("matchMedia", (query: string) => ({
    matches: on && query.includes("prefers-reduced-motion"),
    media: query,
    addEventListener: () => undefined,
    removeEventListener: () => undefined,
  }));
}

describe("toasts", () => {
  beforeEach(() => {
    vi.useFakeTimers();
    setReducedMotion(false);
    mount();
  });

  afterEach(() => {
    act(() => {
      clearToast();
      root?.unmount();
    });
    root = null;
    document.body.innerHTML = "";
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it("keeps a polite live region mounted before any toast shows", () => {
    expect(region()?.getAttribute("role")).toBe("status");
    expect(region()?.getAttribute("aria-live")).toBe("polite");
    expect(toasts()).toHaveLength(0);
  });

  it("announces the toast inside the live region", () => {
    show({ text: "Link copied" });
    expect(region()?.textContent).toContain("Link copied");
  });

  it("shows one toast at a time, newest replacing oldest", () => {
    show({ text: "Link copied" });
    show({ text: "Saved to My bowls" });
    expect(toasts()).toHaveLength(1);
    expect(toasts()[0]?.textContent).toContain("Saved to My bowls");
    expect(host.textContent).not.toContain("Link copied");
  });

  it("holds a plain toast for 2 s, then leaves", () => {
    show({ text: "Link copied" });
    advance(1999);
    expect(toasts()).toHaveLength(1);
    advance(1 + 200);
    expect(toasts()).toHaveLength(0);
  });

  it("keeps an Undo toast for 5 s", () => {
    show({ text: "Removed broccoli.", undo: () => undefined });
    advance(4999);
    expect(toasts()).toHaveLength(1);
    advance(1 + 200);
    expect(toasts()).toHaveLength(0);
  });

  it("lets an explicit hold override the default", () => {
    show({ text: "Couldn't copy. Press and hold the link instead.", hold: "long" });
    advance(4999);
    expect(toasts()).toHaveLength(1);
  });

  it("pauses the timer while hovered and resumes with the time left", () => {
    show({ text: "Removed broccoli.", undo: () => undefined });
    advance(3000);
    const el = toasts()[0] as HTMLElement;
    act(() => {
      el.dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    });
    advance(20_000);
    expect(toasts()).toHaveLength(1);
    act(() => {
      el.dispatchEvent(new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }));
    });
    advance(1999);
    expect(toasts()).toHaveLength(1);
    advance(1 + 200);
    expect(toasts()).toHaveLength(0);
  });

  it("pauses the timer while focus is inside and resumes when it leaves", () => {
    show({ text: "Removed broccoli.", undo: () => undefined });
    advance(1000);
    act(() => {
      undoButton()?.focus();
    });
    advance(20_000);
    expect(toasts()).toHaveLength(1);
    act(() => {
      undoButton()?.blur();
    });
    advance(3999);
    expect(toasts()).toHaveLength(1);
    advance(1 + 200);
    expect(toasts()).toHaveLength(0);
  });

  it("offers Undo as a keyboard-reachable button that runs the callback and dismisses", () => {
    const undo = vi.fn();
    show({ text: "Removed broccoli.", undo });
    const button = undoButton();
    expect(button?.tagName).toBe("BUTTON");
    expect(button?.getAttribute("type")).toBe("button");
    expect(button?.tabIndex).toBe(0);
    expect(button?.textContent).toBe("Undo");
    act(() => {
      button?.focus();
    });
    expect(document.activeElement).toBe(button);
    act(() => {
      button?.click();
    });
    expect(undo).toHaveBeenCalledOnce();
    expect(toasts()).toHaveLength(0);
  });

  it("never moves focus when a toast appears", () => {
    const outside = document.createElement("button");
    document.body.append(outside);
    outside.focus();
    show({ text: "Removed broccoli.", undo: () => undefined });
    expect(document.activeElement).toBe(outside);
  });

  it("has no Undo button without an undo callback", () => {
    show({ text: "Link copied" });
    expect(undoButton()).toBeNull();
  });

  it("slides in with a transform when motion is allowed", () => {
    show({ text: "Link copied" });
    const el = toasts()[0] as HTMLElement;
    expect(el.style.transform).not.toBe("");
  });

  it("only fades under prefers-reduced-motion", () => {
    setReducedMotion(true);
    show({ text: "Link copied" });
    const el = toasts()[0] as HTMLElement;
    expect(el.style.transform).toBe("");
    expect(el.style.opacity).not.toBe("");
    advance(2000);
    expect(toasts()).toHaveLength(1);
    advance(150);
    expect(toasts()).toHaveLength(0);
  });

  it("treats the fixture's forced reduced motion like the OS setting", () => {
    document.documentElement.dataset["reducedMotion"] = "true";
    try {
      show({ text: "Link copied" });
      expect((toasts()[0] as HTMLElement).style.transform).toBe("");
    } finally {
      delete document.documentElement.dataset["reducedMotion"];
    }
  });
});
