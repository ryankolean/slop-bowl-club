// The bowl stage (spec: Bowl composition, Animation choreography; W18, F04; contracts C6, C7, C9).
// A stack of layers in the C6 viewBox with the C6 `data-layer` ids: surface, bowl, floor-0 and
// floor-1 (bases), wedge-<n> (one topping spot each, numbered proteins then veggies in pick order and
// drawn back to front; the id predates the brand guide's spots), sauce-0 and sauce-1, steam.
// It is also an editor: each base, spot and sauce line is a button that opens the W18 popover.
import {
  Fragment,
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type MouseEvent,
  type ReactNode,
  type RefObject,
} from "react";
import {
  Base,
  BowlPhoto,
  FoodClip,
  Steam,
  Surface,
  Topping,
  badgePoint,
  floorPath,
} from "../../art/layers.tsx";
import { isCrowded, spotTransform } from "../../art/geometry.ts";
import { drawOrder, getArt } from "../../art/placement.ts";
import { SaucePour } from "../../art/sauce.tsx";
import { pourSauces, sauceTarget } from "../../art/saucePlacement.ts";
import { BOWL } from "../../art/types.ts";
import type { Bowl as BowlData, Step } from "../../contracts/domain.ts";
import type { BowlProps } from "../../contracts/ui.ts";
import { useBowl } from "../../state/store.tsx";
import { useOverlay } from "../../state/ui.ts";
import { Popover } from "../Popover/index.ts";
import { PORTION_NAME } from "../PortionControl/index.ts";
import { componentNames } from "../SauceSummary/index.ts";
import { toast } from "../Toast/index.ts";
import styles from "./Bowl.module.css";
import { PickPopover, SaucePopover } from "./BowlPopover.tsx";
import { floorItems, spotItems, type BowlItem, type SpotItem } from "./items.ts";
import { useBowlMotion } from "./useBowlMotion.ts";
import { useLeaving } from "./useLeaving.ts";

/** Which bowl part the popover is open on: a pick key (`<step>:<id>`) or `sauce:<index>`. */
export type BowlSelection = { key: string | null; set: (key: string | null) => void };

export type BowlComponentProps = BowlProps & {
  /**
   * Controlled selection. Left out, the popover opens through `useOverlay("popover")`, so Back
   * closes it. The gallery fixtures pass their own so other "popover" demos stay shut.
   */
  selection?: BowlSelection;
};

function label(bowl: BowlData, names: Map<string, string>, sauces: string[]): string {
  const parts = [...bowl.base, ...bowl.protein, ...bowl.veg].map((p) => {
    const name = (names.get(p.id) ?? p.id).toLowerCase();
    return p.portion === "regular" ? name : `${name} ${p.portion}`;
  });
  parts.push(...sauces.map((s) => s.toLowerCase()));
  return `Bowl: ${parts.length ? parts.join(", ") : "empty"}`;
}

function useSelection(
  controlled: BowlSelection | undefined,
  first: string | null,
): BowlSelection & { open: boolean } {
  const [overlay, setOverlay] = useOverlay();
  const [key, setKey] = useState<string | null>(null);
  // Opening a part sets the key and the overlay together, so the popover overlay with no key means
  // it was opened from outside: a fixture seeds it (C9 `overlay: "popover"`, W18), and App seeds it
  // in a layout effect that can run after this bowl's first render. Fall back to the first part
  // rather than hold an open overlay that shows nothing and keeps the builder's shortcuts off. Set
  // during render, so React re-renders before paint; the key is then pinned, so removing that part
  // later does not move the popover to the next one.
  if (!controlled && overlay === "popover" && key === null && first !== null) setKey(first);
  if (controlled) return { ...controlled, open: controlled.key !== null };
  return {
    key,
    open: overlay === "popover" && key !== null,
    set: (k) => {
      setKey(k);
      setOverlay(k === null ? null : "popover");
    },
  };
}

/**
 * Keeps each filter badge with its topping. The badges are drawn apart, over the sauces, so what moves or
 * hides a topping (useBowlMotion's glide, an entrance's wait, a fade) is copied to its badge before paint.
 */
function useBadgesFollow(svg: RefObject<SVGSVGElement | null>, active: boolean): void {
  useLayoutEffect(() => {
    // Not the whole bowl: the steam above the food never stops moving.
    const root = svg.current?.querySelector('[data-part="food"]');
    if (!active || !root) return;
    const follow = () => {
      for (const badge of root.querySelectorAll<SVGElement>("[data-badge]")) {
        const key = CSS.escape(badge.dataset["badge"] ?? "");
        const layer = root.querySelector<SVGGElement>(`[data-key="${key}"]`);
        const at = layer?.querySelector('[data-part="spot"]')?.getAttribute("transform");
        if (!layer || !at) continue;
        // Only what differs: writing sets off the observer again.
        if (badge.getAttribute("transform") !== at) badge.setAttribute("transform", at);
        const { opacity } = layer.style;
        if (badge.style.opacity !== opacity) badge.style.opacity = opacity;
      }
    };
    follow();
    const observer = new MutationObserver(follow);
    observer.observe(root, {
      subtree: true,
      childList: true,
      attributeFilter: ["transform", "style"],
    });
    return () => {
      observer.disconnect();
    };
  }, [svg, active]);
}

export function Bowl(p: BowlComponentProps) {
  const { dispatch } = useBowl();
  const [overlay, setOverlay] = useOverlay();
  const uid = useId().replace(/[^a-zA-Z0-9]/g, "");
  const svg = useRef<SVGSVGElement>(null);
  const wrap = useRef<HTMLDivElement>(null);
  const anchor = useRef<HTMLSpanElement>(null);
  const opener = useRef<SVGGElement | null>(null);
  const [anchorBox, setAnchorBox] = useState<{ key: string; style: CSSProperties } | null>(null);

  const floors = useMemo(() => floorItems(p.bowl), [p.bowl]);
  const spots = useMemo(() => spotItems(p.bowl), [p.bowl]);
  const items = useMemo<BowlItem[]>(() => [...floors, ...spots], [floors, spots]);
  const pours = useMemo(
    () =>
      pourSauces(
        p.bowl.sauces,
        spots.map((i) => sauceTarget({ ...i, protein: i.step === "protein" })),
      ),
    [p.bowl.sauces, spots],
  );
  const leaving = useLeaving(items);
  const filtered = new Set(p.filteredIds);
  const collapsed = p.zone === "scrolled";

  // Proteins come first among the spots, so W18 opens on its protein.
  const sel = useSelection(p.selection, (spots[0] ?? floors[0])?.key ?? null);
  const selected = sel.open ? sel.key : null;

  useBowlMotion({ scope: svg, items, spots, live: p.live, rejection: p.rejection });

  // Popover anchors to an HTML box laid over the selected part, since the primitive takes an
  // HTML anchor and the part is SVG.
  useLayoutEffect(() => {
    if (!selected || !svg.current || !wrap.current) return;
    const part = svg.current.querySelector(`[data-key="${CSS.escape(selected)}"]`);
    if (!part) return;
    // What is seen, not the whole part: a topping's front strip is a clipped image as wide as the bowl,
    // and a sauce's tap area is slid away from it.
    const seen = part.querySelector('[data-part="outline"], [data-look]') ?? part;
    const r = seen.getBoundingClientRect();
    const w = wrap.current.getBoundingClientRect();
    setAnchorBox({
      key: selected,
      style: { left: r.left - w.left, top: r.top - w.top, width: r.width, height: r.height },
    });
  }, [selected]);

  // Focus returns to the part that opened the popover. Moving on to another overlay (Edit sauce) leaves
  // focus to it. A popover opened from outside (a fixture, or T30 restoring it) has no opener: the
  // selected part stands in for it. The part that has focus also keeps it when an edit from elsewhere
  // (Undo, a filter's Remove) reorders the drawing. If either part was removed, the next one in tab
  // order takes focus, else the one before it, else the bowl, so focus never falls to the page.
  const wasOpen = useRef<string | null>(null);
  const focused = useRef<string | null>(null);
  const tabOrder = useRef<string[]>([]);
  useLayoutEffect(() => {
    const root = svg.current;
    if (!root) return;
    const buttons = [...root.querySelectorAll<SVGGElement>('[role="button"]')];
    const byKey = new Map(buttons.map((el) => [el.dataset["key"] ?? "", el]));
    const focusPart = (key: string) => {
      const n = tabOrder.current.indexOf(key);
      const near = [
        key,
        ...tabOrder.current.slice(n + 1),
        ...tabOrder.current.slice(0, Math.max(0, n)).reverse(),
      ].find((k) => byKey.has(k));
      const part = near !== undefined && !collapsed ? byKey.get(near) : undefined;
      // On the bowl itself nothing is remembered, or a later render would pull focus back from the page.
      if (!part) focused.current = null;
      (part ?? root).focus();
    };
    const last = wasOpen.current;
    if (last !== null && selected === null && overlay === null) {
      if (opener.current?.isConnected) opener.current.focus();
      else focusPart(last);
      opener.current = null;
    } else if (focused.current !== null && document.activeElement === document.body) {
      focusPart(focused.current);
    }
    wasOpen.current = selected;
    tabOrder.current = [...byKey.keys()];
  });

  const names = new Map(items.map((i) => [i.id, i.name]));
  const close = () => {
    sel.set(null);
  };
  const open = (key: string, el: SVGGElement) => {
    if (collapsed) return;
    opener.current = el;
    sel.set(key);
  };

  const buttonProps = (key: string, name: string) => ({
    "data-key": key,
    role: "button",
    tabIndex: collapsed ? -1 : 0,
    "aria-label": name,
    "aria-haspopup": "dialog" as const,
    "aria-expanded": selected === key,
    "data-selected": String(selected === key),
    onClick: (e: { currentTarget: SVGGElement }) => {
      open(key, e.currentTarget);
    },
    onKeyDown: (e: KeyboardEvent<SVGGElement>) => {
      if (e.key !== "Enter" && e.key !== " ") return;
      e.preventDefault();
      open(key, e.currentTarget);
    },
    // A blur during React's own commit is not reported, so `focused` outlives the part's removal.
    onFocus: () => {
      focused.current = key;
    },
    onBlur: () => {
      focused.current = null;
    },
    onPointerEnter: () => {
      p.onHover?.(key);
    },
    onPointerLeave: () => {
      p.onHover?.(null);
    },
  });

  const pickLabel = (i: BowlItem) =>
    `${i.name}, ${PORTION_NAME[i.portion].toLowerCase()}${filtered.has(i.id) ? ", filtered out" : ""}`;

  const clipId = (i: BowlItem, gone: boolean) =>
    `${uid}-clip-${i.key.replace(/[^a-zA-Z0-9]/g, "")}${gone ? "-out" : ""}`;

  const baseArt = floors.map((i) => i.art);

  const renderItem = (i: BowlItem, gone: boolean): ReactNode => {
    const isFiltered = filtered.has(i.id);
    const key = `${i.key}${gone ? ":out" : ""}`;
    const common = {
      "data-item": i.id,
      "data-portion": i.portion,
      "data-filtered": String(isFiltered),
      "data-highlight": String(p.highlight === i.key),
      className: styles["item"],
      ...(gone
        ? { "aria-hidden": true, "data-leaving": "true", "data-key": `${i.key}:out` }
        : buttonProps(i.key, pickLabel(i))),
    };
    if (i.kind === "floor") {
      return (
        <g key={key} data-layer={`floor-${String(i.index)}`} {...common}>
          <Base clipId={clipId(i, gone)} half={i.half} art={i.art} />
          <path d={floorPath(i.half)} className={styles["outline"]} data-part="outline" />
        </g>
      );
    }
    return (
      <g key={key} data-layer={`wedge-${String(i.index)}`} {...common}>
        <Topping
          clipId={clipId(i, gone)}
          spot={i.spot}
          portion={i.portion}
          art={i.art}
          bases={baseArt}
          outlineClass={styles["outline"]}
          crowded={isCrowded(
            i.spot,
            spots.map((o) => o.spot),
          )}
        />
      </g>
    );
  };

  /** The filter badge, drawn over the sauces, which would hide it inside its topping. */
  const renderBadge = (i: SpotItem, gone: boolean): ReactNode => {
    const at = badgePoint(i.spot, i.art, i.portion);
    const key = `${i.key}${gone ? ":out" : ""}`;
    const common = {
      "data-badge": key,
      transform: spotTransform(i.spot),
      pointerEvents: "none",
    } as const;
    return (
      <Fragment key={`badge:${key}`}>
        <circle
          {...common}
          cx={at.x}
          cy={at.y}
          r={30}
          className={styles["badge"]}
          data-testid={`bowl-badge-${i.id}`}
        />
        <text
          {...common}
          x={at.x}
          y={at.y}
          fontSize={44}
          className={styles["badgeText"]}
          aria-hidden="true"
        >
          !
        </text>
      </Fragment>
    );
  };

  // A topping on its way out keeps its old place among the others. It goes first, so that at an equal
  // height the pick order decides as it did before it left.
  const gone = leaving.filter((i) => i.kind === "spot");
  const standing = [...gone, ...spots];
  const badged = standing.flatMap((i, n) =>
    filtered.has(i.id) ? [{ item: i, gone: n < gone.length }] : [],
  );
  useBadgesFollow(svg, badged.length > 0);

  // A badge takes no taps, and what lies under it may be a sauce: a tap there still means its topping.
  const tapBadge = (e: MouseEvent<SVGSVGElement>) => {
    // The small bowl is only tapped to expand it (F02), which is the layout's to do.
    if (collapsed) return;
    const root = e.currentTarget;
    // Last drawn first: where two badges overlap, the one on top is the one tapped.
    for (const badge of [...root.querySelectorAll<SVGElement>("circle[data-badge]")].reverse()) {
      const b = badge.getBoundingClientRect();
      const r = b.width / 2;
      if (Math.hypot(e.clientX - b.x - r, e.clientY - b.y - r) > r) continue;
      const key = badge.dataset["badge"] ?? "";
      const layer = root.querySelector<SVGGElement>(
        `[role="button"][data-key="${CSS.escape(key)}"]`,
      );
      if (!layer) continue;
      e.stopPropagation();
      open(key, layer);
      return;
    }
  };

  const selItem = items.find((i) => i.key === selected);
  const sauceIndex = selected?.startsWith("sauce:") ? Number(selected.slice("sauce:".length)) : -1;
  const selSauce = p.live.sauces[sauceIndex];
  const sauceData = p.bowl.sauces[sauceIndex];

  return (
    <div ref={wrap} className={styles["stage"]} data-testid="bowl-stage" data-zone={p.zone}>
      <svg
        ref={svg}
        viewBox={`0 0 ${String(BOWL.size)} ${String(BOWL.size)}`}
        className={styles["svg"]}
        role="group"
        aria-label={label(
          p.bowl,
          names,
          p.live.sauces.map((s) => s.name),
        )}
        tabIndex={-1}
        onClickCapture={tapBadge}
        data-testid="bowl-svg"
      >
        <Surface />
        <g data-part="stage">
          <BowlPhoto art={getArt("bowl")} />
          <FoodClip id={`${uid}-food`} />
          <g data-part="food" clipPath={`url(#${uid}-food)`}>
            {floors.map((i) => renderItem(i, false))}
            {leaving.filter((i) => i.kind === "floor").map((i) => renderItem(i, true))}
            {drawOrder(standing.map((i) => i.spot)).map((n) => {
              const i = standing[n];
              return i && renderItem(i, n < gone.length);
            })}
            {p.live.sauces.slice(0, 2).map((s, i) => {
              const key = `sauce:${String(i)}`;
              const pour = pours[i];
              if (!pour) return null;
              const isFiltered = p.bowl.sauces[i]?.some((id) => filtered.has(id)) ?? false;
              return (
                <g
                  key={key}
                  data-layer={`sauce-${String(i)}`}
                  data-filtered={String(isFiltered)}
                  data-highlight={String(p.highlight === key)}
                  className={styles["item"]}
                  {...buttonProps(key, `${s.name} sauce${isFiltered ? ", filtered out" : ""}`)}
                >
                  <SaucePour pour={pour} color={s.color} outlineClass={styles["sauceOutline"]} />
                </g>
              );
            })}
            {badged.map((b) => renderBadge(b.item, b.gone))}
          </g>
          <Steam />
          {/* T60: transient set-down effects (motion/effects.ts); never in an export. */}
          <g data-fx-host="" pointerEvents="none" />
        </g>
      </svg>
      <span ref={anchor} className={styles["anchor"]} style={anchorBox?.style} aria-hidden="true" />
      <Popover
        id="bowl"
        // Opens once the anchor sits over the part, so the popover places itself against it.
        open={
          selected !== null &&
          anchorBox?.key === selected &&
          (selItem !== undefined || selSauce !== undefined)
        }
        label={selItem ? selItem.name : selSauce ? selSauce.name : "Bowl"}
        anchor={anchor}
        onClose={close}
      >
        {selItem && (
          <PickPopover
            id={selItem.id}
            name={selItem.name}
            portion={selItem.portion}
            grams={p.live.grams[selItem.step][selItem.stepIndex] ?? 0}
            filtered={filtered.has(selItem.id)}
            onPortion={(portion) => {
              dispatch({ type: "portion", step: selItem.step, id: selItem.id, portion });
            }}
            onSwap={() => {
              close();
              p.onWedge(selItem.step, selItem.id);
            }}
            onRemove={() => {
              removePick(selItem.step, selItem.id, selItem.name);
            }}
          />
        )}
        {!selItem && selSauce && (
          <SaucePopover
            index={sauceIndex}
            name={selSauce.name}
            style={selSauce.style}
            components={componentNames(sauceData ?? [])}
            onEdit={() => {
              dispatch({ type: "draftOpen", index: sauceIndex });
              if (p.selection) p.selection.set(null);
              setOverlay("sauce");
            }}
            onRemove={() => {
              close();
              dispatch({ type: "sauceRemove", index: sauceIndex });
              toast({
                text: "Removed sauce",
                hold: "long",
                undo: () => {
                  dispatch({ type: "undo" });
                },
              });
            }}
          />
        )}
      </Popover>
    </div>
  );

  function removePick(step: Step, id: string, name: string) {
    close();
    dispatch({ type: "toggle", step, id });
    toast({
      text: `Removed ${name.toLowerCase()}`,
      hold: "long",
      undo: () => {
        dispatch({ type: "undo" });
      },
    });
  }
}
