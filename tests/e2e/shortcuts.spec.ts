import { expect, test, type Page } from "@playwright/test";
import { tapCard } from "./support/cards.ts";

// T30b: keyboard shortcuts and the hover cross-highlight on the real Build page (spec, Desktop and
// keyboard). Strings in evaluate, since the e2e tsconfig has no DOM lib.
const overflowX = "document.documentElement.scrollWidth - document.documentElement.clientWidth";

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

const tab = (page: Page, step: string) => page.getByTestId(`tab-${step}`);

test("drives the builder from the keyboard: steps, next, reveal, sound and Esc", async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto("/build");
  await expect(page.getByTestId("page-build")).toBeVisible();

  await page.keyboard.press("3");
  await expect(tab(page, "veg")).toHaveAttribute("aria-selected", "true");
  await page.keyboard.press("1");
  await expect(tab(page, "base")).toHaveAttribute("aria-selected", "true");

  // N waits for the step minimum, like the Next button.
  await page.keyboard.press("n");
  await expect(tab(page, "base")).toHaveAttribute("aria-selected", "true");
  await tapCard(page, "rice-jasmine");
  await page.keyboard.press("n");
  await expect(tab(page, "protein")).toHaveAttribute("aria-selected", "true");
  // Tofu sits below the fold at 375, so the grid scrolls and the bowl zone collapses first.
  await tapCard(page, "tofu");
  await expect(page.getByTestId("card-tofu-body")).toHaveAttribute("aria-pressed", "true");

  // Esc closes the open panel.
  await page.getByTestId("legend-open").click();
  await expect(
    page.getByTestId("popover-legend").or(page.getByTestId("sheet-legend")),
  ).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("popover-legend").or(page.getByTestId("sheet-legend"))).toHaveCount(
    0,
  );

  const sound = page.getByTestId("header-sound");
  const before = await sound.getAttribute("aria-pressed");
  await page.keyboard.press("m");
  await expect(sound).not.toHaveAttribute("aria-pressed", before ?? "");

  await page.keyboard.press("4");
  await page.getByTestId("sauce-pad-quick-spicy-mayo").click();
  await page.keyboard.press("r");
  await expect(page.getByTestId("reveal")).toBeVisible();
  expect(errors).toEqual([]);
});

test("shows the list on ?, and the off-switch stops single keys after a reload", async ({
  page,
}) => {
  await page.goto("/build");
  await expect(page.getByTestId("card-rice-jasmine")).toBeVisible();
  await expect(page.getByTestId("shortcut-list-open")).toHaveCount(0);
  await page.keyboard.press("?");
  await expect(page.getByTestId("shortcut-list")).toBeVisible();
  await expect(page.getByTestId("shortcut-list-open")).toBeVisible();
  expect(await page.evaluate<number>(overflowX)).toBe(0);

  await page.getByTestId("shortcut-list-toggle").uncheck();
  await page.keyboard.press("Escape");
  await expect(page.getByTestId("shortcut-list")).toHaveCount(0);
  await page.keyboard.press("3");
  await expect(tab(page, "base")).toHaveAttribute("aria-selected", "true");

  await page.reload();
  await expect(page.getByTestId("card-rice-jasmine")).toBeVisible();
  await page.keyboard.press("3");
  await expect(tab(page, "base")).toHaveAttribute("aria-selected", "true");
  // The button stays reachable, so the shortcuts can come back on.
  await page.getByTestId("shortcut-list-open").click();
  await expect(page.getByTestId("shortcut-list-toggle")).not.toBeChecked();
});

test.describe("on a desktop pointer", () => {
  test.use({ viewport: { width: 1280, height: 800 }, hasTouch: false, isMobile: false });

  test("cross-highlights a selected card and its wedge on hover", async ({ page }) => {
    await page.goto("/build");
    await page.getByTestId("card-rice-jasmine-body").click();
    await page.mouse.move(0, 0);
    const wedge = page.locator('[data-testid="bowl"] [data-key="base:rice-jasmine"]');
    await expect(wedge).toHaveAttribute("data-highlight", "false");

    await page.getByTestId("card-rice-jasmine").hover();
    await expect(wedge).toHaveAttribute("data-highlight", "true");

    await wedge.hover();
    await expect(page.getByTestId("card-rice-jasmine")).toHaveAttribute("data-highlight", "true");
    await page.mouse.move(0, 0);
    await expect(page.getByTestId("card-rice-jasmine")).toHaveAttribute("data-highlight", "false");
  });
});
