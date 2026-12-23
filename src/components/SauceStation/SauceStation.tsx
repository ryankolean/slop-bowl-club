// The sauce station (spec: Sauce station, Mobile layout, Focus management, Screen readers; W06,
// D01). On phones it is a modal bottom sheet with slot tabs; on desktop it replaces the right pane
// with all five slots as rows. The draft lives in the store (C5), so every pick goes out through
// onToggle / onPreset and comes back as props; limits are enforced by the reducer and shown here.
import { useGSAP } from "@gsap/react";
import { gsap } from "gsap";
import { useEffect, useId, useRef, useState, type KeyboardEvent, type ReactNode } from "react";
import { createFeedback } from "../../audio/feedback.ts";
import { SLOT_LIMITS } from "../../contracts/constants.ts";
import type { SauceComponent, SaucePreset, Slot } from "../../contracts/domain.ts";
import type { SauceStationProps } from "../../contracts/ui.ts";
import { mixColor, sauceStyle } from "../../lib/colormix.ts";
import { matchPreset, sauceName } from "../../lib/matcher.ts";
import { validateSauce } from "../../lib/rules.ts";
import { play } from "../../motion/registry.ts";
import { getPlatform } from "../../platform/index.ts";
import { MOTION } from "../../styles/tokens.ts";
import { SauceChip } from "../SauceChip/index.ts";
import chipStyles from "../SauceChip/SauceChip.module.css";
import { Allergens, sauceFacts } from "../SauceSummary/index.ts";
import { FADE_SECONDS, reducedMotion } from "../Scrim/index.ts";
import { Sheet } from "../Sheet/index.ts";
import { TabStroke } from "../StepTabs/index.ts";
import { Cup, LIQUID_RANGE } from "./Cup.tsx";
import styles from "./SauceStation.module.css";

gsap.registerPlugin(useGSAP);

export const SLOTS: readonly Slot[] = ["base", "heat", "acid", "sweet", "aromatic"];

export const SLOT_LABEL: Readonly<Record<Slot, string>> = {
  base: "Base",
  heat: "Heat",
  acid: "Acid",
  sweet: "Sweet",
  aromatic: "Aromatics",
};

/** The slot rule as W06 words it under the tabs. */
export function slotRule(slot: Slot): string {
  const { min, max } = SLOT_LIMITS[slot];
  return min === max ? `Pick ${String(max)}` : `Up to ${String(max)}`;
}

/** Presets shown before "+n" on the desktop pane: two rows at 1280 (D01 item 3). */
export const PANE_PRESETS = 7;
/** Chips per slot row before "+n" on the desktop pane (D01 item 4). */
export const PANE_CHIPS = 4;

const STAMP_SECONDS = 0.35;
const SHAKE_SECONDS = 0.3;
const POUR_SECONDS = MOTION.flip / 1000;

export type SauceStationViewProps = SauceStationProps & {
  /** The sheet stays mounted while it animates out; pass `overlay === "sauce"`. Default true. */
  open?: boolean;
  /** "Sauce N of 2". Defaults to the sauce being edited, or 1. */
  sauceNumber?: number;
};

export function SauceStation(props: SauceStationViewProps) {
  if (props.layout === "pane") return <StationBody {...props} />;
  return (
    <Sheet id="sauce" label="Sauce station" open={props.open ?? true} onClose={props.onClose}>
      <StationBody {...props} />
    </Sheet>
  );
}

type Hint = { text: string; at: number };

function StationBody({
  draft,
  components,
  presets,
  rejection,
  layout,
  sauceNumber,
  onToggle,
  onPreset,
  onCommit,
  onClose,
}: SauceStationViewProps) {
  const pane = layout === "pane";
  const picked = draft?.components ?? [];
  const pickedKey = picked.join(",");
  const matched = matchPreset(picked);
  const matchedId = matched?.id ?? null;
  const canCommit = validateSauce(picked).length === 0;
  const number = sauceNumber ?? (draft?.editing ?? 0) + 1;

  const root = useRef<HTMLDivElement>(null);
  const title = useRef<HTMLHeadingElement>(null);
  const titleId = useId();
  const [hint, setHint] = useState<Hint | null>(null);
  const [said, setSaid] = useState("");
  const [activeSlot, setActiveSlot] = useState<Slot>("base");
  const [openRows, setOpenRows] = useState<ReadonlySet<string>>(new Set());

  const feedback = useRef(createFeedback(getPlatform()));
  const { contextSafe } = useGSAP({ scope: root });

  const shake = contextSafe((selector: string) => {
    if (reducedMotion()) return;
    const tl = gsap.timeline();
    tl.to(selector, {
      keyframes: [{ x: -6 }, { x: 6 }, { x: -6 }, { x: 6 }, { x: -3 }, { x: 0 }],
      duration: SHAKE_SECONDS,
    });
    play("sauce-shake", tl);
  });

  // Text that follows prop changes is adjusted during render (React's "storing information from
  // previous renders"), so it shows in the same frame; sound and motion run in the effects below.
  const [seen, setSeen] = useState({ pickedKey, at: rejection?.at, matchedId });
  if (seen.pickedKey !== pickedKey || seen.at !== rejection?.at || seen.matchedId !== matchedId) {
    setSeen({ pickedKey, at: rejection?.at, matchedId });
    if (seen.pickedKey !== pickedKey) setHint(null);
    // Slot limits (C5): the reducer refuses the pick and sets a rejection; this says so.
    if (rejection && rejection.at !== seen.at && rejection.target.kind === "slot") {
      const text = `The ${rejection.target.slot} slot is full`;
      setHint({ text, at: rejection.at });
      // In the pane the page's live region already reads liveSummary; the modal sheet hides it.
      if (!pane) setSaid(text);
    }
    if (matched && matchedId !== seen.matchedId) {
      setSaid(`Sauce recognized: ${matched.name.toLowerCase()}`);
    }
  }

  // A pick that lands pours into the cup with its own sound (the style's family).
  const count = useRef(picked.length);
  useEffect(() => {
    if (picked.length > count.current) feedback.current.pick(sauceStyle(pickedKey.split(",")));
    count.current = picked.length;
  }, [picked.length, pickedKey]);

  // A slot rejection shakes that slot's chips and buzzes.
  const seenRejection = useRef(rejection?.at);
  useEffect(() => {
    if (!rejection || rejection.at === seenRejection.current) return;
    seenRejection.current = rejection.at;
    if (rejection.target.kind !== "slot") return;
    feedback.current.beat("error");
    shake(`[data-slot-group="${rejection.target.slot}"]`);
  }, [rejection, shake]);

  // "Named it!" (spec, Motion vocabulary): a new preset match stamps with a sound.
  const seenMatch = useRef(matchedId);
  useEffect(() => {
    if (matchedId === seenMatch.current) return;
    seenMatch.current = matchedId;
    if (matchedId === null) return;
    feedback.current.beat("stamp");
    const tl = gsap.timeline();
    const stamp = root.current?.querySelector("[data-stamp]");
    if (stamp) {
      if (reducedMotion()) tl.fromTo(stamp, { opacity: 0 }, { opacity: 1, duration: FADE_SECONDS });
      else
        tl.fromTo(
          stamp,
          { opacity: 0, scale: 1.8, rotation: -14 },
          { opacity: 1, scale: 1, rotation: -6, duration: STAMP_SECONDS, ease: "back.out(2)" },
        );
    }
    play("sauce-stamp", tl);
  }, [matchedId]);

  // The liquid rises with each pick and swirls; reduced motion snaps it.
  const firstPour = useRef(true);
  useGSAP(
    () => {
      const liquid = root.current?.querySelector("[data-cup-liquid]");
      const wave = root.current?.querySelector("[data-cup-wave]");
      if (!liquid || !wave) return;
      const level = Math.min(picked.length, 6) / 6;
      const y = (1 - level) * LIQUID_RANGE;
      const tl = gsap.timeline();
      if (firstPour.current || reducedMotion()) tl.set(liquid, { y });
      else {
        tl.to(liquid, { y, duration: POUR_SECONDS, ease: "power2.out" }, 0);
        tl.fromTo(wave, { x: -15 }, { x: 15, duration: POUR_SECONDS * 2, ease: "sine.inOut" }, 0);
        tl.to(wave, { x: 0, duration: POUR_SECONDS, ease: "sine.out" });
      }
      firstPour.current = false;
      play("sauce-pour", tl);
    },
    { scope: root, dependencies: [pickedKey] },
  );

  // The pane is not a dialog, so Esc and the title focus are wired here (D01 item 1).
  const closeRef = useRef(onClose);
  useEffect(() => {
    closeRef.current = onClose;
  });
  useEffect(() => {
    if (!pane) return;
    // The pane replaces the right column in place, so taking focus must not scroll the page.
    title.current?.focus({ preventScroll: true });
    const onKey = (e: globalThis.KeyboardEvent) => {
      if (e.key !== "Escape" || e.defaultPrevented) return;
      e.preventDefault();
      closeRef.current();
    };
    document.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("keydown", onKey);
    };
  }, [pane]);

  const commit = () => {
    if (canCommit) {
      onCommit();
      return;
    }
    setHint({ text: "Pick a base first", at: Date.now() });
    if (!pane) setSaid("Pick a base first");
    feedback.current.beat("error");
    shake("[data-commit]");
  };

  const color = picked.length > 0 ? mixColor(picked) : null;
  const facts = sauceFacts(picked);
  const extras = matched ? picked.filter((id) => !matched.components.includes(id)) : [];
  const byId = new Map(components.map((c) => [c.id, c]));
  const inSlot = (slot: Slot) => components.filter((c) => c.slot === slot);
  const filled = (slot: Slot) => picked.some((id) => byId.get(id)?.slot === slot);

  const chip = (c: SauceComponent) => (
    <SauceChip
      key={c.id}
      label={c.name}
      componentId={c.id}
      pressed={picked.includes(c.id)}
      testId={`sauce-chip-${c.id}`}
      onPress={() => {
        onToggle(c.id);
      }}
    />
  );

  const more = (key: string, hidden: number, label: string) =>
    hidden > 0 && (
      <button
        type="button"
        className={`${chipStyles["chip"]} frame-pill`}
        aria-expanded="false"
        aria-label={`${String(hidden)} more ${label}`}
        data-testid={`${key}-more`}
        onClick={() => {
          setOpenRows((s) => new Set(s).add(key));
        }}
      >
        +{hidden}
      </button>
    );

  return (
    <div
      ref={root}
      className={`${styles["station"]} ${pane ? styles["pane"] : styles["sheet"]}`}
      role={pane ? "region" : undefined}
      aria-labelledby={titleId}
      data-testid="sauce-station"
      data-layout={layout}
    >
      <header className={styles["header"]}>
        {pane && (
          <button
            type="button"
            className={styles["back"]}
            data-testid="sauce-close"
            onClick={onClose}
          >
            <span aria-hidden="true">← </span>Back to steps
          </button>
        )}
        <h2
          ref={title}
          id={titleId}
          tabIndex={-1}
          className={styles["title"]}
          data-testid="sauce-title"
        >
          Sauce {number} of 2
        </h2>
        {pane ? (
          <span aria-hidden="true" className={styles["esc"]}>
            Esc
          </span>
        ) : (
          <button
            type="button"
            className={styles["close"]}
            data-testid="sauce-close"
            onClick={onClose}
          >
            Close
          </button>
        )}
      </header>

      <div className={styles["mix"]}>
        <div className={styles["cupWrap"]}>
          <Cup color={color} />
          {matched && (
            <span
              data-stamp=""
              className={`${styles["stamp"]} frame-pill`}
              data-testid="sauce-stamp"
            >
              Named it!
            </span>
          )}
        </div>
        <div className={styles["about"]}>
          <p className={styles["name"]} data-testid="sauce-name">
            {picked.length > 0 ? sauceName(picked) : "New sauce"}
          </p>
          <p className={styles["recipe"]} data-testid="sauce-recipe">
            {picked.length === 0
              ? "Pick a preset or start with a base."
              : picked.map((id, i) => {
                  const c = byId.get(id);
                  const name = c?.name ?? id;
                  const sep = i > 0 ? " · " : "";
                  if (!extras.includes(id)) return `${sep}${name}`;
                  return (
                    <span key={id}>
                      {sep}
                      <span className={styles["extra"]} data-testid={`sauce-extra-${id}`}>
                        + {name}
                        <span className={styles["sr"]}> (extra)</span>
                      </span>
                    </span>
                  );
                })}
          </p>
          {picked.length > 0 && (
            <div className={styles["facts"]} data-testid="sauce-facts">
              <Allergens allergens={facts.allergens} />
              <span>
                {facts.grams} g · {facts.kcal} kcal
              </span>
            </div>
          )}
        </div>
      </div>

      <section className={styles["presets"]} aria-labelledby={`${titleId}-presets`}>
        <h3 id={`${titleId}-presets`} className={styles["label"]}>
          {pane ? "Presets" : "Start from a preset"}
        </h3>
        <PresetRow
          presets={presets}
          pane={pane}
          expanded={openRows.has("sauce-presets")}
          matchedId={matchedId}
          onPreset={onPreset}
          more={(hidden) => more("sauce-presets", hidden, "presets")}
        />
      </section>

      {pane ? (
        <div className={styles["rows"]}>
          {SLOTS.map((slot) => {
            const all = inSlot(slot);
            const key = `sauce-slot-${slot}`;
            const shown = openRows.has(key)
              ? all
              : all.filter((c, i) => i < PANE_CHIPS || picked.includes(c.id));
            const headId = `${titleId}-${slot}`;
            return (
              <div
                key={slot}
                className={styles["row"]}
                role="group"
                aria-labelledby={headId}
                data-testid={key}
              >
                <h3 id={headId} className={styles["rowHead"]}>
                  {SLOT_LABEL[slot]}
                  {filled(slot) && <Check />}
                  <span className={styles["rule"]}> {slotRule(slot)}</span>
                </h3>
                <div className={styles["chips"]} data-slot-group={slot}>
                  {shown.map(chip)}
                  {more(key, all.length - shown.length, SLOT_LABEL[slot].toLowerCase())}
                </div>
              </div>
            );
          })}
        </div>
      ) : (
        <SlotTabs
          baseId={titleId}
          active={activeSlot}
          filled={filled}
          onActive={setActiveSlot}
          panel={(slot) => (
            <>
              <p className={styles["rule"]}>{slotRule(slot)}</p>
              <div
                className={styles["chips"]}
                role="group"
                aria-label={`${SLOT_LABEL[slot]}: ${slotRule(slot).toLowerCase()}`}
                data-slot-group={slot}
              >
                {inSlot(slot).map(chip)}
                {inSlot(slot).length === 0 && (
                  <p className={styles["empty"]}>Nothing here fits your filters.</p>
                )}
              </div>
            </>
          )}
        />
      )}

      <p className={styles["hint"]} data-testid="sauce-hint">
        {hint?.text ?? ""}
      </p>
      <p className={styles["sr"]} aria-live="polite" data-testid="sauce-live">
        {said}
      </p>

      <div className={styles["bar"]}>
        <button
          type="button"
          className={`${styles["commit"]} frame-pill`}
          aria-disabled={!canCommit}
          data-commit=""
          data-testid="sauce-commit"
          onClick={commit}
        >
          Add to bowl
        </button>
      </div>
    </div>
  );
}

function Check() {
  return (
    <>
      <span aria-hidden="true"> ✓</span>
      <span className={styles["sr"]}>, picked</span>
    </>
  );
}

function PresetRow({
  presets,
  pane,
  expanded,
  matchedId,
  onPreset,
  more,
}: {
  presets: SaucePreset[];
  pane: boolean;
  expanded: boolean;
  matchedId: string | null;
  onPreset: (id: string) => void;
  more: (hidden: number) => ReactNode;
}) {
  const shown =
    pane && !expanded ? presets.filter((p, i) => i < PANE_PRESETS || p.id === matchedId) : presets;
  return (
    <div className={pane ? styles["chips"] : styles["scroller"]}>
      {shown.map((p) => (
        <SauceChip
          key={p.id}
          label={p.name}
          pressed={p.id === matchedId}
          testId={`sauce-preset-${p.id}`}
          onPress={() => {
            onPreset(p.id);
          }}
        />
      ))}
      {pane && more(presets.length - shown.length)}
    </div>
  );
}

// Slot tabs (W06 item 5): a tablist with arrow keys, Home and End, and a roving tab stop.
function SlotTabs({
  baseId,
  active,
  filled,
  onActive,
  panel,
}: {
  baseId: string;
  active: Slot;
  filled: (slot: Slot) => boolean;
  onActive: (slot: Slot) => void;
  panel: (slot: Slot) => ReactNode;
}) {
  const tabs = useRef<Partial<Record<Slot, HTMLButtonElement | null>>>({});
  const go = (slot: Slot) => {
    onActive(slot);
    tabs.current[slot]?.focus();
  };
  const onKey = (e: KeyboardEvent<HTMLDivElement>) => {
    const i = SLOTS.indexOf(active);
    const n = SLOTS.length;
    const to: Record<string, number> = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: n - 1 };
    const next = to[e.key];
    if (next === undefined) return;
    e.preventDefault();
    go(SLOTS[(next + n) % n] ?? "base");
  };
  return (
    <>
      <div className={styles["tabs"]} role="tablist" aria-label="Sauce slots" onKeyDown={onKey}>
        {SLOTS.map((slot) => (
          <button
            key={slot}
            ref={(el) => {
              tabs.current[slot] = el;
            }}
            type="button"
            role="tab"
            id={`${baseId}-tab-${slot}`}
            aria-selected={slot === active}
            aria-controls={`${baseId}-panel`}
            tabIndex={slot === active ? 0 : -1}
            className={styles["tab"]}
            data-testid={`sauce-tab-${slot}`}
            onClick={() => {
              onActive(slot);
            }}
          >
            {SLOT_LABEL[slot]}
            {filled(slot) && <Check />}
            {slot === active && <TabStroke className={styles["stroke"]} />}
          </button>
        ))}
      </div>
      <div
        role="tabpanel"
        id={`${baseId}-panel`}
        aria-labelledby={`${baseId}-tab-${active}`}
        className={styles["panel"]}
        data-testid={`sauce-slot-${active}`}
      >
        {panel(active)}
      </div>
    </>
  );
}
