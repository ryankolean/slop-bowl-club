import { expect, test, type Page } from "@playwright/test";
import type { Bowl } from "../../src/contracts/domain.ts";
import { encode } from "../../src/lib/codec.ts";
import { tapCard } from "./support/cards.ts";

// T30a: the Build page end to end. Strings in evaluate, since the e2e tsconfig has no DOM lib.
const overflowX = "document.documentElement.scrollWidth - document.documentElement.clientWidth";

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

// T30i: cards below the fold at 375 (quinoa, tofu) scroll the grid, which collapses the bowl zone
// mid-click; tapCard waits for the zone to settle first.
async function pick(page: Page, id: string) {
  await tapCard(page, id);
  await expect(page.getByTestId(`card-${id}-body`)).toHaveAttribute("aria-pressed", "true");
}

async function next(page: Page, step: string) {
  await page.getByTestId("actionbar-next").click();
  await expect(page.getByTestId(`tab-${step}`)).toHaveAttribute("aria-selected", "true");
}

test("builds a bowl from empty to a saved Reveal and back to the builder", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/build");
  await expect(page.getByTestId("page-build")).toBeVisible();
  await expect(page.getByTestId("bowl")).toHaveAttribute("data-zone", "open");
  await expect(page.getByTestId("actionbar-next")).toBeDisabled();

  await pick(page, "rice-jasmine");
  await expect(page.getByTestId("bowl")).toHaveAttribute("data-zone", "picked");
  await expect(page.getByTestId("build-live")).toHaveText(/Jasmine rice added, \d+ g/);
  await next(page, "protein");
  await pick(page, "chicken-thigh");
  await next(page, "veg");
  await pick(page, "broccoli");
  await next(page, "sauce");

  await expect(page.getByTestId("actionbar-next")).toHaveText("Reveal my bowl");
  await expect(page.getByTestId("actionbar-next")).toBeDisabled();
  await page.getByTestId("sauce-pad-quick-spicy-mayo").click();
  await expect(page.getByTestId("actionbar-next")).toBeEnabled();
  await page.getByTestId("actionbar-next").click();

  await expect(page.getByTestId("reveal")).toBeVisible();
  await expect(page.getByTestId("reveal-name")).toBeFocused();
  await expect(page.getByTestId("actionbar")).toHaveCount(0);
  expect(await page.evaluate<number>(overflowX)).toBe(0);

  await page.getByTestId("reveal-save").click();
  await expect(page.getByTestId("reveal-save")).toHaveText("Saved to My bowls");
  const saved = await page.evaluate<number>(
    "JSON.parse(localStorage.getItem('sbc:v1:myBowls') || '[]').length",
  );
  expect(saved).toBe(1);

  await page.getByTestId("reveal-edit").click();
  await expect(page.getByTestId("grid")).toBeVisible();
  await expect(page.getByTestId("tab-sauce")).toBeFocused();
  expect(errors).toEqual([]);
});

test("Back from the Reveal returns to the builder", async ({ page }) => {
  await page.goto("/build");
  await pick(page, "quinoa");
  await next(page, "protein");
  await pick(page, "tofu");
  await page.getByTestId("tab-sauce").click();
  await page.getByTestId("sauce-pad-quick-spicy-mayo").click();
  await page.getByTestId("actionbar-next").click();
  await expect(page.getByTestId("reveal")).toBeVisible();
  await page.goBack();
  await expect(page.getByTestId("grid")).toBeVisible();
  await expect(page.getByTestId("reveal")).toHaveCount(0);
});

test("the sauce station opens as a sheet and adds its sauce", async ({ page }) => {
  await page.goto("/build");
  await page.getByTestId("tab-sauce").click();
  await page.getByTestId("sauce-pad-open").click();
  await expect(page.getByTestId("sauce-station")).toBeVisible();
  await page.getByTestId("sauce-preset-spicy-mayo").click();
  await page.getByTestId("sauce-commit").click();
  await expect(page.getByTestId("sauce-station")).toHaveCount(0);
  await expect(page.getByTestId("sauce-pad-add-second")).toBeVisible();
});

const SHARED: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "extra" }],
  veg: [{ id: "broccoli", portion: "regular" }],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};

test("a shared link lands on someone's Reveal and remixes into the builder", async ({ page }) => {
  const errors = watch(page);
  await page.goto(`/s/${encode(SHARED)}`);
  await expect(page.getByTestId("reveal")).toBeVisible();
  await expect(page.getByTestId("reveal-eyebrow")).toHaveText("Someone's slop bowl");
  await expect(page.getByTestId("reveal-remix")).toBeVisible();
  expect(await page.evaluate<number>(overflowX)).toBe(0);
  await page.getByTestId("reveal-remix").click();
  await expect(page.getByTestId("grid")).toBeVisible();
  await expect(page.getByTestId("card-rice-jasmine-body")).toHaveAttribute("aria-pressed", "true");
  expect(errors).toEqual([]);
});

test("a broken link shows the floor screen and builds a fresh bowl", async ({ page }) => {
  const errors = watch(page);
  await page.goto("/s/%3Cscript%3E");
  await expect(page.getByTestId("build-invalid")).toContainText("This bowl hit the floor");
  expect(await page.evaluate<number>(overflowX)).toBe(0);
  await page.getByTestId("build-invalid-own").click();
  await expect(page.getByTestId("grid")).toBeVisible();
  await expect(page.getByTestId("bowl")).toHaveAttribute("data-zone", "open");
  expect(errors).toEqual([]);
});
