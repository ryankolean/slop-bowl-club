import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { GroceryList } from "../../src/components/GroceryList";
import { clearToast } from "../../src/components/Toast";
import { currentToast } from "../../src/components/Toast/store";
import type { Bowl } from "../../src/contracts/domain";
import { ARCHETYPES } from "../../src/data";
import { deriveBowl } from "../../src/lib/derive";
import { groceryList } from "../../src/lib/grocery";

let root: Root | null = null;
let host: HTMLElement;

const archetype = ARCHETYPES.find((a) => a.slug === "gochujang-beef");
if (!archetype) throw new Error("missing archetype");
const bowl: Bowl = archetype.bowl;
const derived = deriveBowl(bowl);

function render(servings: number): void {
  act(() => {
    root?.render(<GroceryList bowl={bowl} derived={derived} servings={servings} />);
  });
}

function q(testId: string): HTMLElement {
  const el = host.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  if (!el) throw new Error(`missing ${testId}`);
  return el;
}

function stubClipboard(writeText: (t: string) => Promise<void>): void {
  Object.defineProperty(navigator, "clipboard", { value: { writeText }, configurable: true });
}

describe("grocery list", () => {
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
    clearToast();
    vi.restoreAllMocks();
  });

  it("titles the list with the servings", () => {
    render(1);
    expect(q("grocery-title").textContent).toBe("Grocery list · 1 serving");
    render(3);
    expect(q("grocery-title").textContent).toBe("Grocery list · 3 servings");
  });

  it("groups lines Produce, Protein, Pantry for the chosen servings", () => {
    render(2);
    const headings = [...host.querySelectorAll('[data-testid^="grocery-section-"]')].map(
      (el) => el.querySelector("h3")?.textContent,
    );
    expect(headings).toEqual(["Produce", "Protein", "Pantry"]);
    for (const line of groceryList(bowl, 2)) {
      const row = q(`grocery-line-${line.id}`);
      expect(row.textContent).toContain(line.name);
      expect(row.textContent).toContain(line.qty);
      expect(row.closest(`[data-testid="grocery-section-${line.section}"]`)).not.toBeNull();
    }
  });

  it("copies the list as plain text and confirms with a toast", async () => {
    const writeText = vi.fn<(text: string) => Promise<void>>(() => Promise.resolve());
    stubClipboard(writeText);
    render(2);
    await act(async () => {
      q("grocery-copy").click();
      await Promise.resolve();
    });
    const text = writeText.mock.calls[0]?.[0] ?? "";
    expect(text).toContain(`${derived.name}: grocery list, 2 servings`);
    expect(text).toContain("Produce");
    expect(text).toContain("- Shredded carrot: 80 g");
    expect(currentToast()?.text).toBe("Grocery list copied");
  });

  it("says so in a toast when the clipboard is denied", async () => {
    stubClipboard(() => Promise.reject(new Error("denied")));
    render(1);
    await act(async () => {
      q("grocery-copy").click();
      await Promise.resolve();
      await Promise.resolve();
    });
    expect(currentToast()?.text).toBe("Couldn't copy the list. Try again?");
  });

  it("styles with tokens only: no raw hex or px values", () => {
    const css = readFileSync("src/components/GroceryList/GroceryList.module.css", "utf8");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\d+(\.\d+)?px/);
  });
});
