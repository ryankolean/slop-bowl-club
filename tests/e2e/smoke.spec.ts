import { expect, test } from "@playwright/test";

test("home shows the Slop Bowl Club heading", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Slop Bowl Club" })).toBeVisible();
});

test("health endpoint answers ok", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.ok()).toBe(true);
  expect(await res.json()).toEqual({ ok: true });
});
