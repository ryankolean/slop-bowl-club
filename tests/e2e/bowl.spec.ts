import { expect, test, type Page } from "@playwright/test";
import { encode } from "../../src/lib/codec.ts";

// T24: the bowl fixtures (W18 popover and filtered wedge, F04 portions) at every width: they
// render, nothing scrolls sideways, the console stays clean, and the wedge popover works by tap and
// keyboard in a real browser.
function trackErrors(page: Page): string[] {
  const errors: string[] = [];
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  page.on("pageerror", (e) => errors.push(e.message));
  return errors;
}

async function openFixture(page: Page, id: string) {
  await page.goto(`/dev/fixture/${id}`);
  await expect(page.getByTestId("fixture-root")).toHaveAttribute("data-fixture-ready", "true");
}

const FIXTURES: { id: string; visible: string[] }[] = [
  { id: "w18", visible: ["bowl-stage", "popover-bowl", "bowl-popover-chicken-thigh"] },
  { id: "w18-filtered", visible: ["bowl-stage", "bowl-badge-edamame"] },
  { id: "f04", visible: ["bowl-portion-light", "bowl-portion-regular", "bowl-portion-extra"] },
];

for (const { id, visible } of FIXTURES) {
  for (const width of [375, 768, 1280]) {
    test(`${id} renders at ${width} wide with no sideways scroll or console errors`, async ({
      page,
    }) => {
      const errors = trackErrors(page);
      await page.setViewportSize({
        width,
        height: width === 1280 ? 800 : width === 768 ? 1024 : 812,
      });
      await openFixture(page, id);
      for (const t of visible) await expect(page.getByTestId(t)).toBeVisible();
      const overflow = await page.evaluate<number>(
        "document.documentElement.scrollWidth - document.documentElement.clientWidth",
      );
      expect(overflow).toBe(0);
      expect(errors).toEqual([]);
      // PR evidence only; not a visual baseline.
      await page.screenshot({ path: test.info().outputPath(`${id}-${String(width)}.png`) });
    });
  }
}

test("w18 popover changes the portion, which rescales the portion", async ({ page }) => {
  const errors = trackErrors(page);
  await openFixture(page, "w18");
  const popover = page.getByTestId("popover-bowl");
  await expect(popover.getByRole("radio", { name: "Extra" })).toHaveAttribute(
    "aria-checked",
    "true",
  );
  await popover.getByRole("radio", { name: "Light" }).click();
  const wedge = page.locator('[data-layer="wedge-0"]');
  await expect(wedge).toHaveAttribute("data-portion", "light");
  // The pose holds the turn and the Portion scale; GSAP may write it back as a matrix.
  const pose = wedge.locator('[data-part="pose"]');
  await expect
    .poll(async () => {
      const t = (await pose.getAttribute("transform")) ?? "";
      const scale = /scale\(([\d.]+)\)/.exec(t);
      if (scale) return Number(scale[1]);
      const m = /matrix\(([-\d.e]+)[ ,]+([-\d.e]+)/.exec(t);
      return m ? Math.round(Math.hypot(Number(m[1]), Number(m[2])) * 100) / 100 : null;
    })
    .toBe(0.7);
  await page.keyboard.press("Escape");
  await expect(popover).toBeHidden();
  await expect(wedge).toBeFocused();
  expect(errors).toEqual([]);
});

test("a wedge opens its popover by tap and by keyboard, and Esc gives focus back", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await openFixture(page, "w18-filtered");
  const wedge = page.getByRole("button", { name: "Edamame, regular, filtered out" });
  await page.getByTestId("bowl-badge-edamame").click();
  const popover = page.getByRole("dialog", { name: "Edamame" });
  await expect(popover).toBeVisible();
  await expect(page.getByTestId("bowl-popover-filtered")).toBeVisible();
  await page.keyboard.press("Escape");
  await expect(popover).toBeHidden();
  await expect(wedge).toBeFocused();

  await wedge.press("Enter");
  await expect(popover).toBeVisible();
  await page.getByTestId("bowl-popover-remove").click();
  await expect(page.locator('[data-item="edamame"]')).toHaveCount(0);
  expect(errors).toEqual([]);
});

const pick = (id: string) => ({ id, portion: "regular" as const });
/** One sauce of each way to carry an outline: a melted one, a mound and a thin one. */
const SAUCES = [
  [["s-tahini"], ["s-yogurt"]],
  [["s-soy"], ["s-tahini"]],
];

for (const sauces of SAUCES) {
  test(`${sauces.flat().join(" and ")} show focus and selection, and the popover opens beside each`, async ({
    page,
  }) => {
    // Reduced motion is where the popover once opened at the place of the part before it.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.setViewportSize({ width: 375, height: 812 });
    const bowl = {
      base: [pick("rice-jasmine")],
      protein: [pick("chicken-thigh"), pick("tofu")],
      veg: [pick("carrot"), pick("corn")],
      sauces,
    };
    await page.goto(`/s/${encode(bowl)}`);
    const strokes = (n: number) =>
      page.evaluate<{ stroke: string; opacity: string }[]>(
        `[...document.querySelectorAll('[data-layer="sauce-${String(n)}"] [data-look] path[class]')]
          .map((p) => ({ stroke: getComputedStyle(p).stroke, opacity: getComputedStyle(p).opacity }))`,
      );
    for (const n of [1, 0]) {
      const sauce = page.locator(`[data-layer="sauce-${String(n)}"]`);
      await expect(sauce).toBeVisible();
      for (const s of await strokes(n)) expect(s.stroke).toBe("none");
      await page.keyboard.press("Shift");
      await sauce.focus();
      const focused = await strokes(n);
      expect(focused.length).toBeGreaterThan(0);
      // --c-focus
      for (const s of focused) expect(s).toEqual({ stroke: "rgb(29, 95, 209)", opacity: "1" });
      await page.screenshot({
        path: test.info().outputPath(`sauce-${String(n)}-focused-375.png`),
      });

      await page.keyboard.press("Enter");
      const popover = page.getByTestId("popover-bowl");
      await expect(popover).toHaveAttribute("data-state", "open");
      // --c-accent
      for (const s of await strokes(n)) expect(s.stroke).toBe("rgb(184, 64, 26)");
      // Just below the sauce that is seen: one that stays elsewhere was placed by an old measure.
      const below = async () => {
        const seen = await sauce.locator("[data-look]").boundingBox();
        const box = await popover.boundingBox();
        if (!seen || !box) return "no box";
        // 8 px from the sauce, less the outline that selecting it has drawn since.
        const gap = Math.round(box.y - seen.y - seen.height);
        return gap >= 0 && gap <= 8 ? "below" : `${String(gap)} px below`;
      };
      await expect.poll(below, `sauce ${String(n)}`).toBe("below");
      await page.screenshot({
        path: test.info().outputPath(`sauce-${String(n)}-selected-375.png`),
      });
      await page.keyboard.press("Escape");
      await expect(popover).toHaveCount(0);
    }
  });
}
