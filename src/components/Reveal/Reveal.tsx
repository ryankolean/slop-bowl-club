// The Reveal (spec: Reveal, Reveal action grouping, Focus management, Interruptibility; W07, W08,
// D02). The bowl scales up and turns, the name types in and the recipe card slides up. All of it
// is decorative: every action is live from the first frame and a tap finishes the timeline.
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useEffect, useId, useRef, type CSSProperties, type ReactNode } from "react";
import { BOWL } from "../../art/types.ts";
import { createFeedback } from "../../audio/feedback.ts";
import { CATEGORY_GRAMS } from "../../contracts/constants.ts";
import type { Allergen, Diet, Step } from "../../contracts/domain.ts";
import type { RevealProps } from "../../contracts/ui.ts";
import { ingredientById } from "../../data/index.ts";
import { sauceRecipe } from "../../lib/fractions.ts";
import { roundMacros } from "../../lib/macros.ts";
import { offLip } from "../../motion/effects.ts";
import { play } from "../../motion/registry.ts";
import { DRAWING } from "../../motion/stepped.ts";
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
const CARD_SECONDS = 0.3;
// The opening (anime motion design section 3, Reveal): a 150 ms still hold, then a 300 ms wobble
// on 2s with 6 sparkles popping around the rim. The existing beats follow it.
const HOLD_SECONDS = 0.15;
const WOBBLE_SECONDS = 0.3;
const OPENING_SECONDS = HOLD_SECONDS + WOBBLE_SECONDS;
// The wobble's drawings: scale 1, 1.04, 1 with a ±3 degree turn, ending at rest.
const WOBBLE = [
  { scale: 1.04, rotation: 3 },
  { scale: 1.02, rotation: -3 },
  { scale: 1.01, rotation: 1.5 },
  { scale: 1, rotation: 0 },
] as const;
const SPARKLE_STAGGER = 0.04;
const SPARKLE_SECONDS = 0.1;
// Six sparkles around the bowl's rim, as percentages of the art box, which the bowl's canvas fills. They
// stand just far enough off the lip that a full star clears it on the smallest bowl.
const SPARKLE_OFF = 48;
const SPARKLES = Array.from({ length: 6 }, (_, i) => {
  const { x, y } = offLip(((i * 60 - 90) * Math.PI) / 180, SPARKLE_OFF);
  return { x: (x / BOWL.size) * 100, y: (y / BOWL.size) * 100 };
});
const STAR = "M0 -4.5Q0.63 -0.63 4.5 0Q0.63 0.63 0 4.5Q-0.63 0.63 -4.5 0Q-0.63 -0.63 0 -4.5Z";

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
      className={`${styles["action"]} ${variant === "button" ? "frame-pill" : ""}`}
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
        // The wobble is drawn on 2s, so each drawing is its own held pose.
        WOBBLE.forEach((pose, i) => {
          t.set(art, pose, HOLD_SECONDS + i * DRAWING.on2);
        });
        root.querySelectorAll("[data-reveal-sparkle]").forEach((s, i) => {
          const at = HOLD_SECONDS + i * SPARKLE_STAGGER;
          t.fromTo(
            s,
            { scale: 0 },
            { scale: 1, duration: SPARKLE_SECONDS * 0.4, ease: "power2.out" },
            at,
          );
          t.to(
            s,
            { scale: 0, duration: SPARKLE_SECONDS * 0.6, ease: "power2.in" },
            at + SPARKLE_SECONDS * 0.4,
          );
        });
        t.fromTo(
          chars,
          { opacity: 0 },
          { opacity: 1, duration: 0.01, stagger: TYPE_SECONDS / Math.max(chars.length, 1) },
          OPENING_SECONDS,
        );
        t.fromTo(
          card,
          { y: 32, opacity: 0 },
          { y: 0, opacity: 1, duration: CARD_SECONDS, ease: "power2.out" },
          OPENING_SECONDS + 0.15,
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
          {SPARKLES.map((p, i) => (
            <span
              key={i}
              aria-hidden="true"
              className={styles["sparkle"]}
              data-reveal-sparkle=""
              style={{ "--x": `${p.x.toFixed(1)}%`, "--y": `${p.y.toFixed(1)}%` } as CSSProperties}
            >
              <svg viewBox="-5 -5 10 10">
                <path d={STAR} />
              </svg>
            </span>
          ))}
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
          <span className={`${styles["diet"]} frame-pill`} data-testid="reveal-diet">
            {DIET_LABEL[derived.diet]}
          </span>
          {derived.allergens.length > 0 && (
            <ul className={styles["allergens"]} aria-label="Allergens">
              {derived.allergens.map((a) => (
                <li
                  key={a}
                  className={`${styles["tag"]} frame-pill`}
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
              <span className="frame-circle">?</span>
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
            className={`${styles["barShare"]} frame-pill`}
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
          <div className={`${styles["block"]} frame-card`} data-testid="recipe-bowl">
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
            <div
              key={si}
              className={`${styles["block"]} frame-card`}
              data-testid={`recipe-sauce-${si}`}
            >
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
