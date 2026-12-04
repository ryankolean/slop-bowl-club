import { expect, test, type Page } from "@playwright/test";
import { STORAGE_KEYS } from "../../src/contracts/constants.ts";
import { ARCHETYPES } from "../../src/data/index.ts";
import { encode } from "../../src/lib/codec.ts";
import { deriveBowl } from "../../src/lib/derive.ts";

// Review Focus 2 (T39): storage unavailable or corrupt. Private mode throwing, quota exceeded on
// set, sbc:v1:myBowls holding invalid JSON or an old shape, and an entry whose code no longer
// decodes. Expected: memory fallback, no crash, and the entry greyed with "Can't rebuild this one".
// Scripts are strings, since the e2e tsconfig has no DOM lib.
const KEY = STORAGE_KEYS.local.myBowls;
const [first, second] = ARCHETYPES;
if (!first || !second) throw new Error("need two archetypes");
const A = { code: encode(first.bowl), name: deriveBowl(first.bowl).name };
const B = { code: encode(second.bowl), name: deriveBowl(second.bowl).name };
const overflowX = "document.documentElement.scrollWidth - document.documentElement.clientWidth";

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

/** Seeds raw text under the My bowls key before any app script runs, on the first load only. */
async function seedRaw(page: Page, raw: string) {
  await page.addInitScript(
    `(() => {
      if (sessionStorage.getItem("t39-seeded")) return;
      sessionStorage.setItem("t39-seeded", "1");
      localStorage.setItem(${JSON.stringify(KEY)}, ${JSON.stringify(raw)});
    })()`,
  );
}

/** Makes Web Storage throw: every call (private mode) or only writes (quota exceeded). */
async function breakStorage(page: Page, mode: "all" | "writes") {
  await page.addInitScript(
    `(() => {
      const fail = (name) => function () { throw new DOMException("blocked", name); };
      Storage.prototype.setItem = fail("QuotaExceededError");
      if (${JSON.stringify(mode)} === "all") {
        Storage.prototype.getItem = fail("SecurityError");
        Storage.prototype.removeItem = fail("SecurityError");
      }
    })()`,
  );
}

/** Saves a shared bowl from its Reveal, then opens My bowls through the header (same page). */
async function saveFromReveal(page: Page, code: string) {
  await page.goto(`/s/${code}`);
  const save = page.getByTestId("reveal-save");
  await expect(save).toBeEnabled();
  await save.click();
  await expect(save).toHaveText("Saved to My bowls");
  await page.getByTestId("header-my").click();
  await expect(page.getByTestId("page-my")).toBeVisible();
}

for (const [label, raw] of [
  ["invalid JSON", "{not json"],
  ["an old shape", JSON.stringify({ version: 0, bowls: [A.code] })],
  ["entries of the wrong shape", JSON.stringify([A.code, { code: 7 }, null])],
] as const) {
  test(`My bowls survives ${label} with the empty state`, async ({ page }) => {
    const errors = watch(page);
    await seedRaw(page, raw);
    await page.goto("/my");
    await expect(page.getByTestId("page-my")).toBeVisible();
    await expect(page.getByTestId("my-bowls-empty")).toBeVisible();
    // Saving over a corrupt value works and replaces it.
    await saveFromReveal(page, A.code);
    await expect(page.getByTestId(`my-bowls-row-${A.code}`)).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("a bowl whose code no longer decodes shows greyed with Remove", async ({ page }) => {
  const errors = watch(page);
  const gone = { code: "AQEB_gone", name: "Tahini Situation", savedAt: 1 };
  await seedRaw(page, JSON.stringify([{ ...A, savedAt: 2 }, gone]));
  await page.goto("/my");
  const row = page.getByTestId(`my-bowls-row-${gone.code}`);
  await expect(row).toBeVisible();
  await expect(row).toHaveAttribute("data-broken", "true");
  await expect(row).toContainText("Tahini Situation");
  await expect(row).toContainText("Can't rebuild this one");
  await expect(row.getByTestId(`my-bowls-rebuild-${gone.code}`)).toHaveCount(0);
  // The valid row next to it still rebuilds.
  await expect(page.getByTestId(`my-bowls-rebuild-${A.code}`)).toBeVisible();
  await row.getByTestId(`my-bowls-remove-${gone.code}`).click();
  await expect(row).toHaveCount(0);
  expect(await page.evaluate(overflowX)).toBe(0);
  expect(errors).toEqual([]);
});

test("private mode: storage throws on every call and My bowls falls back to memory", async ({
  page,
}) => {
  const errors = watch(page);
  await breakStorage(page, "all");
  await page.goto("/my");
  await expect(page.getByTestId("my-bowls-empty")).toBeVisible();
  await saveFromReveal(page, A.code);
  await expect(page.getByTestId(`my-bowls-row-${A.code}`)).toBeVisible();
  await page.getByTestId(`my-bowls-rebuild-${A.code}`).click();
  await expect(page.getByTestId("reveal")).toBeVisible();
  expect(errors).toEqual([]);
});

test("quota exceeded on set: the new save lives in memory beside the stored ones", async ({
  page,
}) => {
  const errors = watch(page);
  await seedRaw(page, JSON.stringify([{ ...A, savedAt: 1 }]));
  await breakStorage(page, "writes");
  await page.goto("/my");
  await expect(page.getByTestId(`my-bowls-row-${A.code}`)).toBeVisible();
  await saveFromReveal(page, B.code);
  const rows = page.getByTestId(/^my-bowls-row-/);
  await expect(rows).toHaveCount(2);
  await expect(rows.first()).toHaveAttribute("data-code", B.code);
  // Remove still works while writes fail.
  await page.getByTestId(`my-bowls-menu-${A.code}`).click();
  await page.getByTestId(`my-bowls-menu-remove-${A.code}`).click();
  await expect(rows).toHaveCount(1);
  expect(errors).toEqual([]);
});
