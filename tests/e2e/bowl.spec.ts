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

/** Taps where a badge is. It takes no taps of its own, so a locator click would wait for it forever. */
async function tapBadge(page: Page, id: string): Promise<void> {
  const box = await page.getByTestId(`bowl-badge-${id}`).boundingBox();
  if (!box) throw new Error(`no badge on ${id}`);
  await page.mouse.click(box.x + box.width / 2, box.y + box.height / 2);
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
  await tapBadge(page, "edamame");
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

for (const [look, sauce] of Object.entries({
  squeezed: "s-ketchup",
  mound: "s-yogurt",
  blanket: "s-tahini",
  glaze: "s-honey-base",
  wet: "s-soy",
})) {
  test(`a filter badge stays on top of a ${look} sauce, works there and glides with its topping`, async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 375, height: 812 });
    const draft = {
      base: [pick("rice-jasmine")],
      protein: [pick("chicken-thigh"), pick("tofu")],
      veg: [pick("carrot"), pick("corn")],
      sauces: [[sauce], ["s-garlic", "s-lemon"]],
    };
    await page.addInitScript(
      ([bowl, filters]) => {
        sessionStorage.setItem("sbc:v1:draft", bowl ?? "");
        localStorage.setItem("sbc:v1:filters", filters ?? "");
      },
      [JSON.stringify(draft), JSON.stringify({ diet: "vegan", freeOf: ["soy"] })],
    );
    await page.goto("/build");
    for (const [id, name] of [
      ["chicken-thigh", "Chicken thigh"],
      ["tofu", "Tofu"],
    ] as const) {
      await expect(page.getByTestId(`bowl-badge-${id}`)).toBeVisible();
      await tapBadge(page, id);
      await expect(page.getByRole("dialog", { name })).toBeVisible();
      await page.keyboard.press("Escape");
      await expect(page.getByTestId("popover-bowl")).toHaveCount(0);
    }

    // Removing one sets the others gliding: every frame, a badge is where its topping is.
    const strays = page.evaluate<{ frames: number; moved: number; apart: number }>(
      `new Promise((done) => {
        const seen = { frames: 0, moved: 0, apart: 0 };
        let last = "";
        const look = () => {
          for (const b of document.querySelectorAll("[data-badge]")) {
            const layer = document.querySelector('[data-key="' + b.dataset.badge + '"]');
            const spot = layer?.querySelector('[data-part="spot"]')?.getAttribute("transform");
            if (spot && (b.getAttribute("transform") !== spot || b.style.opacity !== layer.style.opacity)) seen.apart++;
            if (b.dataset.badge === "protein:tofu") { if (last && last !== spot) seen.moved++; last = spot; }
          }
          if (++seen.frames < 60) requestAnimationFrame(look); else done(seen);
        };
        requestAnimationFrame(look);
      })`,
    );
    await tapBadge(page, "chicken-thigh");
    await page.getByTestId("bowl-popover-remove").click();
    const { moved, apart } = await strays;
    // Seen on the way, not only at the end. No higher: a slow machine draws few frames in 0.3 s.
    expect(moved, "frames the glide moved").toBeGreaterThan(1);
    expect(apart, "frames a badge was off its topping").toBe(0);
    await expect(page.getByTestId("bowl-badge-chicken-thigh")).toHaveCount(0);
    expect(errors).toEqual([]);
  });
}

// T74: the sauce rides with the topping it lies on, frame by frame, and ends as the still bowl draws it.
for (const [look, sauce] of Object.entries({
  squeezed: "s-ketchup",
  mound: "s-yogurt",
  blanket: "s-tahini",
  glaze: "s-honey-base",
  wet: "s-soy",
})) {
  test(`a ${look} sauce moves in the same frames as its topping and leaves nothing behind`, async ({
    page,
  }) => {
    const errors = trackErrors(page);
    await page.setViewportSize({ width: 375, height: 812 });
    const draft = {
      base: [pick("rice-jasmine")],
      protein: [pick("chicken-thigh"), pick("tofu")],
      veg: [pick("carrot"), pick("corn")],
      sauces: [[sauce]],
    };
    await page.addInitScript(
      ([bowl, filters]) => {
        sessionStorage.setItem("sbc:v1:draft", bowl ?? "");
        localStorage.setItem("sbc:v1:filters", filters ?? "");
      },
      [JSON.stringify(draft), JSON.stringify({ diet: "vegan", freeOf: ["soy"] })],
    );
    await page.goto("/build");
    await expect(page.getByTestId("bowl-badge-chicken-thigh")).toBeVisible();
    // Attributes sorted: React adds one that is new to an element at its end.
    const drawn = () =>
      page.evaluate<string>(
        `(function write(e) {
          const own = [...e.attributes].map((a) => a.name + "='" + a.value + "'").sort().join(" ");
          return "<" + e.tagName + " " + own + ">" + [...e.children].map(write).join("");
        })(document.querySelector('[data-layer="sauce-0"] [data-look]'))`,
      );
    const seen = page.evaluate<{ sauce: number; topping: number; poured: number; last: number[] }>(
      `new Promise((done) => {
        const at = { sauce: "", topping: "" };
        const out = { sauce: 0, topping: 0, poured: 0, last: [0, 0] };
        let frame = 0;
        const look = () => {
          const now = {
            sauce: document.querySelector('[data-layer="sauce-0"] [data-look]')?.getAttribute("transform") ?? "",
            topping: document.querySelector('[data-key="protein:tofu"] [data-part="spot"]')?.getAttribute("transform") ?? "",
          };
          ["sauce", "topping"].forEach((k, i) => {
            if (at[k] && at[k] !== now[k]) { out[k]++; out.last[i] = frame; }
            at[k] = now[k];
          });
          if (document.querySelector("[data-pour]")) out.poured++;
          if (++frame < 90) requestAnimationFrame(look); else done(out);
        };
        requestAnimationFrame(look);
      })`,
    );
    await tapBadge(page, "chicken-thigh");
    await page.getByTestId("bowl-popover-remove").click();
    const { sauce: moved, topping, poured, last } = await seen;
    // Seen on the way, not only at the end. No higher: a slow machine draws few frames in 0.3 s.
    expect(topping, "frames the topping moved").toBeGreaterThan(1);
    expect(Math.abs(moved - topping), "they move in the same frames").toBeLessThanOrEqual(1);
    expect(Math.abs((last[0] ?? 0) - (last[1] ?? 0)), "they stop together").toBeLessThanOrEqual(1);
    expect(poured, "it is not poured again").toBe(0);

    const settled = await drawn();
    expect(settled).not.toMatch(/style=|mask=|data-pour/);
    // The same bowl drawn afresh, with no motion behind it.
    await page.emulateMedia({ reducedMotion: "reduce" });
    await page.addInitScript(
      (bowl) => {
        sessionStorage.setItem("sbc:v1:draft", bowl);
      },
      JSON.stringify({ ...draft, protein: [pick("tofu")] }),
    );
    await page.reload();
    await expect(page.locator('[data-layer="sauce-0"] [data-look]')).toBeVisible();
    await expect.poll(drawn).toBe(settled);
    expect(errors).toEqual([]);
  });
}

test("a filter badge stays on its topping in every frame of a pour on it", async ({ page }) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 375, height: 812 });
  await page.addInitScript(
    ([bowl, filters]) => {
      sessionStorage.setItem("sbc:v1:draft", bowl ?? "");
      localStorage.setItem("sbc:v1:filters", filters ?? "");
    },
    [
      JSON.stringify({
        base: [pick("rice-jasmine")],
        protein: [pick("tofu")],
        veg: [],
        sauces: [],
      }),
      JSON.stringify({ diet: "all", freeOf: ["soy"] }),
    ],
  );
  await page.goto("/build");
  await expect(page.getByTestId("bowl-badge-tofu")).toBeVisible();
  await page.getByRole("tab", { name: /sauce/i }).click();
  await page.getByTestId("sauce-pad-open").click();
  await page.getByTestId("sauce-chip-s-kewpie").click();
  const seen = page.evaluate<{ poured: number; apart: number }>(
    `new Promise((done) => {
      const out = { poured: 0, apart: 0 };
      const look = () => {
        const on = document.querySelector('[data-layer="sauce-0"] [data-pour]');
        if (!on && out.poured) return done(out);
        if (on) {
          out.poured++;
          const badge = document.querySelector('[data-badge="protein:tofu"]');
          const spot = document.querySelector('[data-key="protein:tofu"] [data-part="spot"]');
          const [a, b] = [badge, spot].map((e) => e.getBoundingClientRect());
          if (badge.getAttribute("transform") !== spot.getAttribute("transform")) out.apart++;
          if (a.x + a.width / 2 < b.x || a.x + a.width / 2 > b.right) out.apart++;
        }
        requestAnimationFrame(look);
      };
      requestAnimationFrame(look);
    })`,
  );
  await page.getByTestId("sauce-commit").click();
  const { poured, apart } = await seen;
  // Seen while it runs. No higher: a slow machine draws few frames of a 0.6 s pour.
  expect(poured, "frames of the pour").toBeGreaterThan(1);
  expect(apart, "frames the badge was off its topping").toBe(0);
  expect(errors).toEqual([]);
});

test("a tap on a badge in the collapsed bowl expands it, as a tap anywhere there does (F02)", async ({
  page,
}) => {
  const errors = trackErrors(page);
  await page.setViewportSize({ width: 375, height: 812 });
  const draft = {
    base: [pick("rice-jasmine")],
    protein: [pick("tofu")],
    veg: [pick("corn")],
    sauces: [["s-tahini"]],
  };
  await page.addInitScript(
    ([bowl, filters]) => {
      sessionStorage.setItem("sbc:v1:draft", bowl ?? "");
      localStorage.setItem("sbc:v1:filters", filters ?? "");
    },
    [JSON.stringify(draft), JSON.stringify({ diet: "all", freeOf: ["soy"] })],
  );
  await page.goto("/build");
  const zone = page.getByTestId("bowl");
  await expect(page.getByTestId("bowl-badge-tofu")).toBeVisible();
  await page.evaluate(`document.querySelector('[data-testid="grid"]').scrollTo(0, 200)`);
  await expect(zone).toHaveAttribute("data-zone", "scrolled");
  // The badge is where the tap goes only once the bowl has stopped shrinking.
  let last = "";
  await expect
    .poll(async () => {
      const now = JSON.stringify(await page.getByTestId("bowl-badge-tofu").boundingBox());
      const still = now === last;
      last = now;
      return still;
    })
    .toBe(true);
  await tapBadge(page, "tofu");
  await expect(zone).toHaveAttribute("data-zone", "picked");
  await expect(page.getByTestId("popover-bowl")).toHaveCount(0);
  expect(errors).toEqual([]);
});
