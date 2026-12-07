import { expect, test, type Page, type Route } from "@playwright/test";
import { HEADERS } from "../../src/contracts/constants.ts";
import { ARCHETYPES } from "../../src/data/archetypes.ts";
import { encode } from "../../src/lib/codec.ts";

// T51: publish from the Reveal lands on /b/<id>, and the spoons rate it (spec, Community (M2)).
// The e2e Worker runs without migrated D1 tables, so the C11 bowl routes are stood in for here, to
// the shapes worker/m2/bowls.ts and ratings.ts answer with (covered in tests/worker). Local and CI
// bundles have no Turnstile site key, so the client sends Cloudflare's dummy test token.
const TEST_TOKEN = "XXXX.DUMMY.TOKEN.XXXX";
const bowl = ARCHETYPES.find((a) => a.slug === "peanut-tofu")?.bowl;
if (!bowl) throw new Error("fixture: no peanut-tofu archetype");
const CODE = encode(bowl);
const ID = "e2ePeanutTf";

type Posted = { path: string; body: unknown; anon: string | undefined };

async function fakeBowlApi(page: Page): Promise<Posted[]> {
  const posted: Posted[] = [];
  const stats = { sum: 167, count: 38, mine: null as number | null };
  const bowlRes = () => ({
    id: ID,
    code: CODE,
    name: "Peanut Tofu",
    family: "soy-seitan",
    diet: "vegetarian",
    allergens: ["peanut", "soy"],
    macros: { kcal: 534, protein: 35, carbs: 59, fat: 21 },
    avg: stats.sum / stats.count,
    count: stats.count,
    score: 4.3,
    mine: stats.mine,
  });
  const record = (route: Route) => {
    const req = route.request();
    posted.push({
      path: new URL(req.url()).pathname,
      body: req.postDataJSON() as unknown,
      anon: req.headers()[HEADERS.anonId.toLowerCase()],
    });
  };
  await page.route("**/api/bowls", async (route) => {
    if (route.request().method() !== "POST") return route.fallback();
    record(route);
    await route.fulfill({ status: 201, json: { id: ID, existed: false } });
  });
  await page.route(`**/api/bowls/${ID}`, (route) => route.fulfill({ json: bowlRes() }));
  await page.route(`**/api/bowls/${ID}/rating`, async (route) => {
    record(route);
    const { stars } = route.request().postDataJSON() as { stars: number };
    if (stats.mine === null) stats.count += 1;
    stats.sum += stars - (stats.mine ?? 0);
    stats.mine = stars;
    await route.fulfill({
      json: { id: ID, avg: stats.sum / stats.count, count: stats.count, score: 4.3, mine: stars },
    });
  });
  return posted;
}

function watchErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

test("posting from the Reveal lands on the bowl's /b/ page, and the spoons rate it", async ({
  page,
}) => {
  const errors = watchErrors(page);
  const posted = await fakeBowlApi(page);
  await page.goto(`/s/${CODE}`);
  await page.getByTestId("reveal-publish").click();

  await expect(page).toHaveURL(new RegExp(`/b/${ID}$`));
  await expect(page.getByTestId("published-name")).toBeVisible();
  await expect(page.getByTestId("published-average")).toHaveText("4.4 average · 38 ratings");
  expect(posted[0]).toMatchObject({
    path: "/api/bowls",
    body: { code: CODE, turnstile: TEST_TOKEN },
  });
  const anon = posted[0]?.anon ?? "";
  expect(anon).toMatch(/^[0-9a-f-]{36}$/);

  await page.getByTestId("spoons-5").click();
  await expect(page.getByTestId("spoons-status")).toHaveText("You gave it 5. Tap to change.");
  await expect(page.getByTestId("published-average")).toHaveText("4.4 average · 39 ratings");
  await expect(page.getByTestId("spoons-5")).toHaveAttribute("aria-pressed", "true");
  expect(posted[1]).toEqual({
    path: `/api/bowls/${ID}/rating`,
    body: { stars: 5, turnstile: TEST_TOKEN },
    anon,
  });
  expect(errors).toEqual([]);
});

test("the spoons work from the keyboard and re-rating replaces the vote", async ({
  page,
  browserName,
}) => {
  // Safari moves Tab only through fields unless "Press Tab to highlight each item" is on; Option+Tab
  // reaches buttons, the way a Safari keyboard user would.
  const tab = browserName === "webkit" ? "Alt+Tab" : "Tab";
  const errors = watchErrors(page);
  const posted = await fakeBowlApi(page);
  await page.goto(`/b/${ID}`);
  await expect(page.getByTestId("published-name")).toBeFocused();
  await page.getByTestId("spoons-1").focus();
  await page.keyboard.press(tab);
  await page.keyboard.press(tab);
  await expect(page.getByTestId("spoons-3")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("spoons-status")).toHaveText("You gave it 3. Tap to change.");
  await page.keyboard.press(`Shift+${tab}`);
  await page.keyboard.press("Space");
  await expect(page.getByTestId("spoons-status")).toHaveText("You gave it 2. Tap to change.");
  // A re-rate keeps the vote count.
  await expect(page.getByTestId("published-average")).toHaveText(/39 ratings$/);
  expect(posted.map((p) => (p.body as { stars: number }).stars)).toEqual([3, 2]);
  expect(errors).toEqual([]);
});

test("the /b/ page has no sideways scroll at 375", async ({ page }) => {
  await fakeBowlApi(page);
  await page.goto(`/b/${ID}`);
  await expect(page.getByTestId("published-name")).toBeVisible();
  expect(
    await page.evaluate<number>(
      "document.documentElement.scrollWidth - document.documentElement.clientWidth",
    ),
  ).toBe(0);
});
