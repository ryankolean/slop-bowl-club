// T51: the spoons control (spec, Community (M2) Rate; Screen readers; Reduced motion; W16 item 2).
import { act, cleanup, fireEvent, render, screen, within } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import { SPOONS_COPY, Spoons } from "../../src/components/Spoons/index.ts";
import { finishAll } from "../../src/motion/registry.ts";

afterEach(() => {
  act(() => {
    finishAll();
  });
  cleanup();
});

function pressed(): number[] {
  return [1, 2, 3, 4, 5].filter(
    (n) => screen.getByTestId(`spoons-${String(n)}`).getAttribute("aria-pressed") === "true",
  );
}

function filled(): string[] {
  return Array.from(
    document.querySelectorAll("[data-spoon-fill]"),
    (el) => el.getAttribute("data-filled") ?? "",
  );
}

describe("Spoons", () => {
  it("is a named group of five labelled buttons with a polite status", () => {
    render(<Spoons mine={null} onRate={() => Promise.resolve(true)} />);
    const group = screen.getByRole("group", { name: SPOONS_COPY.title });
    const buttons = within(group).getAllByRole("button");
    expect(buttons.map((b) => b.getAttribute("aria-label"))).toEqual([
      "1 spoon",
      "2 spoons",
      "3 spoons",
      "4 spoons",
      "5 spoons",
    ]);
    expect(screen.getByRole("status").textContent).toBe(SPOONS_COPY.empty);
    expect(pressed()).toEqual([]);
  });

  it("shows this browser's vote as filled spoons and one pressed button", () => {
    render(<Spoons mine={4} onRate={() => Promise.resolve(true)} />);
    expect(pressed()).toEqual([4]);
    expect(filled()).toEqual(["true", "true", "true", "true", "false"]);
    expect(screen.getByRole("status").textContent).toBe("You gave it 4. Tap to change.");
  });

  it("rates on a tap, shows the vote at once and ignores taps while it is saving", async () => {
    let finish: (ok: boolean) => void = () => undefined;
    const onRate = vi.fn(
      () =>
        new Promise<boolean>((resolve) => {
          finish = resolve;
        }),
    );
    const { rerender } = render(<Spoons mine={null} onRate={onRate} />);
    fireEvent.click(screen.getByTestId("spoons-3"));
    expect(onRate).toHaveBeenCalledWith(3);
    expect(pressed()).toEqual([3]);
    expect(filled().filter((f) => f === "true")).toHaveLength(3);
    expect(screen.getByRole("status").textContent).toBe(SPOONS_COPY.pending);
    fireEvent.click(screen.getByTestId("spoons-5"));
    expect(onRate).toHaveBeenCalledTimes(1);
    await act(async () => {
      finish(true);
      await Promise.resolve();
    });
    rerender(<Spoons mine={3} onRate={onRate} />);
    expect(screen.getByRole("status").textContent).toBe("You gave it 3. Tap to change.");
  });

  it("puts the earlier vote back and says so when the vote fails", async () => {
    render(<Spoons mine={2} onRate={() => Promise.resolve(false)} />);
    await act(async () => {
      fireEvent.click(screen.getByTestId("spoons-5"));
      await Promise.resolve();
    });
    expect(pressed()).toEqual([2]);
    expect(filled().filter((f) => f === "true")).toHaveLength(2);
    expect(screen.getByRole("status").textContent).toBe(SPOONS_COPY.failed);
  });

  it("works from the keyboard: every spoon is a native button", () => {
    const onRate = vi.fn(() => Promise.resolve(true));
    render(<Spoons mine={null} onRate={onRate} />);
    const spoon = screen.getByTestId("spoons-2");
    expect(spoon.tagName).toBe("BUTTON");
    expect(spoon.getAttribute("type")).toBe("button");
    spoon.focus();
    expect(document.activeElement).toBe(spoon);
    // A native button turns Enter and Space into a click; jsdom does not, so the click stands in.
    fireEvent.click(spoon);
    expect(onRate).toHaveBeenCalledWith(2);
  });

  it("under reduced motion fades the new spoons in instead of pouring", () => {
    document.documentElement.dataset["reducedMotion"] = "true";
    try {
      render(<Spoons mine={null} onRate={() => new Promise(() => undefined)} />);
      fireEvent.click(screen.getByTestId("spoons-2"));
      const fills = Array.from(document.querySelectorAll<SVGElement>("[data-spoon-fill]"));
      expect(fills[0]?.style.transform ?? "").not.toContain("scale");
      expect(fills[0]?.style.opacity).not.toBe("");
    } finally {
      delete document.documentElement.dataset["reducedMotion"];
    }
  });
});
