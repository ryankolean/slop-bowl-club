import { expect, test, type Page } from "@playwright/test";
import type { Bowl, Filters, Step } from "../../src/contracts/domain.ts";
import { INGREDIENTS, componentById, ingredientById } from "../../src/data/index.ts";
import { itemAllowed } from "../../src/lib/filters.ts";
import { validateBowl } from "../../src/lib/rules.ts";
import { surpriseBowl } from "../../src/lib/surprise.ts";
import { tapCard } from "./support/cards.ts";

// T30d, Review Focus 4: filters that empty a step or conflict with the bowl, on the real `/build`
// page (spec, Diet and allergens). The strictest filters ("Free of" sesame, soy and gluten with
// Vegan) leave every step with only allowed cards, an item already in the bowl that the new filter
// excludes keeps its wedge with the conflict warning, and Surprise me with no archetype fitting
// still builds a valid bowl from the filtered catalog. Strings in evaluate, since the e2e tsconfig
// has no DOM lib.
const STRICT: Filters = { diet: "vegan", freeOf: ["sesame", "soy", "gluten"] };
const CARD_STEPS = ["base", "protein", "veg"] as const satisfies readonly Step[];

function watch(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

const tab = (page: Page, step: string) => page.getByTestId(`tab-${step}`);

async function goStep(page: Page, step: string): Promise<void> {
  await tab(page, step).click();
  await expect(tab(page, step)).toHaveAttribute("aria-selected", "true");
}

async function pick(page: Page, id: string): Promise<void> {
  await tapCard(page, id);
  await expect(page.getByTestId(`card-${id}-body`)).toHaveAttribute("aria-pressed", "true");
}

/** Sets the filters the way a phone user does: the step row's Filters button, then the sheet. */
async function chooseFilters(page: Page, f: Filters): Promise<void> {
  await page.getByTestId("filterbar-open").click();
  await expect(page.getByTestId("sheet-filters")).toBeVisible();
  await page.getByTestId(`filters-diet-${f.diet}`).click();
  for (const a of f.freeOf) await page.getByTestId(`filters-free-${a}`).click();
  await expect(page.getByTestId("filterbar-count")).toHaveText(
    String((f.diet === "all" ? 0 : 1) + f.freeOf.length),
  );
}

async function closeFilters(page: Page): Promise<void> {
  await page.getByTestId("filters-show").click();
  await expect(page.getByTestId("sheet-filters")).toHaveCount(0);
}

/** The ids of the cards on the current step, in order. */
async function cardIds(page: Page): Promise<string[]> {
  const bodies = await page
    .getByTestId("grid")
    .locator('[data-testid^="card-"][data-testid$="-body"]')
    .all();
  const ids = await Promise.all(bodies.map((b) => b.getAttribute("data-testid")));
  return ids.map((t) => (t ?? "").replace(/^card-/, "").replace(/-body$/, ""));
}

const allowedOn = (step: Step, f: Filters) =>
  INGREDIENTS.filter((i) => i.step === step && !i.retired && itemAllowed(i, f)).map((i) => i.id);

test("the strictest filters leave every step with only its allowed cards, and Clear brings them back", async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto("/build");
  await expect(page.getByTestId("grid")).toBeVisible();
  await chooseFilters(page, STRICT);
  await closeFilters(page);

  for (const step of CARD_STEPS) {
    await goStep(page, step);
    const want = allowedOn(step, STRICT);
    // The catalog keeps at least one option on every step under these filters, so the step shows
    // its cards and never the empty state.
    expect(want.length, `${step} keeps an option`).toBeGreaterThan(0);
    // Polled until the step's grid has rendered, so the empty-state check below reads it too.
    await expect
      .poll(async () => (await cardIds(page)).toSorted(), { message: `${step} cards` })
      .toEqual(want.toSorted());
    await expect(page.getByTestId("filters-empty")).toHaveCount(0);
  }

  // Clear all in the sheet brings every card back, on every step.
  await page.getByTestId("filterbar-open").click();
  await page.getByTestId("filters-clear").click();
  await expect(page.getByTestId("filterbar-count")).toHaveText("0");
  await closeFilters(page);
  for (const step of CARD_STEPS) {
    await goStep(page, step);
    const all = INGREDIENTS.filter((i) => i.step === step && !i.retired).map((i) => i.id);
    await expect
      .poll(async () => (await cardIds(page)).toSorted(), { message: `${step} cards` })
      .toEqual(all.toSorted());
  }
  expect(errors).toEqual([]);
});

test("an item already in the bowl that a new filter excludes keeps its wedge with the warning", async ({
  page,
}) => {
  const errors = watch(page);
  await page.goto("/build");
  await pick(page, "rice-jasmine");
  await goStep(page, "protein");
  await pick(page, "chicken-thigh");
  await pick(page, "tofu");

  await chooseFilters(page, STRICT);
  // The sheet's allergen row warns about each one, with the reason.
  await expect(page.getByTestId("filters-conflict-chicken-thigh")).toBeVisible();
  await expect(page.getByTestId("filters-conflict-tofu")).toContainText(/soy/i);
  await closeFilters(page);

  // Both stay in the bowl: each wedge is flagged and carries the warning badge; jasmine rice is clean.
  const wedge = (id: string) => page.locator(`[data-testid="bowl-svg"] [data-item="${id}"]`);
  for (const id of ["chicken-thigh", "tofu"]) {
    await expect(wedge(id)).toHaveCount(1);
    await expect(wedge(id)).toHaveAttribute("data-filtered", "true");
    await expect(wedge(id)).toHaveAttribute("aria-label", /filtered out/);
    await expect(page.getByTestId(`bowl-badge-${id}`)).toBeVisible();
  }
  await expect(wedge("rice-jasmine")).toHaveAttribute("data-filtered", "false");
  await expect(page.getByTestId("bowl-badge-rice-jasmine")).toHaveCount(0);

  // Their cards stay on the step, selected, though the filters hide every other excluded card.
  for (const id of ["chicken-thigh", "tofu"]) {
    await expect(page.getByTestId(`card-${id}-body`)).toHaveAttribute("aria-pressed", "true");
  }
  await expect(page.getByTestId("card-tempeh-body")).toHaveCount(0);

  // The one-tap remove takes the wedge out and its warning with it.
  await page.getByTestId("filterbar-open").click();
  await page.getByTestId("filters-conflict-remove-chicken-thigh").click();
  await expect(page.getByTestId("filters-conflict-chicken-thigh")).toHaveCount(0);
  await closeFilters(page);
  await expect(wedge("chicken-thigh")).toHaveCount(0);
  await expect(page.getByTestId("bowl-badge-chicken-thigh")).toHaveCount(0);
  await expect(page.getByTestId("bowl-badge-tofu")).toBeVisible();
  expect(errors).toEqual([]);
});

const START: Bowl = {
  base: [{ id: "quinoa", portion: "regular" }],
  protein: [{ id: "lentils", portion: "regular" }],
  veg: [{ id: "avocado", portion: "regular" }],
  sauces: [["s-salsa-verde", "s-lime"]],
};

/** Every pick and sauce component in `bowl` that `f` excludes. */
function excluded(bowl: Bowl, f: Filters): string[] {
  const ids = [
    ...[...bowl.base, ...bowl.protein, ...bowl.veg].map((p) => ingredientById(p.id)),
    ...bowl.sauces.flat().map((id) => componentById(id)),
  ];
  return ids.filter((i) => !i || !itemAllowed(i, f)).map((i) => i?.id ?? "unknown");
}

test("Surprise me with no archetype fitting builds a valid bowl from the filtered catalog", async ({
  page,
}) => {
  // The precondition: no archetype fits these filters, so Surprise me falls back to a random bowl.
  for (let i = 0; i < 20; i++) {
    expect(surpriseBowl(STRICT, Math.random).archetype).toBeNull();
  }
  expect(excluded(START, STRICT)).toEqual([]);

  const errors = watch(page);
  await page.addInitScript(
    ([filters, draft]) => {
      localStorage.setItem("sbc:v1:filters", filters);
      // Only on the first load: later loads keep whatever the page wrote.
      if (!sessionStorage.getItem("sbc:v1:draft")) sessionStorage.setItem("sbc:v1:draft", draft);
    },
    [JSON.stringify(STRICT), JSON.stringify(START)] as const,
  );
  await page.goto("/build");
  await expect(page.getByTestId("filterbar-count")).toHaveText("4");
  await goStep(page, "sauce");
  await page.getByTestId("actionbar-next").click();
  await expect(page.getByTestId("reveal")).toBeVisible();

  const seen = new Set<string>();
  // Each surprise remounts the Reveal, so the old one is marked and the next one is the unmarked one;
  // a surprise that happens to repeat the bowl still counts as a new Reveal.
  const fresh = page.locator('[data-testid="reveal"]:not([data-old])');
  const draft = async () =>
    JSON.parse(
      await page.evaluate<string>("sessionStorage.getItem('sbc:v1:draft') || 'null'"),
    ) as Bowl | null;
  // The draft is in step with the Reveal on screen when every pick in it has its recipe line there.
  const inStep = async () => {
    const b = await draft();
    if (!b) return false;
    const ids = [...b.base, ...b.protein, ...b.veg].map((p) => p.id);
    const counts = await Promise.all(
      ids.map((id) => fresh.locator(`[data-testid="recipe-line-${id}"]`).count()),
    );
    return counts.every((n) => n > 0);
  };
  for (let i = 0; i < 5; i++) {
    await page.evaluate("document.querySelector('[data-testid=\"reveal\"]').dataset.old = '1'");
    await page.getByTestId("reveal-surprise").click();
    await expect(fresh).toBeVisible();
    await expect(fresh.getByTestId("reveal-name")).not.toBeEmpty();
    await expect.poll(inStep).toBe(true);
    const bowl = await draft();
    if (!bowl) throw new Error("no draft after a surprise");
    expect(validateBowl(bowl), "the surprise bowl meets every rule").toEqual([]);
    expect(excluded(bowl, STRICT), "nothing the filters exclude").toEqual([]);
    seen.add(JSON.stringify(bowl));
    // No warnings: the surprise never conflicts with the filters.
    await expect(page.locator('[data-testid^="bowl-badge-"]')).toHaveCount(0);
  }
  expect(seen.size, "a random bowl each time").toBeGreaterThan(1);
  expect(errors).toEqual([]);
});
