import { expect, test, type Page, type Route } from "@playwright/test";
import type { Bowl } from "../../src/contracts/domain.ts";
import { encode } from "../../src/lib/codec.ts";

// T21c: a tab opened before a release asks for page files that are gone. The Worker answers those
// addresses with index.html (`not_found_handling`), so the import fails. Strings in evaluate, since
// the e2e tsconfig has no DOM lib.
const ABOUT = /\/assets\/About-[^/]+\.js$/;
const ENCODER = /\/assets\/encode-[^/]+\.js$/;
const DRAFT = "sessionStorage.getItem('sbc:v1:draft')";

const BOWL: Bowl = {
  base: [{ id: "rice-jasmine", portion: "regular" }],
  protein: [{ id: "chicken-thigh", portion: "extra" }],
  veg: [{ id: "broccoli", portion: "regular" }],
  sauces: [["s-kewpie", "s-sriracha", "s-lime"]],
};

const goneAfterRelease = (route: Route) =>
  route.fulfill({
    status: 200,
    contentType: "text/html; charset=utf-8",
    body: "<!doctype html><title>Slop Bowl Club</title>",
  });

/** Counts documents the tab asks for, so an in-app move is not one and a reload is. */
function countDocuments(page: Page): () => number {
  let n = 0;
  page.on("request", (r) => {
    if (r.isNavigationRequest() && r.frame() === page.mainFrame()) n++;
  });
  return () => n;
}

/**
 * A new release: `file` is gone for good, and from the next document on, the site is served with new
 * asset addresses under `/<dir>/`, as new hashes would be. Bringing the old address back instead
 * would not do: WebKit reuses the HTML it was answered there without asking again.
 */
async function release(
  page: Page,
  file: RegExp,
  documents: () => number,
  dir = "assets2",
): Promise<void> {
  const before = documents();
  await page.unrouteAll();
  const moved = async (route: Route, url: string) => {
    const response = await route.fetch({ url });
    await route.fulfill({
      response,
      body: (await response.text()).replaceAll("assets/", `${dir}/`),
    });
  };
  await page.route(
    (url) => url.pathname.startsWith(`/${dir}/`) && url.pathname.endsWith(".js"),
    (route) => moved(route, route.request().url().replace(`/${dir}/`, "/assets/")),
  );
  await page.route(
    (url) => url.pathname.startsWith(`/${dir}/`) && !url.pathname.endsWith(".js"),
    async (route) => {
      const url = route.request().url().replace(`/${dir}/`, "/assets/");
      await route.fulfill({ response: await route.fetch({ url }) });
    },
  );
  await page.route("**/*", (route) =>
    route.request().isNavigationRequest() && documents() > before
      ? moved(route, route.request().url())
      : route.fallback(),
  );
  await page.route(file, goneAfterRelease);
}

test("a page file gone after a release reloads once at the address asked for", async ({ page }) => {
  const documents = countDocuments(page);
  await page.goto("/");
  await release(page, ABOUT, documents);
  await page.getByTestId("landing-about").click();
  await expect(page.getByTestId("page-about")).toBeVisible();
  await expect(page).toHaveURL(/\/about$/);
  expect(documents()).toBe(2);

  // The next release in the same tab recovers too.
  await page.getByTestId("header-logo").click();
  await expect(page.getByTestId("page-landing")).toBeVisible();
  await page.goto("/");
  await release(page, ABOUT, documents, "assets3");
  await page.getByTestId("landing-about").click();
  await expect(page.getByTestId("page-about")).toBeVisible();
  expect(documents()).toBe(4);
});

test("a page file still missing after the reload shows the error screen, not a loop", async ({
  page,
  browserName,
}) => {
  const documents = countDocuments(page);
  await page.goto("/");
  await page.route(ABOUT, goneAfterRelease);
  await page.getByTestId("landing-about").click();
  const error = page.getByTestId("page-error");
  await expect(error).toBeVisible();
  await expect(error.getByRole("heading", { level: 2 })).toBeFocused();
  // Long enough for another automatic reload to have started, had there been one.
  await page.waitForTimeout(1000);
  expect(documents()).toBe(2);
  expect(
    await page.evaluate<boolean>(
      "document.documentElement.scrollWidth === document.documentElement.clientWidth",
    ),
  ).toBe(true);

  // By keyboard: the button is the next stop, and it recovers once a release has the page again.
  // Safari's Tab skips buttons unless a setting is on; Option+Tab reaches them.
  await release(page, ABOUT, documents);
  await page.keyboard.press(browserName === "webkit" ? "Alt+Tab" : "Tab");
  await expect(page.getByTestId("page-error-reload")).toBeFocused();
  await page.keyboard.press("Enter");
  await expect(page.getByTestId("page-about")).toBeVisible();
  expect(documents()).toBe(3);
});

test("the rest of the app still works from the error screen", async ({ page }) => {
  await page.goto("/");
  await page.route(ABOUT, goneAfterRelease);
  await page.getByTestId("landing-about").click();
  await expect(page.getByTestId("page-error")).toBeVisible();
  await page.getByTestId("header-logo").click();
  await expect(page.getByTestId("page-landing")).toBeVisible();
  await expect(page.getByTestId("page-error")).toHaveCount(0);
});

test("without sessionStorage it shows the error screen and never reloads", async ({ page }) => {
  await page.addInitScript(
    "Object.defineProperty(window, 'sessionStorage', { get() { throw new Error('blocked'); } })",
  );
  const documents = countDocuments(page);
  await page.goto("/");
  await page.route(ABOUT, goneAfterRelease);
  await page.getByTestId("landing-about").click();
  await expect(page.getByTestId("page-error")).toBeVisible();
  await page.waitForTimeout(1000);
  expect(documents()).toBe(1);
});

test("offline, it stays put and says so instead of the browser's error page", async ({
  page,
  context,
}) => {
  const documents = countDocuments(page);
  await page.goto("/");
  await expect(page.getByTestId("landing-about")).toBeVisible();
  await context.setOffline(true);
  await page.getByTestId("landing-about").click();
  await expect(page.getByTestId("page-error")).toBeVisible();
  expect(documents()).toBe(1);
});

test("the bowl being built survives the reload", async ({ page }) => {
  const documents = countDocuments(page);
  await page.goto(`/s/${encode(BOWL)}`);
  await expect(page.getByTestId("reveal")).toBeVisible();
  const draft = await page.evaluate<string | null>(DRAFT);
  expect(JSON.parse(draft ?? "null")).toEqual(BOWL);

  await release(page, /\/assets\/My-[^/]+\.js$/, documents);
  await page.getByTestId("header-my").click();
  await expect(page.getByTestId("page-my")).toBeVisible();
  expect(documents()).toBe(2);
  expect(await page.evaluate<string | null>(DRAFT)).toBe(draft);

  await page.getByTestId("header-logo").click();
  await page.getByTestId("landing-build").click();
  await expect(page.locator('[data-item="broccoli"]').first()).toBeVisible();
});

test("a video encoder that is gone after a release never reloads the page", async ({ page }) => {
  // Save video shows only where H.264 can be encoded, so every browser here says it can.
  await page.addInitScript(`
    window.VideoFrame ||= class {};
    window.VideoEncoder = class {
      static isConfigSupported(config) {
        return Promise.resolve({ supported: true, config });
      }
    };
  `);
  const documents = countDocuments(page);
  await page.goto(`/s/${encode(BOWL)}`);
  await expect(page.getByTestId("reveal")).toBeVisible();
  await page.route(ENCODER, goneAfterRelease);
  await page.getByTestId("reveal-save-video").click();
  // The export's own failure panel, with its Retry, and the Reveal still there.
  await expect(page.getByTestId("video-progress-retry")).toBeVisible();
  await page.waitForTimeout(1000);
  expect(documents()).toBe(1);
  await expect(page.getByTestId("reveal")).toBeVisible();
});
