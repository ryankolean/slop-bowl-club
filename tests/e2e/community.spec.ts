import { API_WAIT, expect, test, uniqueBowl, watchErrors } from "./support/community.ts";

// T02b: the whole M2 loop through the real Worker and its local D1, no stubs: post a bowl from the
// Reveal, rate it on its /b/ page, then find it in its family's feed and leaderboard.
test("a bowl posted from the Reveal and rated with spoons shows in its family's feed and leaderboard", async ({
  page,
}) => {
  // The feed and leaderboard keep each answer for 60 s in the Worker isolate (T50), so finding a
  // bowl that was just rated can take up to a minute when another test asked the same query first.
  test.setTimeout(150_000);
  const errors = watchErrors(page);
  const bowl = uniqueBowl();

  await page.goto(`/s/${bowl.code}`);
  await page.getByTestId("reveal-publish").click();
  await expect(page).toHaveURL(/\/b\/[A-Za-z0-9_-]{11}$/, API_WAIT);
  const id = new URL(page.url()).pathname.split("/").pop() ?? "";
  await expect(page.getByTestId("published-name")).toHaveText(bowl.name);
  await expect(page.getByTestId("published-average")).toHaveText("No ratings yet. Be the first.");

  await page.getByTestId("spoons-5").click();
  await expect(page.getByTestId("spoons-status")).toHaveText(
    "You gave it 5. Tap to change.",
    API_WAIT,
  );
  await expect(page.getByTestId("published-average")).toHaveText("5.0 average · 1 rating");

  // A fresh page load reads the stored vote back from D1 for this browser.
  await page.reload();
  await expect(page.getByTestId("spoons-5")).toHaveAttribute("aria-pressed", "true");
  await expect(page.getByTestId("published-average")).toHaveText("5.0 average · 1 rating");

  await expect(async () => {
    await page.goto("/feed");
    await page.getByTestId(`feed-family-${bowl.family}`).click();
    await expect(page.getByTestId(`feed-card-${id}`)).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId("feed-board")).toBeVisible({ timeout: 5_000 });
    await expect(page.getByTestId("feed-board-list").locator(`a[href="/b/${id}"]`)).toHaveCount(1, {
      timeout: 1_000,
    });
  }).toPass({ timeout: 100_000, intervals: [2_000, 5_000, 10_000] });

  await page.getByTestId("feed-board-toggle").click();
  const row = page.getByTestId("feed-board-list").locator(`a[href="/b/${id}"]`);
  await expect(row).toHaveText(bowl.name);
  await row.click();
  await expect(page).toHaveURL(new RegExp(`/b/${id}$`));
  await expect(page.getByTestId("spoons-status")).toHaveText(
    "You gave it 5. Tap to change.",
    API_WAIT,
  );
  expect(errors).toEqual([]);
});
