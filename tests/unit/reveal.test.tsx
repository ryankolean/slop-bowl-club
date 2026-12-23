import { readFileSync } from "node:fs";
import { act } from "react";
import { createRoot, type Root } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { VECTOR_BOWL } from "../../src/art/geometry";
import { Reveal, type RevealExtraProps } from "../../src/components/Reveal";
import type { RevealProps } from "../../src/contracts/ui";
import type { Bowl } from "../../src/contracts/domain";
import { ARCHETYPES } from "../../src/data";
import { encode } from "../../src/lib/codec";
import { deriveBowl } from "../../src/lib/derive";
import { sauceRecipe } from "../../src/lib/fractions";
import { gsap } from "gsap";
import { finishAll } from "../../src/motion/registry";
import { getPlatform } from "../../src/platform";

const upload = vi.hoisted(() => vi.fn());
vi.mock("../../src/share/index.ts", () => ({
  schedulePreviewUpload: upload,
  getTurnstileToken: () => Promise.resolve(null),
}));

// Video export is feature-detected (T45); jsdom has no WebCodecs, so the probe is stubbed.
const video = vi.hoisted(() => ({ can: true }));
vi.mock("../../src/share/video/index.ts", () => ({
  canExportVideo: () => video.can,
  useCanExportVideo: () => video.can,
  exportVideo: () => Promise.reject(new Error("not in jsdom")),
}));

let root: Root | null = null;
let host: HTMLElement;

const archetype = ARCHETYPES.find((a) => a.slug === "gochujang-beef");
if (!archetype) throw new Error("missing archetype");
const bowl: Bowl = archetype.bowl;
const sauce = bowl.sauces[0] ?? [];
const derived = deriveBowl(bowl);
const code = encode(bowl);

type Props = RevealProps & RevealExtraProps;

function props(over: Partial<Props> = {}): Props {
  return {
    bowl: bowl,
    derived,
    code,
    servings: 1,
    source: "new",
    edited: false,
    saved: false,
    onServings: vi.fn(),
    onShare: vi.fn(),
    onSave: vi.fn(),
    onEdit: vi.fn(),
    onSurprise: vi.fn(),
    onStartOver: vi.fn(),
    onRemix: vi.fn(),
    ...over,
  };
}

function render(p: Props): Props {
  act(() => {
    root?.render(<Reveal {...p} />);
  });
  return p;
}

function q(testId: string): HTMLElement {
  const el = host.querySelector<HTMLElement>(`[data-testid="${testId}"]`);
  if (!el) throw new Error(`missing ${testId}`);
  return el;
}

const ids = (el: Element) =>
  [...el.querySelectorAll("button")].map((b) => b.getAttribute("data-testid"));

describe("reveal", () => {
  beforeEach(() => {
    host = document.createElement("div");
    document.body.append(host);
    root = createRoot(host);
    upload.mockClear();
    video.can = true;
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

  it("shows the bowl name as the heading and focuses it", () => {
    render(props());
    const name = q("reveal-name");
    expect(name.tagName).toBe("H1");
    expect(name.getAttribute("tabindex")).toBe("-1");
    expect(name.textContent).toContain(derived.name);
    expect(document.activeElement).toBe(name);
  });

  it("focuses the name without scrolling its container back to the top", () => {
    const focus = vi.spyOn(HTMLElement.prototype, "focus");
    render(props());
    expect(focus).toHaveBeenCalledWith({ preventScroll: true });
    expect(focus.mock.contexts[0]).toBe(q("reveal-name"));
  });

  it("groups the actions in three rows with Share image as the one primary", () => {
    render(props());
    const rows = [...host.querySelectorAll('[data-testid^="reveal-row-"]')];
    expect(rows.map((r) => r.getAttribute("data-testid"))).toEqual([
      "reveal-row-share",
      "reveal-row-keep",
      "reveal-row-bowl",
    ]);
    expect(ids(q("reveal-row-share"))).toEqual([
      "reveal-share-image",
      "reveal-share-link",
      "reveal-download",
      "reveal-save-video",
    ]);
    expect(ids(q("reveal-row-keep"))).toEqual(["reveal-save"]);
    expect(ids(q("reveal-row-bowl"))).toEqual([
      "reveal-edit",
      "reveal-surprise",
      "reveal-start-over",
    ]);
    const primaries = host.querySelectorAll('[data-primary="true"]');
    expect(primaries).toHaveLength(1);
    expect(primaries[0]?.getAttribute("data-testid")).toBe("reveal-share-image");
    expect(q("reveal-start-over").dataset["variant"]).toBe("link");
  });

  it("wires every action, live from the first frame", () => {
    const p = render(props());
    for (const id of ["reveal-share-image", "reveal-share-link", "reveal-download"]) {
      act(() => {
        q(id).click();
      });
    }
    expect(p.onShare).toHaveBeenCalledTimes(3);
    act(() => {
      q("reveal-save").click();
      q("reveal-edit").click();
      q("reveal-surprise").click();
      q("reveal-start-over").click();
    });
    expect(p.onSave).toHaveBeenCalledOnce();
    expect(p.onEdit).toHaveBeenCalledOnce();
    expect(p.onSurprise).toHaveBeenCalledOnce();
    expect(p.onStartOver).toHaveBeenCalledOnce();
  });

  it("names the share action when the caller asks", () => {
    const onShareAction = vi.fn();
    const p = render(props({ onShareAction }));
    act(() => {
      q("reveal-save-video").click();
      q("reveal-share-link").click();
    });
    expect(onShareAction.mock.calls).toEqual([["video"], ["link"]]);
    expect(p.onShare).not.toHaveBeenCalled();
  });

  it("hides Save video where the browser cannot encode one", () => {
    video.can = false;
    render(props());
    expect(ids(q("reveal-row-share"))).toEqual([
      "reveal-share-image",
      "reveal-share-link",
      "reveal-download",
    ]);
  });

  it("labels it Share video where video files can go to the share sheet", () => {
    render(props());
    expect(q("reveal-save-video").textContent).toBe("Save video");
    vi.spyOn(getPlatform().share, "canShareFiles").mockReturnValue(true);
    render(props({ servings: 2 }));
    expect(q("reveal-save-video").textContent).toBe("Share video");
  });

  it("adds Post to the Slop Feed to the keep row only when publishing exists", () => {
    const onPublish = vi.fn();
    render(props({ onPublish }));
    expect(ids(q("reveal-row-keep"))).toEqual(["reveal-save", "reveal-publish"]);
    act(() => {
      q("reveal-publish").click();
    });
    expect(onPublish).toHaveBeenCalledOnce();
  });

  it("shows a saved bowl as saved", () => {
    render(props({ saved: true }));
    expect(q("reveal-save").textContent).toBe("Saved to My bowls");
    expect(q("reveal-save").getAttribute("aria-disabled")).toBe("true");
  });

  it("makes Remix the primary on a shared bowl, with Share image secondary", () => {
    const p = render(props({ source: "shared" }));
    expect(q("reveal-eyebrow").textContent).toBe("Someone's slop bowl");
    expect(ids(q("reveal-row-remix"))).toEqual(["reveal-remix", "reveal-build-own"]);
    const primaries = host.querySelectorAll('[data-primary="true"]');
    expect(primaries).toHaveLength(1);
    expect(primaries[0]?.getAttribute("data-testid")).toBe("reveal-remix");
    expect(q("reveal-share-image").dataset["primary"]).toBe("false");
    act(() => {
      q("reveal-remix").click();
      q("reveal-build-own").click();
    });
    expect(p.onRemix).toHaveBeenCalledOnce();
    expect(p.onStartOver).toHaveBeenCalledOnce();
  });

  it("drops the shared variant once the bowl is edited or saved", () => {
    for (const over of [{ edited: true }, { saved: true }]) {
      render(props({ source: "shared", ...over }));
      expect(host.querySelector('[data-testid="reveal-eyebrow"]')).toBeNull();
      expect(host.querySelector('[data-testid="reveal-row-remix"]')).toBeNull();
      expect(q("reveal-share-image").dataset["primary"]).toBe("true");
    }
  });

  it("lists grams and sauce amounts scaled by servings", () => {
    render(props({ servings: 2 }));
    expect(q("recipe-line-beef-ground").textContent).toContain(
      `${(derived.grams.protein[0] ?? 0) * 2} g`,
    );
    expect(q("recipe-line-beef-ground").textContent).toContain("Ground beef");
    for (const line of sauceRecipe(sauce, 2)) {
      expect(q(`recipe-sauce-0-${line.id}`).textContent).toContain(line.display);
    }
    expect(q("recipe-sauce-0").textContent).toContain("Gochujang glaze");
    expect(q("macros-servings").textContent).toContain("2 servings");
    expect(q("grocery-title").textContent).toContain("2 servings");
  });

  it("passes servings changes up", () => {
    const p = render(props({ servings: 2 }));
    act(() => {
      q("servings-more").click();
    });
    expect(p.onServings).toHaveBeenCalledWith(3);
  });

  it("shows the diet badge and allergen tags, with the legend button when given", () => {
    render(props());
    expect(q("reveal-diet").textContent).toBe("Omni");
    for (const a of derived.allergens) expect(q(`reveal-allergen-${a}`)).toBeTruthy();
    expect(host.querySelector('[data-testid="reveal-legend"]')).toBeNull();
    const onOpenLegend = vi.fn();
    render(props({ onOpenLegend }));
    act(() => {
      q("reveal-legend").click();
    });
    expect(onOpenLegend).toHaveBeenCalledOnce();
  });

  it("schedules the link-preview upload once on mount", () => {
    render(props());
    render(props({ servings: 3 }));
    expect(upload).toHaveBeenCalledOnce();
    expect(upload).toHaveBeenCalledWith(code, bowl, derived);
  });

  it("slams the name with a sound through the toggle", () => {
    const play = vi.spyOn(getPlatform().audio, "play");
    render(props());
    expect(play).toHaveBeenCalledWith("slam");
  });

  it("types the name in and finishes on tap", () => {
    render(props());
    const chars = [...q("reveal-name").querySelectorAll<HTMLElement>("[data-char]")];
    expect(chars.length).toBe(derived.name.length);
    expect(chars.at(-1)?.style.opacity).toBe("0");
    act(() => {
      q("reveal").dispatchEvent(new PointerEvent("pointerdown", { bubbles: true }));
    });
    expect(chars.at(-1)?.style.opacity).toBe("1");
    expect(q("reveal-name").querySelector("[data-char]")?.closest('[aria-hidden="true"]')).not.toBe(
      null,
    );
  });

  it("opens with a held beat, a stepped wobble and 6 sparkles before the name types in", () => {
    render(props());
    const tl = gsap.globalTimeline.getChildren(false, false, true).at(-1);
    expect(tl).toBeDefined();
    tl?.pause();
    const art = q("reveal-art");
    const chars = [...q("reveal-name").querySelectorAll<HTMLElement>("[data-char]")];
    const sparkles = [...art.querySelectorAll<HTMLElement>("[data-reveal-sparkle]")];
    expect(sparkles).toHaveLength(6);
    const scale = () => Number(gsap.getProperty(art, "scale"));
    tl?.time(0.1);
    expect(scale()).toBe(1);
    expect(gsap.getProperty(art, "rotation")).toBe(0);
    let peak = 1;
    for (let t = 0.16; t < 0.45; t += 0.02) {
      tl?.time(t);
      peak = Math.max(peak, scale());
    }
    expect(peak).toBeCloseTo(1.04, 2);
    tl?.time(0.44);
    expect(chars[0]?.style.opacity).toBe("0");
    tl?.progress(1);
    expect(scale()).toBe(1);
    expect(gsap.getProperty(art, "rotation")).toBe(0);
    expect(sparkles.every((s) => Number(gsap.getProperty(s, "scale")) === 0)).toBe(true);
    expect(chars.every((c) => c.style.opacity === "1")).toBe(true);
  });

  it("sets the sparkles around the rim's ellipse, just outside the lip and inside the art", () => {
    render(props());
    const { cx, cy, rx, ry } = VECTOR_BOWL.rim;
    const sparkles = [...q("reveal-art").querySelectorAll<HTMLElement>("[data-reveal-sparkle]")];
    expect(sparkles).toHaveLength(6);
    for (const s of sparkles) {
      // Percentages of the art box, which the bowl's 1000 unit canvas fills.
      const x = parseFloat(s.style.getPropertyValue("--x")) * 10;
      const y = parseFloat(s.style.getPropertyValue("--y")) * 10;
      expect(Math.hypot((x - cx) / rx, (y - cy) / ry)).toBeGreaterThan(1);
      const d = Math.min(
        ...Array.from({ length: 720 }, (_, i) => {
          const a = (i * Math.PI) / 360;
          return Math.hypot(x - cx - rx * Math.cos(a), y - cy - ry * Math.sin(a));
        }),
      );
      expect(d).toBeGreaterThan(30);
      expect(d).toBeLessThan(60);
      // The star is about 45 units from its middle to its tip on the smallest bowl.
      for (const v of [x, y]) {
        expect(v).toBeGreaterThan(45);
        expect(v).toBeLessThan(955);
      }
    }
  });

  it("keeps the sparkles hidden and still under reduced motion", () => {
    document.documentElement.dataset["reducedMotion"] = "true";
    render(props());
    for (const s of q("reveal-art").querySelectorAll<HTMLElement>("[data-reveal-sparkle]")) {
      expect(s.style.transform).toBe("");
    }
  });

  it("registers its timeline so navigation can finish it", () => {
    render(props());
    act(() => {
      finishAll();
    });
    const chars = [...q("reveal-name").querySelectorAll<HTMLElement>("[data-char]")];
    expect(chars.every((c) => c.style.opacity === "1")).toBe(true);
  });

  it("shows the name at once under reduced motion", () => {
    document.documentElement.dataset["reducedMotion"] = "true";
    render(props());
    const chars = [...q("reveal-name").querySelectorAll<HTMLElement>("[data-char]")];
    expect(chars.every((c) => c.style.opacity === "" || c.style.opacity === "1")).toBe(true);
  });

  it("animates transform and opacity only", () => {
    render(props());
    for (const el of host.querySelectorAll<HTMLElement>("[style]")) {
      expect(el.style.width).toBe("");
      expect(el.style.height).toBe("");
      expect(el.style.top).toBe("");
    }
  });

  it("styles with tokens only: no raw hex or px values", () => {
    const css = readFileSync("src/components/Reveal/Reveal.module.css", "utf8");
    expect(css).not.toMatch(/#[0-9a-f]{3,8}\b/i);
    expect(css).not.toMatch(/\d+(\.\d+)?px/);
  });
});
