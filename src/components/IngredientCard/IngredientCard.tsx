// Ingredient card (spec: Cards and portions; Allergen tag contrast; Desktop and keyboard; W03, W19).
// The body is one tap target that selects or deselects. Below it a reserved row holds both the
// compact allergen tags and the portion control in the same grid cell, so selection cross-fades
// between them and never changes the card's height. Tags here are decorative; the body's
// accessible name carries the allergen text instead.
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { findArt } from "../../art/placement.ts";
import { createFeedback } from "../../audio/feedback.ts";
import type { Macros } from "../../contracts/domain.ts";
import type { IngredientCardProps } from "../../contracts/ui.ts";
import { roundMacros } from "../../lib/macros.ts";
import { play } from "../../motion/registry.ts";
import { getPlatform } from "../../platform/index.ts";
import { SPACE } from "../../styles/tokens.ts";
import { AllergenTags, NO_ALLERGENS, allergenList } from "../AllergenTags/index.ts";
import { PortionControl } from "../PortionControl/index.ts";
import { reducedMotion } from "../Scrim/index.ts";
import { useArtGate } from "./artGate.ts";
import styles from "./IngredientCard.module.css";

gsap.registerPlugin(useGSAP);

/** Tags out, portion control in (W19 note 3). */
export const CROSSFADE_SECONDS = 0.2;
// The 3-shake on a rejected tap (spec: Motion vocabulary, Error): six 50 ms legs.
const SHAKE_LEG_SECONDS = 0.05;
const SHAKE_PX = SPACE[0];

export type ArtState = "loading" | "ready" | "failed";

/**
 * C9 props plus the grid's roving tab stop (T30 sets 0 on one card and -1 on the rest) and the
 * hover cross-highlight (T30b: true while this card's wedge is hovered).
 */
export type IngredientCardComponentProps = IngredientCardProps & {
  tabIndex?: number;
  highlighted?: boolean;
};

function scaled(per100g: Macros, grams: number): Macros {
  const f = grams / 100;
  return roundMacros({
    kcal: per100g.kcal * f,
    protein: per100g.protein * f,
    carbs: per100g.carbs * f,
    fat: per100g.fat * f,
    fiber: per100g.fiber * f,
  });
}

export function IngredientCard({
  ingredient,
  pick,
  grams,
  filtered,
  rejection,
  onToggle,
  onPortion,
  onHover,
  tabIndex,
  highlighted = false,
}: IngredientCardComponentProps) {
  const { id, name, allergens, form } = ingredient;
  const selected = pick !== null;
  const art = findArt(id);
  const linen = findArt("linen")?.hero.src;
  const src = art?.hero.src;
  // Hidden until the bowl has painted, so the photo's lazy load does not compete with it.
  const artOpen = useArtGate();

  const [artState, setArtState] = useState<ArtState>(src ? "loading" : "failed");
  const [artFor, setArtFor] = useState(src);
  if (artFor !== src) {
    setArtFor(src);
    setArtState(src ? "loading" : "failed");
  }

  const scope = useRef<HTMLDivElement>(null);
  const img = useRef<HTMLImageElement>(null);
  const tags = useRef<HTMLDivElement>(null);
  const portion = useRef<HTMLDivElement>(null);
  // Set when this card's own tap asks to add it; an accepted or rejected tap clears it.
  const tapped = useRef(false);
  const fadedOnce = useRef(false);
  const seenRejection = useRef(rejection?.at);
  const wasSelected = useRef(selected);

  // A cached photo can finish before React attaches onLoad.
  useLayoutEffect(() => {
    const el = img.current;
    if (el?.complete && el.naturalWidth > 0) setArtState("ready");
  }, [src]);

  useGSAP(
    () => {
      const show = { tags: selected ? 0 : 1, portion: selected ? 1 : 0 };
      if (!fadedOnce.current || reducedMotion()) {
        fadedOnce.current = true;
        gsap.set(tags.current, { opacity: show.tags });
        gsap.set(portion.current, { opacity: show.portion });
        return;
      }
      const tl = gsap.timeline();
      tl.to(
        tags.current,
        { opacity: show.tags, duration: CROSSFADE_SECONDS, ease: "power1.out" },
        0,
      );
      tl.to(
        portion.current,
        { opacity: show.portion, duration: CROSSFADE_SECONDS, ease: "power1.out" },
        0,
      );
      play(`card-${id}-row`, tl);
    },
    { scope, dependencies: [selected] },
  );

  useGSAP(
    () => {
      const at = rejection?.at;
      if (at === undefined || at === seenRejection.current) return;
      seenRejection.current = at;
      const el = scope.current;
      if (!tapped.current || !el) return;
      tapped.current = false;
      el.dataset["shake"] = String(at);
      // Reduced motion: no shake; the limit toast still says why.
      if (reducedMotion()) return;
      const tl = gsap.timeline();
      tl.add(
        gsap.fromTo(
          el,
          { x: -SHAKE_PX },
          {
            x: SHAKE_PX,
            duration: SHAKE_LEG_SECONDS,
            ease: "sine.inOut",
            repeat: 5,
            yoyo: true,
            onComplete: () => {
              gsap.set(el, { x: 0 });
            },
          },
        ),
      );
      play(`card-${id}-shake`, tl);
    },
    { scope, dependencies: [rejection?.at] },
  );

  // Only a tap of this card that the store accepted plays the pick sound, so loads, Surprise me
  // and rejected taps stay quiet.
  useEffect(() => {
    if (selected && !wasSelected.current && tapped.current) {
      tapped.current = false;
      createFeedback(getPlatform()).pick(form);
    }
    wasSelected.current = selected;
  }, [selected, form]);

  const m = scaled(ingredient.per100g, grams);
  const state = filtered ? "filtered" : selected ? "selected" : "default";
  const reason =
    allergens.length > 0
      ? `Contains ${allergenList(allergens)} (filtered)`
      : "Not in your diet filter";
  const allergenText =
    allergens.length > 0 ? `Contains ${allergenList(allergens)}` : NO_ALLERGENS.label;

  return (
    <div
      ref={scope}
      className={styles["card"]}
      data-testid={`card-${id}`}
      data-state={state}
      data-art={artState}
      data-highlight={String(highlighted)}
      onMouseEnter={() => onHover?.(id)}
      onMouseLeave={() => onHover?.(null)}
    >
      <div className={styles["surface"]}>
        <button
          type="button"
          className={styles["body"]}
          aria-pressed={selected}
          tabIndex={tabIndex}
          data-testid={`card-${id}-body`}
          onClick={() => {
            if (!selected) tapped.current = true;
            onToggle(id);
          }}
        >
          <span
            className={styles["art"]}
            style={linen ? { backgroundImage: `url(${linen})` } : undefined}
          >
            {art && artState !== "failed" ? (
              <img
                ref={img}
                className={styles["img"]}
                src={art.hero.src}
                alt=""
                width={art.hero.w}
                height={art.hero.h}
                loading="lazy"
                decoding="async"
                hidden={!artOpen}
                data-testid={`card-${id}-img`}
                onLoad={() => {
                  setArtState("ready");
                }}
                onError={() => {
                  setArtState("failed");
                }}
              />
            ) : (
              <span
                className={styles["fallback"]}
                aria-hidden="true"
                style={art ? { backgroundColor: art.dominant } : undefined}
              >
                ?
              </span>
            )}
          </span>
          <span className={styles["name"]} data-testid={`card-${id}-name`}>
            {name}
          </span>
          <span className={styles["macros"]} data-testid={`card-${id}-macros`}>
            {`${grams} g · ${m.kcal} kcal · P${m.protein}`}
          </span>
          {filtered ? (
            <span className={styles["reason"]} data-testid={`card-${id}-reason`}>
              {reason}
            </span>
          ) : null}
          <span className={styles["sr"]}>{allergenText}</span>
          {filtered ? (
            <span className={styles["flag"]} aria-hidden="true" data-testid={`card-${id}-flag`}>
              !
            </span>
          ) : selected ? (
            <span className={styles["check"]} aria-hidden="true" data-testid={`card-${id}-check`}>
              <svg viewBox="0 0 24 24" focusable="false">
                <path
                  d="M9.5 16.2 5.3 12l-1.4 1.4 5.6 5.6 11-11-1.4-1.4-9.6 9.6Z"
                  fill="currentColor"
                />
              </svg>
            </span>
          ) : null}
        </button>
        <div className={styles["row"]} data-testid={`card-${id}-row`}>
          <div
            ref={tags}
            className={styles["layer"]}
            aria-hidden="true"
            inert={selected}
            data-testid={`card-${id}-tags`}
          >
            <AllergenTags allergens={allergens} compact />
          </div>
          <div
            ref={portion}
            className={styles["layer"]}
            inert={!selected}
            data-testid={`card-${id}-portion`}
          >
            <PortionControl
              label={`Portion for ${name}`}
              value={pick?.portion ?? "regular"}
              onChange={(p) => {
                onPortion(id, p);
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
}
