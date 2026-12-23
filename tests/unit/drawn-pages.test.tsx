// T68: the sheets, panels, pages and icons wear the drawn look, as the builder's components do
// (drawn-components.test.tsx). The frame classes have no specificity, so a module can quietly
// clear the drawing: every framed selector is checked for that. That the class reaches the markup is
// checked only for the components rendered below, not for every one in the table.
import { globSync, readFileSync } from "node:fs";
import type { ReactNode } from "react";
import { renderToStaticMarkup } from "react-dom/server";
import { describe, expect, it } from "vitest";
import { AllergenIcon, type IconKind } from "../../src/components/AllergenTags";
import { PickPopover, SaucePopover } from "../../src/components/Bowl/BowlPopover";
import { FeedControls } from "../../src/components/Feed/FeedControls";
import { InstallCard } from "../../src/components/InstallCard";
import { MacroPanel } from "../../src/components/MacroPanel";
import { MyBowls } from "../../src/components/MyBowls";
import { OfflineBanner } from "../../src/components/OfflineBanner";
import { Cup } from "../../src/components/SauceStation/Cup";
import { MiniCup } from "../../src/components/SauceSummary/MiniCup";
import { Spoons } from "../../src/components/Spoons";
import { BuildSkeleton } from "../../src/components/SystemStates";
import { ALLERGENS } from "../../src/contracts/constants";

const noop = (): void => undefined;

function draw(node: ReactNode): HTMLElement {
  const host = document.createElement("div");
  host.innerHTML = renderToStaticMarkup(node);
  return host;
}

function q(host: HTMLElement, selector: string): Element {
  const el = host.querySelector(selector);
  if (!el) throw new Error(`missing ${selector}`);
  return el;
}

const id = (testId: string): string => `[data-testid="${testId}"]`;

/** A stylesheet's rules, without its comments. */
function rulesOf(file: string): { on: string[]; body: string }[] {
  const css = readFileSync(file, "utf8").replace(/\/\*[\s\S]*?\*\//g, "");
  return [...css.matchAll(/([^{}]+)\{([^{}]*)\}/g)].map((r) => ({
    on: (r[1] ?? "").split(",").map((s) => s.trim()),
    body: r[2] ?? "",
  }));
}

/** The only rings drawn inside, with their offsets: the header fills its height at the top of the
    screen, and the two tab rows sit at the edge of something that scrolls. */
const INSET_RINGS: Readonly<Record<string, string>> = {
  "src/components/Header/Header.module.css .icon:focus-visible, .logo:focus-visible":
    "calc(var(--s-1) * -0.5)",
  "src/components/SauceStation/SauceStation.module.css .tab:focus-visible":
    "calc(var(--s-1) * -0.5)",
  // Its 44 px target reaches 2 px above the 40 px row, so the ring starts 2 px further in.
  "src/components/StepTabs/StepTabs.module.css .tab:focus-visible": "calc(var(--s-1) * -1)",
};

/** Every module with a framed element, and the selectors of those elements. */
const FRAMED: Readonly<Record<string, readonly string[]>> = {
  "components/Sheet/Sheet": [".panel"],
  "components/Popover/Popover": [".panel"],
  "components/Bowl/Bowl": [".popButton"],
  "components/Toast/Toast": [".toast"],
  "components/OfflineBanner/OfflineBanner": [".box"],
  "components/SystemStates/SystemStates": [".row", ".card"],
  "components/InstallCard/InstallCard": [".card", ".add", ".num", ".gotIt"],
  "components/ShareSheet/ShareSheet": [".link", ".button"],
  "components/VideoProgress/VideoProgress": [".panel", ".button"],
  "components/Reveal/Reveal": [".diet", ".tag", ".action", ".barShare", ".block"],
  "components/MacroPanel/MacroPanel": [".panel", ".bar"],
  "components/GroceryList/GroceryList": [".list", ".copy"],
  "components/MyBowls/MyBowls": [".row", ".primary", ".ghost"],
  "components/Feed/Feed": [".chip", ".board", ".card", ".primary", ".secondary"],
  "components/Spoons/Spoons": [".spoons"],
  "components/Hero/Hero": [".skipButton"],
  "pages/Landing": [".action", ".bowl"],
  "pages/Published": [".diet", ".primary", ".secondary", ".list"],
  "pages/About": [".page .action"],
  "pages/Archetype": [".build", ".diet", ".pill", ".list"],
};

describe("drawn frames on the sheets, panels and pages", () => {
  it.each(Object.entries(FRAMED))("%s never clears its drawing", (file, selectors) => {
    const rules = rulesOf(`src/${file}.module.css`);
    for (const selector of selectors) {
      const own = rules.filter((r) => r.on.includes(selector));
      expect(own.length, selector).toBeGreaterThan(0);
      for (const { body } of own) {
        // The `border` shorthand resets border-image; `background` resets the clip.
        expect(body, selector).not.toMatch(/(^|[\s;])(border|background|border-radius):/);
      }
    }
  });

  it("keeps every focus ring 2 px wide and 2 px out, or inset where it would be clipped", () => {
    const inset: Record<string, string> = {};
    for (const file of globSync("src/**/*.module.css").sort()) {
      for (const { on, body } of rulesOf(file)) {
        const value = (name: string) =>
          new RegExp(`(?:^|[\\s;])${name}:\\s*([^;]+);`).exec(body)?.[1];
        const outline = value("outline");
        const offset = value("outline-offset");
        const where = `${file} ${on.join(", ")}`;
        if (outline !== undefined && outline !== "none") {
          expect(outline, where).toMatch(
            /^calc\(var\(--s-1\) \* 0\.5\) solid (var\(--c-focus\)|currentcolor)$/,
          );
          expect(offset, where).toBeDefined();
        }
        if (offset?.includes("* -")) inset[where] = offset;
        else if (offset !== undefined) expect(offset, where).toBe("calc(var(--s-1) * 0.5)");
      }
    }
    expect(inset).toEqual(INSET_RINGS);
  });

  it("frames the bowl popover's buttons", () => {
    const pick = draw(
      <PickPopover
        id="tofu"
        name="Tofu"
        portion="regular"
        grams={160}
        filtered={false}
        onPortion={noop}
        onSwap={noop}
        onRemove={noop}
      />,
    );
    const sauce = draw(
      <SaucePopover
        index={0}
        name="Spicy mayo"
        style="drizzle"
        components={["Mayo"]}
        onEdit={noop}
        onRemove={noop}
      />,
    );
    expect(q(pick, id("bowl-popover-swap")).classList.contains("frame-pill")).toBe(true);
    expect(q(pick, id("bowl-popover-remove")).classList.contains("frame-pill")).toBe(true);
    expect(q(sauce, id("bowl-popover-edit")).classList.contains("frame-pill")).toBe(true);
    expect(q(sauce, id("bowl-popover-remove")).classList.contains("frame-pill")).toBe(true);
  });

  it("frames the offline banner and the loading blocks", () => {
    const banner = draw(<OfflineBanner offline />);
    expect(q(banner, `${id("offline-banner")} > span`).classList.contains("frame-pill")).toBe(true);
    const host = draw(<BuildSkeleton />);
    expect(host.querySelectorAll(`${id("skeleton-row")}.frame-pill`)).toHaveLength(2);
    expect(host.querySelectorAll(`${id("skeleton-card")}.frame-card`)).toHaveLength(4);
  });

  it("frames the install card, the macros and the rating", () => {
    const install = draw(<InstallCard ios={false} onInstall={noop} onNotNow={noop} />);
    expect(q(install, id("install-card")).classList.contains("frame-card")).toBe(true);
    expect(q(install, id("install-card-add")).classList.contains("frame-pill")).toBe(true);
    const macros = draw(
      <MacroPanel macros={{ kcal: 600, protein: 40, carbs: 50, fat: 20, fiber: 5 }} servings={1} />,
    );
    expect(q(macros, id("macros")).classList.contains("frame-card")).toBe(true);
    expect(q(macros, id("macros-bar")).classList.contains("frame-track")).toBe(true);
    const spoons = draw(<Spoons mine={null} onRate={() => Promise.resolve(true)} />);
    expect(q(spoons, id("spoons")).classList.contains("frame-card")).toBe(true);
  });

  it("frames the empty My bowls button", () => {
    const host = draw(
      <MyBowls
        bowls={[]}
        brokenCodes={[]}
        onOpen={noop}
        onRemove={noop}
        onCopy={noop}
        onShare={noop}
        onBuild={noop}
      />,
    );
    expect(q(host, id("my-bowls-build")).classList.contains("frame-pill")).toBe(true);
  });

  it("marks the feed's sort with a brush stroke and its picked chips with a drawn check", () => {
    const host = draw(
      <FeedControls
        view={{ sort: "top", window: "week", family: undefined }}
        filterCount={0}
        onView={noop}
        onFilters={noop}
      />,
    );
    expect(host.querySelectorAll("svg[data-stroke]")).toHaveLength(1);
    expect(q(host, `${id("feed-sort-top")} svg[data-stroke]`)).not.toBeNull();
    const on = q(host, id("feed-window-week"));
    expect(on.classList.contains("frame-pill")).toBe(true);
    expect(on.querySelector(".frame-circle")).not.toBeNull();
    expect(q(host, id("feed-filters-open")).querySelector(".frame-circle")).toBeNull();
  });
});

describe("drawn icons", () => {
  const KINDS: readonly IconKind[] = [...ALLERGENS, "none"];

  it.each(KINDS)("%s is a 2 px line on the same 24 unit grid", (kind) => {
    const svg = q(draw(<AllergenIcon kind={kind} />), "svg");
    expect(svg.getAttribute("viewBox")).toBe("0 0 24 24");
    expect(svg.getAttribute("data-icon")).toBe(kind);
    expect(svg.getAttribute("fill")).toBe("none");
    expect(svg.getAttribute("stroke")).toBe("currentColor");
    expect(svg.getAttribute("stroke-width")).toBe("2");
  });

  it("draws every allergen differently", () => {
    const drawings = KINDS.map((kind) => q(draw(<AllergenIcon kind={kind} />), "svg").innerHTML);
    expect(new Set(drawings).size).toBe(KINDS.length);
  });

  it("keeps the cups' canvases, and shows the sauce's color only when there is one", () => {
    const cup = (color: string | null) => draw(<Cup color={color} />);
    expect(q(cup("#abc"), "svg").getAttribute("viewBox")).toBe("0 0 120 120");
    expect(q(cup("#abc"), "[data-cup-liquid]").getAttribute("style")).toContain("opacity:1");
    expect(q(cup(null), "[data-cup-liquid]").getAttribute("style")).toContain("opacity:0");
    expect(cup("#abc").querySelector("[data-cup-wave]")).not.toBeNull();
    const mini = (color: string | null) => draw(<MiniCup color={color} />);
    expect(q(mini("#abc"), "svg").getAttribute("viewBox")).toBe("0 0 40 48");
    expect(mini("#abc").innerHTML).toContain("fill:#abc");
    expect(mini(null).innerHTML).not.toContain("fill:");
  });
});
