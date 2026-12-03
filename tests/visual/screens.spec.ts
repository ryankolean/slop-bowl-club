import { expect, test } from "@playwright/test";
import { baselineName, loadFixtures, openFixture, pendingIds, viewportOf } from "./harness.ts";

// Layer 3 (docs/factory/visual-checks.md): pixel baselines at
// tests/visual/__screenshots__/<fixtureId>-<width>.png. The diff threshold, animations and caret
// settings live in playwright.config.ts. Baselines render only in CI (`npm run test:visual:update`).
for (const f of await loadFixtures()) {
  test(`${f.id} at ${String(viewportOf(f).width)} matches its baseline`, async ({ page }) => {
    await openFixture(page, f);

    const pending = await pendingIds(page, f);
    if (pending.length > 0) {
      test.info().annotations.push({
        type: "pending",
        description: `${f.id}: no baseline until it renders as declared (not visible: ${pending.join(", ")})`,
      });
      return;
    }
    await expect(page).toHaveScreenshot(baselineName(f));
  });
}
