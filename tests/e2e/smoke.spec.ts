import { expect, test } from "@playwright/test";
import type { Health } from "../../src/contracts/api.ts";

test("home shows the Slop Bowl Club heading", async ({ page }) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1, name: "Slop Bowl Club" })).toBeVisible();
});

test("health endpoint answers ok", async ({ request }) => {
  const res = await request.get("/api/health");
  expect(res.ok()).toBe(true);
  expect(res.headers()["content-security-policy"]).toContain("default-src 'self'");
  expect(await res.json()).toEqual({
    ok: true,
    storage: "ok",
    turnstile: "test",
    quota: "ok",
    artVersion: expect.stringMatching(/^[0-9a-f]{8}$/) as unknown as string,
    env: "local",
  } satisfies Health);
});
