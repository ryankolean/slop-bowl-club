import { readFileSync } from "node:fs";
import { gsap } from "gsap";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { IngredientCard, cardGrams } from "../../src/components/IngredientCard";
import type { Bowl, Ingredient, Pick } from "../../src/contracts/domain";
import type { IngredientCardProps } from "../../src/contracts/ui";
import { ingredientById } from "../../src/data";
import { getPlatform } from "../../src/platform";
import type { Rejection } from "../../src/state/types";

let root: Root | null = null;
let host: HTMLElement;

function item(id: string): Ingredient {
  const i = ingredientById(id);
  if (!i) throw new Error(`no ${id}`);
  return i;
}

type Props = Partial<IngredientCardProps> & { ingredient: Ingredient };

function render(p: Props): IngredientCardProps {
  const props: IngredientCardProps = {
    pick: null,
    grams: 160,
    filtered: false,
    rejection: null,
    onToggle: vi.fn(),
    onPortion: vi.fn(),
    ...p,
  };
  act(() => {
    root?.render(<IngredientCard {...props} />);
  });
  return props;
}

function q(testId: string): HTMLElement {
  const el = host.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  if (!el) throw new Error(`missing ${testId}`);
  return el;
}

const pick = (id: string, portion: Pick["portion"] = "regular"): Pick => ({ id, portion });
const reject = (at: number): Rejection => ({
  target: { kind: "step", step: "veg" },
  reason: "full",
  at,
});

describe("ingredient card", () => {
  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    document.body.innerHTML = "";
    delete document.documentElement.dataset["reducedMotion"];
    vi.restoreAllMocks();
  });

  it("shows the name, grams, kcal and protein it would get, and its allergen tags", () => {
    render({ ingredient: item("tofu"), grams: 160 });
    const body = q("card-tofu-body");
    expect(body.getAttribute("aria-pressed")).toBe("false");
    expect(q("card-tofu-name").textContent).toBe("Tofu");
    // Tofu per 100 g: 144 kcal, 17.3 g protein (USDA). 160 g -> 230 kcal, P28.
    const tofu = item("tofu");
    const kcal = Math.round((tofu.per100g.kcal * 160) / 100);
    const protein = Math.round((tofu.per100g.protein * 160) / 100);
    expect(q("card-tofu-macros").textContent).toBe(`160 g · ${kcal} kcal · P${protein}`);
    expect(q("card-tofu").dataset["state"]).toBe("default");
    expect(q("card-tofu-row").querySelector('[data-allergen="soy"]')).not.toBeNull();
  });

  it("keeps the decorative tags out of the tab order and names allergens in the body", () => {
    render({ ingredient: item("tofu") });
    const tags = q("card-tofu-tags");
    expect(tags.getAttribute("aria-hidden")).toBe("true");
    expect(tags.querySelectorAll("button")).toHaveLength(0);
    expect(q("card-tofu-body").textContent).toContain("Contains soy");
  });

  it("says No major allergens in the body for an item without any", () => {
    render({ ingredient: item("rice-jasmine") });
    expect(q("card-rice-jasmine-body").textContent).toContain("No major allergens");
  });

  it("toggles from the body and reports hover", () => {
    const props = render({ ingredient: item("tofu"), onHover: vi.fn() });
    act(() => {
      q("card-tofu-body").click();
    });
    expect(props.onToggle).toHaveBeenCalledWith("tofu");
    act(() => {
      q("card-tofu").dispatchEvent(new MouseEvent("mouseover", { bubbles: true }));
    });
    expect(props.onHover).toHaveBeenCalledWith("tofu");
    act(() => {
      q("card-tofu").dispatchEvent(
        new MouseEvent("mouseout", { bubbles: true, relatedTarget: document.body }),
      );
    });
    expect(props.onHover).toHaveBeenLastCalledWith(null);
  });

  it("shows the check and the portion control when selected", () => {
    render({ ingredient: item("tofu"), pick: pick("tofu", "extra") });
    expect(q("card-tofu").dataset["state"]).toBe("selected");
    expect(q("card-tofu-body").getAttribute("aria-pressed")).toBe("true");
    expect(q("card-tofu-check")).toBeTruthy();
    const portion = q("card-tofu-portion");
    expect(portion.hasAttribute("inert")).toBe(false);
    expect(q("card-portion-extra").getAttribute("aria-checked")).toBe("true");
    expect(q("card-tofu-tags").closest("[inert]")).not.toBeNull();
  });

  it("reserves the portion row while unselected, so selection never changes the card's slots", () => {
    const props = render({ ingredient: item("tofu") });
    const row = q("card-tofu-row");
    const before = [...row.children].map((c) => c.getAttribute("data-testid"));
    expect(before).toEqual(["card-tofu-tags", "card-tofu-portion"]);
    expect(q("card-tofu-portion").hasAttribute("inert")).toBe(true);
    render({ ...props, pick: pick("tofu") });
    expect([...q("card-tofu-row").children].map((c) => c.getAttribute("data-testid"))).toEqual(
      before,
    );
    expect(q("card-tofu-row")).toBe(row);
  });

  it("sets the portion from a segment and never deselects", () => {
    const props = render({ ingredient: item("tofu"), pick: pick("tofu") });
    act(() => {
      q("card-portion-light").click();
    });
    expect(props.onPortion).toHaveBeenCalledWith("tofu", "light");
    expect(props.onToggle).not.toHaveBeenCalled();
  });

  it("names the portion group after the ingredient", () => {
    render({ ingredient: item("chicken-thigh"), pick: pick("chicken-thigh") });
    expect(
      q("card-chicken-thigh-portion")
        .querySelector('[role="radiogroup"]')
        ?.getAttribute("aria-label"),
    ).toBe("Portion for Chicken thigh");
  });

  it("marks a filtered item in the bowl with the reason", () => {
    render({ ingredient: item("edamame"), pick: pick("edamame"), filtered: true });
    expect(q("card-edamame").dataset["state"]).toBe("filtered");
    expect(q("card-edamame-reason").textContent).toBe("Contains soy (filtered)");
    expect(q("card-edamame-flag")).toBeTruthy();
  });

  it("blames the diet filter when a filtered item has no allergens", () => {
    render({ ingredient: item("chicken-thigh"), pick: pick("chicken-thigh"), filtered: true });
    expect(q("card-chicken-thigh-reason").textContent).toBe("Not in your diet filter");
  });

  it("shows a skeleton while the art loads, then the photo", () => {
    render({ ingredient: item("tofu") });
    const card = q("card-tofu");
    expect(card.dataset["art"]).toBe("loading");
    const img = q("card-tofu-img");
    expect(img.getAttribute("alt")).toBe("");
    expect(img.getAttribute("loading")).toBe("lazy");
    act(() => {
      img.dispatchEvent(new Event("load"));
    });
    expect(card.dataset["art"]).toBe("ready");
  });

  it("keeps the name and shows the dominant color when the art fails", () => {
    render({ ingredient: item("tofu") });
    act(() => {
      q("card-tofu-img").dispatchEvent(new Event("error"));
    });
    expect(q("card-tofu").dataset["art"]).toBe("failed");
    expect(host.querySelector('[data-testid="card-tofu-img"]')).toBeNull();
    expect(q("card-tofu-name").textContent).toBe("Tofu");
  });

  it("treats an item with no art entry as failed art", () => {
    render({ ingredient: { ...item("tofu"), id: "no-art-yet" } });
    expect(q("card-no-art-yet").dataset["art"]).toBe("failed");
  });

  it("shakes only the card whose tap was rejected", () => {
    const shake = vi.spyOn(gsap, "fromTo");
    const props = render({ ingredient: item("corn") });
    render({ ...props, rejection: reject(1) });
    expect(shake).not.toHaveBeenCalledWith(q("card-corn"), expect.anything(), expect.anything());
    act(() => {
      q("card-corn-body").click();
    });
    render({ ...props, rejection: reject(2) });
    expect(shake).toHaveBeenCalledWith(q("card-corn"), expect.anything(), expect.anything());
    expect(q("card-corn").dataset["shake"]).toBe("2");
  });

  it("skips the shake under reduced motion", () => {
    document.documentElement.dataset["reducedMotion"] = "true";
    const shake = vi.spyOn(gsap, "fromTo");
    const props = render({ ingredient: item("corn") });
    act(() => {
      q("card-corn-body").click();
    });
    render({ ...props, rejection: reject(3) });
    expect(shake).not.toHaveBeenCalledWith(q("card-corn"), expect.anything(), expect.anything());
  });

  it("plays the pick sound once when its own tap is accepted", () => {
    const audio = getPlatform().audio;
    vi.spyOn(audio, "muted").mockReturnValue(false);
    const play = vi.spyOn(audio, "play").mockImplementation(() => undefined);
    const props = render({ ingredient: item("tofu") });
    // Selected without a tap (a load or Surprise me): quiet.
    render({ ...props, pick: pick("tofu") });
    render({ ...props, pick: null });
    expect(play).not.toHaveBeenCalled();
    act(() => {
      q("card-tofu-body").click();
    });
    render({ ...props, pick: pick("tofu") });
    expect(play).toHaveBeenCalledTimes(1);
    expect(play).toHaveBeenCalledWith("thud");
  });
});

describe("drawn card", () => {
  const css = readFileSync("src/components/IngredientCard/IngredientCard.module.css", "utf8");
  /** The declarations of the first rule with exactly this selector. */
  const rule = (selector: string): string => {
    const at = css.indexOf(`\n${selector} {`);
    if (at < 0) throw new Error(`no rule ${selector}`);
    return css.slice(css.indexOf("{", at) + 1, css.indexOf("}", at));
  };

  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
  });

  afterEach(() => {
    act(() => {
      root?.unmount();
    });
    root = null;
    document.body.innerHTML = "";
  });

  it("shows the whole food in a 4:3 area on the card's own paper, with no linen", () => {
    render({ ingredient: item("tofu") });
    expect(rule(".art")).toMatch(/aspect-ratio: 4 \/ 3;/);
    expect(rule(".art")).not.toMatch(/background/);
    expect(rule(".img")).toMatch(/object-fit: contain;/);
    expect(q("card-tofu").innerHTML).not.toMatch(/linen|background-image/);
  });

  it("draws the card frame, varied by the card's place in the grid", () => {
    render({ ingredient: item("tofu") });
    const card = q("card-tofu");
    expect(card.classList.contains("frame-slot")).toBe(true);
    expect(card.firstElementChild?.classList.contains("frame-card")).toBe(true);
  });

  it("gives a selected card the selected frame and a drawn check badge", () => {
    render({ ingredient: item("tofu"), pick: pick("tofu") });
    expect(q("card-tofu-check").classList.contains("frame-circle")).toBe(true);
    expect(rule('.card[data-state="selected"] .surface')).toContain(
      "border-image-source: var(--frame-card-selected);",
    );
    expect(rule('.card[data-state="filtered"] .surface')).toContain(
      "border-image-source: var(--frame-card-error);",
    );
    expect(css).not.toMatch(/box-shadow/);
  });

  it("keeps the crisp 2 px blue focus ring outside the frame", () => {
    const ring = rule(".surface:has(.body:focus-visible)");
    expect(ring).toContain("outline: calc(var(--s-1) * 0.5) solid var(--c-focus);");
    expect(ring).toContain("outline-offset: calc(var(--s-1) * 0.5);");
  });
});

describe("card grams", () => {
  const bowl: Bowl = {
    base: [pick("rice-jasmine", "extra")],
    protein: [],
    veg: [],
    sauces: [],
  };

  it("gives a picked item its own grams for its portion", () => {
    expect(cardGrams(bowl, "base", "rice-jasmine")).toBe(225);
  });

  it("gives an unpicked item the grams it would get if added at Regular", () => {
    // Two bases at 75 g each, the existing one stays Extra.
    expect(cardGrams(bowl, "base", "quinoa")).toBe(75);
    expect(cardGrams(bowl, "protein", "tofu")).toBe(160);
  });
});
