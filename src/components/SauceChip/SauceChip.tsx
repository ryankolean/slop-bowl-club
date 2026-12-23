// A pill toggle for a sauce component or a preset (W06 items 4 and 6, D01). `aria-pressed` carries
// the state, so the dark fill is never the only signal. Components show their photo (a ramekin;
// placeholder bottles until the kits land); presets are text only.
import type { Ref } from "react";
import { findArt } from "../../art/placement.ts";
import { CheckBadge } from "../CheckBadge/index.ts";
import styles from "./SauceChip.module.css";

export type SauceChipProps = {
  label: string;
  pressed: boolean;
  onPress: () => void;
  testId: string;
  /** A sauce component id: shows its photo. Leave out for presets and "+n" expanders. */
  componentId?: string;
  ref?: Ref<HTMLButtonElement>;
};

export function SauceChip({ label, pressed, onPress, testId, componentId, ref }: SauceChipProps) {
  const art = componentId ? findArt(componentId) : undefined;
  return (
    <button
      ref={ref}
      type="button"
      className={`${styles["chip"]} frame-pill`}
      aria-pressed={pressed}
      data-testid={testId}
      onClick={onPress}
    >
      {art && (
        <img
          className={styles["photo"]}
          src={art.hero.src}
          alt=""
          width={art.hero.w}
          height={art.hero.h}
          loading="lazy"
          decoding="async"
        />
      )}
      <span>{label}</span>
      {pressed && <CheckBadge className={styles["check"]} />}
    </button>
  );
}
