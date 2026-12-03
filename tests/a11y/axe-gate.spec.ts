import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";

// The fixture sweep in axe.spec.ts is only worth something if this configuration reports real
// problems: an unlabeled button and low contrast text must both come back as violations.
test("the axe gate reports an unlabeled button and low contrast text", async ({ page }) => {
  await page.setContent(
    `<!doctype html><html lang="en"><head><title>gate</title></head><body><main>` +
      `<button><svg width="20" height="20"></svg></button>` +
      `<p style="color:silver;background:white">faint</p>` +
      `</main></body></html>`,
  );
  const { violations } = await new AxeBuilder({ page })
    .withTags(["wcag2a", "wcag2aa", "wcag21aa", "wcag22aa"])
    .analyze();
  expect(violations.map((v) => v.id).sort()).toEqual(["button-name", "color-contrast"]);
});
