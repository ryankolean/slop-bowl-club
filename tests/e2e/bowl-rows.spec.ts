import { expect, test } from "@playwright/test";
import { STORAGE_KEYS } from "../../src/contracts/constants.ts";
import { ARCHETYPES, INGREDIENTS } from "../../src/data/index.ts";
import { encode } from "../../src/lib/codec.ts";

// T71: a phone with 50 saved bowls paints only the rows near the screen, inside the page's own
// scroller, which the unit tests' fake observer cannot show. Scripts are strings, since the e2e
// tsconfig has no DOM lib.
const ROWS = 50;
const ids = (step: "base" | "protein") =>
  INGREDIENTS.filter((i) => i.step === step && !i.retired).map((i) => i.id);
const veg = ARCHETYPES[0]?.bowl.veg ?? [];
const sauces = ARCHETYPES[0]?.bowl.sauces ?? [];
const FIFTY = ids("base")
  .flatMap((b) =>
    ids("protein").map((p) => ({
      base: [{ id: b, portion: "regular" as const }],
      protein: [{ id: p, portion: "regular" as const }],
      veg,
      sauces,
    })),
  )
  .slice(0, ROWS)
  .map((bowl, i) => ({ code: encode(bowl), name: `Bowl ${String(i)}`, savedAt: i }));

/** The painted rows, and any row on screen that is still a vector bowl. */
const COUNT = `(() => {
  const all = [...document.querySelectorAll('[data-testid="my-bowls"] svg[data-bowl]')];
  const main = document.querySelector("main").getBoundingClientRect();
  const seen = (e) => { const r = e.getBoundingClientRect(); return r.bottom > main.top && r.top < main.bottom; };
  return {
    rows: all.length,
    painted: all.filter((e) => e.dataset.bowl === "painted").length,
    unpainted: all.filter((e) => seen(e) && e.dataset.bowl !== "painted").length,
  };
})()`;
type Count = { rows: number; painted: number; unpainted: number };

test("50 saved bowls paint only the rows near the screen", async ({ page }) => {
  await page.addInitScript(
    `localStorage.setItem(${JSON.stringify(STORAGE_KEYS.local.myBowls)}, ${JSON.stringify(JSON.stringify(FIFTY))})`,
  );
  await page.goto("/my");
  await expect(page.getByTestId("my-bowls")).toBeVisible();
  const count = () => page.evaluate<Count>(COUNT);
  for (const to of ["0", "0.5", "1", "0"]) {
    await page.evaluate(
      `(() => { const m = document.querySelector("main"); m.scrollTop = ${to} * (m.scrollHeight - m.clientHeight); })()`,
    );
    await expect.poll(async () => (await count()).unpainted).toBe(0);
    // The rows left behind go back to the vector bowl.
    await expect.poll(async () => (await count()).painted).toBeLessThan(ROWS / 2);
    const { rows, painted } = await count();
    expect(rows).toBe(ROWS);
    expect(painted).toBeGreaterThan(0);
    test.info().annotations.push({ type: "painted", description: `${to}: ${String(painted)}` });
  }
});
