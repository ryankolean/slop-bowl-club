import { expect, test, type Page } from "@playwright/test";
import type { Bowl } from "../../src/contracts/domain.ts";
import { ingredientById } from "../../src/data/index.ts";

// T63: the deep bowl as an editor in a real browser. Portions overlap here, so every tap lands on a
// point that nothing in front covers, found the way the browser finds it (elementFromPoint).
const PROTEIN = ["salmon", "chicken-thigh"];
const VEG = ["romaine", "tomato-cherry", "corn", "broccoli"];

function bowlOf(n: number): Bowl {
  const pick = (id: string) => ({ id, portion: "regular" as const });
  return {
    base: [pick("rice-jasmine")],
    protein: PROTEIN.slice(0, n).map(pick),
    veg: VEG.slice(0, Math.max(0, n - 2)).map(pick),
    sauces: [],
  };
}

function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.type() === "warning") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function open(page: Page, n: number, width = 375, height = 812): Promise<void> {
  await page.setViewportSize({ width, height });
  await page.addInitScript(
    (draft) => {
      sessionStorage.setItem("sbc:v1:draft", draft);
    },
    JSON.stringify(bowlOf(n)),
  );
  await page.goto("/build");
  await expect(page.locator('[data-layer^="wedge-"]')).toHaveCount(n);
}

type Free = { key: string; side: number; x: number; y: number; w: number; h: number };

// Per topping, back to front: its tap area's size, and the largest square of it that a tap reaches,
// measured on a 1 px grid, with that square's center.
const FREE = `[...document.querySelectorAll('[data-testid="bowl-svg"] [data-layer^="wedge-"]')].map((g) => {
  const b = g.querySelector('[data-part="tap"]').getBoundingClientRect();
  const cols = Math.floor(b.width);
  let above = new Array(cols + 1).fill(0);
  const best = { side: 0, x: 0, y: 0 };
  for (let j = 0; j < Math.floor(b.height); j++) {
    const row = new Array(cols + 1).fill(0);
    for (let i = 0; i < cols; i++) {
      const x = b.left + i + 0.5;
      const y = b.top + j + 0.5;
      if (!g.contains(document.elementFromPoint(x, y))) continue;
      const side = 1 + Math.min(row[i], above[i], above[i + 1]);
      row[i + 1] = side;
      if (side > best.side) Object.assign(best, { side, x: x - (side - 1) / 2, y: y - (side - 1) / 2 });
    }
    above = row;
  }
  return { key: g.getAttribute("data-key"), w: b.width, h: b.height, ...best };
})`;

const free = (page: Page) => page.evaluate<Free[]>(FREE);

const itemOf = (key: string) => key.slice(key.indexOf(":") + 1);

test("each keeps a square nothing covers at Regular on a phone", async ({ page }) => {
  const seen: string[] = [];
  for (const n of [1, 2, 3, 4, 5, 6]) {
    const tab = await page.context().newPage();
    await open(tab, n);
    const width = await tab.evaluate<number>(
      `document.querySelector('[data-testid="bowl-svg"]').getScreenCTM().a * 1000`,
    );
    const areas = await free(tab);
    // The limits are set on the smallest phone bowl, 176 px wide.
    const k = 176 / width;
    for (const a of areas) {
      expect(a.w * k, `${a.key} width`).toBeGreaterThanOrEqual(43.9);
      expect(a.h * k, `${a.key} height`).toBeGreaterThanOrEqual(43.9);
      expect((a.side + 1) * k, `${String(n)} toppings, ${a.key}`).toBeGreaterThanOrEqual(
        n <= 4 ? 24 : 18,
      );
    }
    const least = Math.min(...areas.map((a) => a.side));
    seen.push(`${String(n)}: ${String(least)} px of ${width.toFixed(0)}`);
    await tab.close();
  }
  console.info(`least uncovered square: ${seen.join("; ")}`);
});

for (const [width, height] of [
  [375, 812],
  [768, 1024],
  [1280, 800],
] as const) {
  test(`tapping each of six portions opens its own popover at ${String(width)} wide`, async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await open(page, 6, width, height);
    const areas = await free(page);
    expect(areas).toHaveLength(6);
    for (const a of areas) {
      await page.mouse.click(a.x, a.y);
      const name = ingredientById(itemOf(a.key))?.name ?? "";
      await expect(page.getByRole("dialog", { name, exact: true })).toBeVisible();
      // PR evidence only; not a visual baseline.
      await page.screenshot({
        path: test.info().outputPath(`tap-${itemOf(a.key)}-${String(width)}.png`),
      });
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("popover-bowl")).toHaveCount(0);
      await expect(page.locator(`[data-key="${a.key}"]`)).toBeFocused();
    }
    expect(errors).toEqual([]);
  });

  test(`a portion is changed and removed, and focus stays in the bowl at ${String(width)} wide`, async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await open(page, 6, width, height);
    const order = () =>
      page.evaluate<string[]>(
        `[...document.querySelectorAll('[data-testid="bowl-svg"] [role="button"]')].map((el) => el.dataset.key)`,
      );
    // Tab walks the parts in the order they are drawn, back to front.
    const keys = await order();
    await page.locator(`[data-key="${keys[0] ?? ""}"]`).focus();
    for (const key of keys.slice(1)) {
      await page.keyboard.press("Tab");
      await expect(page.locator(`[data-key="${key}"]`)).toBeFocused();
    }

    // Change the portion of each topping: the shadow ends exactly as the still bowl draws it.
    for (const a of await free(page)) {
      const part = page.locator(`[data-key="${a.key}"]`);
      await part.press("Enter");
      await page.getByTestId("popover-bowl").getByRole("radio", { name: "Light" }).click();
      await expect(part).toHaveAttribute("data-portion", "light");
      await expect(part.locator('[data-part="pose"]')).toHaveAttribute(
        "transform",
        /scale\(0\.7\)/,
      );
      await expect(part.locator('[data-part="shadow"]')).not.toHaveAttribute("transform");
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("popover-bowl")).toHaveCount(0);
    }

    // Remove them one by one, by keyboard: focus lands on another part each time.
    for (let left = 6; left > 0; left--) {
      const key = (await order()).find((k) => !k.startsWith("base:")) ?? "";
      await page.locator(`[data-key="${key}"]`).press("Enter");
      await page.getByTestId("bowl-popover-remove").press("Enter");
      await expect(page.locator('[data-layer^="wedge-"]')).toHaveCount(left - 1);
      const on = await page.evaluate<string | null>(
        "document.activeElement.getAttribute('data-key')",
      );
      expect(on, `after removing ${key}`).not.toBeNull();
      expect(await order()).toContain(on);
    }
    expect(errors).toEqual([]);
  });
}

test("focus survives a reorder in a real browser", async ({ page }) => {
  await open(page, 6);
  // Undo, with focus back on a topping, puts the removed one in again and reorders the drawing.
  const first = page.locator('[data-key="protein:salmon"]');
  await first.press("Enter");
  await page.getByTestId("bowl-popover-remove").press("Enter");
  await expect(page.locator('[data-layer^="wedge-"]')).toHaveCount(5);
  const kept = page.locator('[data-key="protein:chicken-thigh"]');
  await kept.focus();
  await page.evaluate("document.querySelector('[data-testid=\"toast\"] button').click()");
  await expect(first).toHaveCount(1);
  await expect(page.locator('[data-layer^="wedge-"]')).toHaveCount(6);
  await expect(kept).toBeFocused();
});
