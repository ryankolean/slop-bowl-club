import { expect, test } from "@playwright/test";

// Playwright's WebKit has no mute switch, so e2e runs start with the app's own sound toggle off.
// Without it, every run plays the synthesized pick sounds through the machine's speakers.
test("e2e runs start with sound off", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByTestId("header-sound")).toHaveAttribute("aria-pressed", "false");
});
