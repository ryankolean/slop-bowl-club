import { expect, test } from "@playwright/test";

// C9: /dev/fixture/:id mounts the real app through App(props). The e2e server builds with
// `--mode fixtures`, so the route is present here and absent from production builds.
for (const width of [375, 768, 1280]) {
  test(`w02 fixture shows the app shell at ${width} wide with no sideways scroll`, async ({
    page,
  }) => {
    const errors: string[] = [];
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    page.on("pageerror", (e) => errors.push(e.message));

    await page.setViewportSize({
      width,
      height: width === 1280 ? 800 : width === 768 ? 1024 : 812,
    });
    await page.goto("/dev/fixture/w02");
    const fixture = page.getByTestId("fixture-root");
    await expect(fixture).toHaveAttribute("data-fixture-ready", "true");
    await expect(fixture).toHaveAttribute("data-fixture", "w02");
    await expect(
      page.getByTestId("app-shell").getByRole("heading", { level: 1, name: "Slop Bowl Club" }),
    ).toBeVisible();

    // A string, since the e2e tsconfig has no DOM lib.
    const overflow = await page.evaluate<number>(
      "document.documentElement.scrollWidth - document.documentElement.clientWidth",
    );
    expect(overflow).toBe(0);
    expect(errors).toEqual([]);
  });
}

test("unknown fixture ids say so instead of rendering the app", async ({ page }) => {
  await page.goto("/dev/fixture/not-a-fixture");
  await expect(page.getByTestId("fixture-missing")).toContainText("not-a-fixture");
});
