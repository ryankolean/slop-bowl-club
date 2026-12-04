// The Reveal (spec: Reveal, Reveal action grouping, Focus management, Interruptibility; W07, W08,
// D02). The bowl scales up and turns, the name types in and the recipe card slides up. All of it
// is decorative: every action is live from the first frame and a tap finishes the timeline.
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from "react";
import { createFeedback } from "../../audio/feedback.ts";
import { CATEGORY_GRAMS } from "../../contracts/constants.ts";
import type { Allergen, Diet, Step } from "../../contracts/domain.ts";
import type { RevealProps } from "../../contracts/ui.ts";
import { ingredientById } from "../../data/index.ts";
import { sauceRecipe } from "../../lib/fractions.ts";
import { roundMacros } from "../../lib/macros.ts";
import { play } from "../../motion/registry.ts";
import { REDUCED_FADE_SECONDS, type Timeline } from "../../motion/types.ts";
import { getPlatform } from "../../platform/index.ts";
import { schedulePreviewUpload } from "../../share/index.ts";
import { useCanExportVideo } from "../../share/video/index.ts";
import { canShareVideo } from "../../share/video/session.ts";
import { GroceryList } from "../GroceryList/index.ts";
import { MacroPanel } from "../MacroPanel/index.ts";
import { ServingsStepper } from "../ServingsStepper/index.ts";
import styles from "./Reveal.module.css";

gsap.registerPlugin(useGSAP);

export type ShareAction = "image" | "link" | "download" | "video";

/**
 * Optional extras beside the C9 props, for pieces built by other tasks: the Bowl (T24) as `art`,
 * the legend (T22) and the share actions (T36). Without them the Reveal still works: a neutral
 * placeholder bowl, no "?" button, and every share action calls `onShare`.
 */
export type RevealExtraProps = {
  art?: ReactNode;
  onOpenLegend?: () => void;
  onShareAction?: (a: ShareAction) => void;
};

const STEPS: readonly Step[] = ["base", "protein", "veg"];
const STEP_LABEL: Record<Step, string> = { base: "Base", protein: "Protein", veg: "Veggies" };
const DIET_LABEL: Record<Diet, string> = { vegan: "Vegan", vegetarian: "Vegetarian", omni: "Omni" };
const ALLERGEN_LABEL: Record<Allergen, string> = {
  peanut: "Peanut",
  treenut: "Tree nut",
  sesame: "Sesame",
  soy: "Soy",
  gluten: "Gluten",
  dairy: "Dairy",
  egg: "Egg",
  fish: "Fish",
  shellfish: "Shellfish",
};

// The whole type-in stays well under the 600 ms signature-beat cap.
const TYPE_SECONDS = 0.45;
const ART_SECONDS = 0.4;
const CARD_SECONDS = 0.3;

// One span per user-perceived character, so the type-in never splits an accented letter.
const segmenter = new Intl.Segmenter("en", { granularity: "grapheme" });
const graphemes = (s: string): string[] => Array.from(segmenter.segment(s), (g) => g.segment);

function reducedMotion(): boolean {
  if (document.documentElement.dataset["reducedMotion"] === "true") return true;
  return typeof matchMedia === "function" && matchMedia("(prefers-reduced-motion: reduce)").matches;
}

type ActionProps = {
  id: string;
  onClick: () => void;
  primary?: boolean;
  variant?: "button" | "link";
  disabled?: boolean;
  children: ReactNode;
};

function Action({
  id,
  onClick,
  primary = false,
  variant = "button",
  disabled,
  children,
}: ActionProps) {
  return (
    <button
      type="button"
      className={styles["action"]}
      data-testid={id}
      data-primary={String(primary)}
      data-variant={variant}
      aria-disabled={disabled ? "true" : undefined}
      onClick={() => {
        if (!disabled) onClick();
      }}
    >
      {children}
    </button>
  );
}

export function Reveal(p: RevealProps & RevealExtraProps) {
  const { bowl, derived, code, servings } = p;
  const scope = useRef<HTMLDivElement>(null);
  const nameRef = useRef<HTMLHeadingElement>(null);
  const tl = useRef<Timeline | null>(null);
  const recipeId = useId();
  // Spec, First visit: a shared link reads as someone else's bowl until it is edited or saved.
  const sharedView = p.source === "shared" && !p.edited && !p.saved;
  const r = roundMacros(derived.macros);
  // Spec, Video export: hidden where the browser cannot encode it; "Share video" where the MP4 can
  // go to the share sheet (the way to the iPhone camera roll).
  const canVideo = useCanExportVideo();
  const share = (a: ShareAction) => () => {
    if (p.onShareAction) p.onShareAction(a);
    else p.onShare();
  };

  // Once per bowl: focus the name (spec, Focus management), the slam beat, and the link-preview
  // upload (C9: the Reveal calls it on mount). The name already opens in view, and a scrolling focus
  // would yank any scrolled ancestor (the page, or the Reveal's own container) back to it.
  useEffect(() => {
    nameRef.current?.focus({ preventScroll: true });
    createFeedback(getPlatform()).beat("slam");
    schedulePreviewUpload(code, bowl, derived);
  }, [code, bowl, derived]);

  useGSAP(
    () => {
      const root = scope.current;
      if (!root) return;
      const art = root.querySelector("[data-reveal-art]");
      const card = root.querySelector("[data-reveal-card]");
      const chars = root.querySelectorAll("[data-char]");
      const t = gsap.timeline();
      if (reducedMotion()) {
        // Fades only: no turn, no type-in, no slide.
        t.fromTo([art, card], { opacity: 0 }, { opacity: 1, duration: REDUCED_FADE_SECONDS });
      } else {
        t.fromTo(
          art,
          { scale: 0.85, rotation: -6, opacity: 0 },
          { scale: 1, rotation: 0, opacity: 1, duration: ART_SECONDS, ease: "back.out(1.6)" },
          0,
        );
        t.fromTo(
          chars,
          { opacity: 0 },
          { opacity: 1, duration: 0.01, stagger: TYPE_SECONDS / Math.max(chars.length, 1) },
          0.15,
        );
        t.fromTo(
          card,
          { y: 32, opacity: 0 },
          { y: 0, opacity: 1, duration: CARD_SECONDS, ease: "power2.out" },
          0.3,
        );
      }
      tl.current = t;
      play("reveal", t);
    },
    { scope, dependencies: [derived.name] },
  );

  const finish = () => {
    tl.current?.progress(1);
  };

  return (
    <div className={styles["reveal"]} data-testid="reveal" ref={scope} onPointerDown={finish}>
      <div className={styles["hero"]}>
        <div className={styles["art"]} data-reveal-art="" data-testid="reveal-art">
          {p.art ?? (
            <div
              role="img"
              aria-label={`Bowl: ${derived.name}`}
              className={styles["placeholder"]}
              style={{ "--sauce": derived.sauces[0]?.color } as CSSProperties}
            />
          )}
        </div>
        {sharedView && (
          <p className={styles["eyebrow"]} data-testid="reveal-eyebrow">
            Someone's slop bowl
          </p>
        )}
        <h1 className={styles["name"]} tabIndex={-1} ref={nameRef} data-testid="reveal-name">
          <span className={styles["sr"]}>{derived.name}</span>
          <span aria-hidden="true">
            {graphemes(derived.name).map((c, i) => (
              <span key={i} data-char="">
                {c}
              </span>
            ))}
          </span>
        </h1>
        <div className={styles["tags"]}>
          <span className={styles["diet"]} data-testid="reveal-diet">
            {DIET_LABEL[derived.diet]}
          </span>
          {derived.allergens.length > 0 && (
            <ul className={styles["allergens"]} aria-label="Allergens">
              {derived.allergens.map((a) => (
                <li
                  key={a}
                  className={styles["tag"]}
                  data-testid={`reveal-allergen-${a}`}
                  style={{ "--dot": `var(--c-allergen-${a})` } as CSSProperties}
                >
                  {ALLERGEN_LABEL[a]}
                </li>
              ))}
            </ul>
          )}
          {p.onOpenLegend && (
            <button
              type="button"
              className={styles["legend"]}
              aria-label="What do these tags mean?"
              data-testid="reveal-legend"
              onClick={p.onOpenLegend}
            >
              ?
            </button>
          )}
        </div>
        <p className={styles["summary"]} data-testid="reveal-summary">
          <b>{r.kcal}</b> kcal · <b>{r.protein} g</b> protein · <b>{r.carbs} g</b> carbs ·{" "}
          <b>{r.fat} g</b> fat
        </p>

        <div className={styles["actions"]}>
          {sharedView && (
            <div
              role="group"
              aria-label="Remix"
              className={styles["row"]}
              data-testid="reveal-row-remix"
            >
              <Action id="reveal-remix" primary onClick={p.onRemix}>
                Remix this bowl
              </Action>
              <Action id="reveal-build-own" onClick={p.onStartOver}>
                Build your own
              </Action>
            </div>
          )}
          <div
            role="group"
            aria-label="Share"
            className={styles["row"]}
            data-testid="reveal-row-share"
          >
            <Action id="reveal-share-image" primary={!sharedView} onClick={share("image")}>
              Share image
            </Action>
            <Action id="reveal-share-link" onClick={share("link")}>
              Share link
            </Action>
            <Action id="reveal-download" onClick={share("download")}>
              Download
            </Action>
            {canVideo && (
              <Action id="reveal-save-video" onClick={share("video")}>
                {canShareVideo() ? "Share video" : "Save video"}
              </Action>
            )}
          </div>
          <div
            role="group"
            aria-label="Keep"
            className={styles["row"]}
            data-testid="reveal-row-keep"
          >
            <Action id="reveal-save" disabled={p.saved} onClick={p.onSave}>
              {p.saved ? "Saved to My bowls" : "Save to My bowls"}
            </Action>
            {p.onPublish && (
              <Action id="reveal-publish" onClick={p.onPublish}>
                Post to the Slop Feed
              </Action>
            )}
          </div>
          <div
            role="group"
            aria-label="Bowl"
            className={styles["row"]}
            data-testid="reveal-row-bowl"
          >
            <Action id="reveal-edit" onClick={p.onEdit}>
              Edit bowl
            </Action>
            <Action id="reveal-surprise" onClick={p.onSurprise}>
              Surprise me
            </Action>
            <Action id="reveal-start-over" variant="link" onClick={p.onStartOver}>
              Start over
            </Action>
          </div>
        </div>
        <p className={styles["more"]} aria-hidden="true">
          Recipe, macros and grocery list below
        </p>
      </div>

      <section
        className={styles["recipe"]}
        aria-labelledby={recipeId}
        data-reveal-card=""
        data-testid="reveal-recipe"
      >
        {/* Phones: a compact bar pins while the recipe scrolls (W08 item 1). */}
        <div className={styles["bar"]} data-testid="reveal-bar">
          <div className={styles["barText"]}>
            <span className={styles["barName"]}>{derived.name}</span>
            <span className={styles["barMeta"]}>
              {r.kcal} kcal · {r.protein} g protein
            </span>
          </div>
          <button
            type="button"
            className={styles["barShare"]}
            data-testid="reveal-bar-share"
            onClick={share("image")}
          >
            Share
          </button>
        </div>
        <div className={styles["recipeHead"]}>
          <h2 id={recipeId} className={styles["recipeTitle"]}>
            Recipe
          </h2>
          <ServingsStepper value={servings} onChange={p.onServings} />
        </div>
        <div className={styles["cols"]}>
          <div className={styles["block"]} data-testid="recipe-bowl">
            <h3 className={styles["blockTitle"]}>Bowl</h3>
            <ul className={styles["lines"]}>
              {STEPS.flatMap((step) =>
                bowl[step].map((pick, i) => {
                  const grams = (derived.grams[step][i] ?? 0) * servings;
                  const portion = pick.portion === "regular" ? "" : ` (${pick.portion})`;
                  return (
                    <li
                      key={pick.id}
                      className={styles["line"]}
                      data-testid={`recipe-line-${pick.id}`}
                    >
                      <span>
                        {ingredientById(pick.id)?.name ?? pick.id}
                        {portion}
                        <span className={styles["sr"]}>, {STEP_LABEL[step]}</span>
                      </span>
                      <span className={styles["qty"]}>{grams} g</span>
                    </li>
                  );
                }),
              )}
            </ul>
          </div>
          {bowl.sauces.map((sauce, si) => (
            <div key={si} className={styles["block"]} data-testid={`recipe-sauce-${si}`}>
              <h3 className={styles["blockTitle"]}>
                {derived.sauces[si]?.name}{" "}
                <span className={styles["blockNote"]}>({CATEGORY_GRAMS.sauce * servings} g)</span>
              </h3>
              <ul className={styles["lines"]}>
                {sauceRecipe(sauce, servings).map((line) => (
                  <li
                    key={line.id}
                    className={styles["line"]}
                    data-testid={`recipe-sauce-${si}-${line.id}`}
                  >
                    <span>{line.name}</span>
                    <span className={styles["qty"]}>{line.display}</span>
                  </li>
                ))}
              </ul>
            </div>
          ))}
        </div>
        <MacroPanel macros={derived.macros} servings={servings} />
        <GroceryList bowl={bowl} derived={derived} servings={servings} />
      </section>
    </div>
  );
}
