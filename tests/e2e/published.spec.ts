import type { Page, Request } from "@playwright/test";
import { HEADERS } from "../../src/contracts/constants.ts";
import {
  API_WAIT,
  TEST_TOKEN,
  expect,
  test,
  uniqueBowl,
  watchErrors,
} from "./support/community.ts";

// T51: publish from the Reveal lands on /b/<id>, and the spoons rate it (spec, Community (M2)).
// Since T02b these run against the real Worker and its migrated local D1; each test posts a bowl no
// earlier run stored, as its own client (tests/e2e/support/community.ts).

type Posted = { path: string; body: unknown; anon: string | undefined };

function recordPosts(page: Page): Posted[] {
  const posted: Posted[] = [];
  page.on("request", (req: Request) => {
    const path = new URL(req.url()).pathname;
    if (req.method() !== "POST" || !path.startsWith("/api/bowls")) return;
    posted.push({
      path,
      body: req.postDataJSON() as unknown,
      anon: req.headers()[HEADERS.anonId.toLowerCase()],
    });
  });
  return posted;
}

test("posting from the Reveal lands on the bowl's /b/ page, and the spoons rate it", async ({
  page,
}) => {
  const errors = watchErrors(page);
  const posted = recordPosts(page);
  const bowl = uniqueBowl();
  await page.goto(`/s/${bowl.code}`);
  await page.getByTestId("reveal-publish").click();

  await expect(page).toHaveURL(/\/b\/[A-Za-z0-9_-]{11}$/, API_WAIT);
  const id = new URL(page.url()).pathname.split("/").pop() ?? "";
  await expect(page.getByTestId("published-name")).toHaveText(bowl.name);
  await expect(page.getByTestId("published-average")).toHaveText("No ratings yet. Be the first.");
  expect(posted[0]).toMatchObject({
    path: "/api/bowls",
    body: { code: bowl.code, turnstile: TEST_TOKEN },
  });
  const anon = posted[0]?.anon ?? "";
  expect(anon).toMatch(/^[0-9a-f-]{36}$/);

  await page.getByTestId("spoons-5").click();
  await expect(page.getByTestId("spoons-status")).toHaveText(
    "You gave it 5. Tap to change.",
    API_WAIT,
  );
  await expect(page.getByTestId("published-average")).toHaveText("5.0 average · 1 rating");
  await expect(page.getByTestId("spoons-5")).toHaveAttribute("aria-pressed", "true");
  expect(posted[1]).toEqual({
    path: `/api/bowls/${id}/rating`,
    body: { stars: 5, turnstile: TEST_TOKEN },
    anon,
  });
  expect(errors).toEqual([]);
});

test("the spoons work from the keyboard and re-rating replaces the vote", async ({
  page,
  browserName,
  community,
}) => {
  // Safari moves Tab only through fields unless "Press Tab to highlight each item" is on; Option+Tab
  // reaches buttons, the way a Safari keyboard user would.
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  const errors = watchErrors(page);
  const posted = recordPosts(page);
  const id = await community.publish(uniqueBowl());
  await page.goto(`/b/${id}`);
  await expect(page.getByTestId("published-name")).toBeFocused();
  await page.getByTestId("spoons-1").focus();
  await page.keyboard.press(tab);
  await page.keyboard.press(tab);
  await expect(page.getByTestId("spoons-3")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("spoons-status")).toHaveText(
    "You gave it 3. Tap to change.",
    API_WAIT,
  );
  await expect(page.getByTestId("published-average")).toHaveText("3.0 average · 1 rating");
  await page.keyboard.press(`Shift+${tab}`);
  await page.keyboard.press("Space");
  await expect(page.getByTestId("spoons-status")).toHaveText(
    "You gave it 2. Tap to change.",
    API_WAIT,
  );
  // A re-rate replaces the vote in D1: the average moves and the count stays.
  await expect(page.getByTestId("published-average")).toHaveText("2.0 average · 1 rating");
  expect(posted.map((p) => (p.body as { stars: number }).stars)).toEqual([3, 2]);
  expect(errors).toEqual([]);
});

test("the /b/ page has no sideways scroll at 375", async ({ page, community }) => {
  const id = await community.publish(uniqueBowl());
  await page.goto(`/b/${id}`);
  await expect(page.getByTestId("published-name")).toBeVisible();
  expect(
    await page.evaluate<number>(
      "document.documentElement.scrollWidth - document.documentElement.clientWidth",
    ),
  ).toBe(0);
});
