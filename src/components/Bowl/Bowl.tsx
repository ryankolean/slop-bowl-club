// The bowl stage (spec: Bowl composition, Animation choreography; W18, F04; contracts C6, C7, C9).
// A stack of layers in the C6 viewBox with the C6 `data-layer` ids: surface, bowl, floor-0 and
// floor-1 (bases), wedge-<n> (proteins, then veggies, in pick order), sauce-0 and sauce-1, steam.
// It is also an editor: each base, wedge and sauce line is a button that opens the W18 popover.
import {
  useId,
  useLayoutEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
  type ReactNode,
} from "react";
import {
  BowlPhoto,
  FloorPile,
  PieceSymbols,
  Pieces,
  Steam,
  Surface,
  WedgePile,
  floorClip,
  floorPath,
  polarXY,
  wedgeClip,
  wedgeMid,
  wedgePath,
} from "../../art/layers.tsx";
import { getArt } from "../../art/placement.ts";
import { DollopGloss, SauceStrokes } from "../../art/sauce.tsx";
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
import { floorItems, wedgeItems, type BowlItem } from "./items.ts";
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

const BADGE_INSET = 40;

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
  const wedges = useMemo(() => wedgeItems(p.bowl), [p.bowl]);
  const items = useMemo<BowlItem[]>(() => [...floors, ...wedges], [floors, wedges]);
  const leaving = useLeaving(items);
  const filtered = new Set(p.filteredIds);
  const collapsed = p.zone === "scrolled";

  // Proteins come first among the wedges, so W18 opens on its protein.
  const sel = useSelection(p.selection, (wedges[0] ?? floors[0])?.key ?? null);
  const selected = sel.open ? sel.key : null;

  useBowlMotion({ scope: svg, items, wedges, live: p.live, rejection: p.rejection });

  // Popover anchors to an HTML box laid over the selected part, since the primitive takes an
  // HTML anchor and the part is SVG.
  useLayoutEffect(() => {
    if (!selected || !svg.current || !wrap.current) return;
    const el = svg.current.querySelector(`[data-key="${CSS.escape(selected)}"]`);
    if (!el) return;
    const r = el.getBoundingClientRect();
    const w = wrap.current.getBoundingClientRect();
    setAnchorBox({
      key: selected,
      style: { left: r.left - w.left, top: r.top - w.top, width: r.width, height: r.height },
    });
  }, [selected]);

  // Focus returns to the part that opened the popover, or to the bowl when that part was removed.
  // Moving on to another overlay (Edit sauce) leaves focus to it.
  // A popover opened from outside (a fixture, or T30 restoring it) has no opener: the selected part
  // stands in for it.
  const wasOpen = useRef<string | null>(null);
  useLayoutEffect(() => {
    const last = wasOpen.current;
    if (last !== null && selected === null && overlay === null) {
      const part = svg.current?.querySelector<SVGGElement>(`[data-key="${CSS.escape(last)}"]`);
      const back = opener.current?.isConnected ? opener.current : (part ?? svg.current);
      back?.focus();
      opener.current = null;
    }
    wasOpen.current = selected;
  }, [selected, overlay]);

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
          <FloorPile clipId={clipId(i, gone)} half={i.half} portion={i.portion} art={i.art} />
          <Pieces prefix={uid} art={i.art} placements={i.placements} />
          <path d={floorPath(i.half)} className={styles["outline"]} data-part="outline" />
        </g>
      );
    }
    const badge = polarXY(wedgeMid(i.wedge), i.wedge.r1 - BADGE_INSET);
    return (
      <g key={key} data-layer={`wedge-${String(i.index)}`} {...common}>
        <WedgePile clipId={clipId(i, gone)} wedge={i.wedge} portion={i.portion} art={i.art} />
        <Pieces prefix={uid} art={i.art} placements={i.placements} />
        <path
          d={wedgePath(i.wedge)}
          fillRule="evenodd"
          className={styles["outline"]}
          data-part="outline"
        />
        {isFiltered && (
          <>
            <circle
              cx={badge.x}
              cy={badge.y}
              r={30}
              className={styles["badge"]}
              data-testid={`bowl-badge-${i.id}`}
            />
            <text
              x={badge.x}
              y={badge.y}
              fontSize={44}
              className={styles["badgeText"]}
              aria-hidden="true"
            >
              !
            </text>
          </>
        )}
      </g>
    );
  };

  const all = [...items, ...leaving];
  const withAtlas = new Map(all.filter((i) => i.art.pieces).map((i) => [i.id, i.art]));
  const dollops = p.live.sauces.filter((s) => s.style === "dollop").length;
  const glossId = `${uid}-gloss`;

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
        data-testid="bowl-svg"
      >
        <defs>
          <DollopGloss id={glossId} />
          {[...withAtlas.values()].map((art) => (
            <PieceSymbols key={art.id} prefix={uid} art={art} />
          ))}
          {items.map((i) => (
            <g key={i.key}>
              {i.kind === "wedge"
                ? wedgeClip(clipId(i, false), i.wedge)
                : floorClip(clipId(i, false), i.half)}
            </g>
          ))}
          {leaving.map((i) => (
            <g key={i.key}>
              {i.kind === "wedge"
                ? wedgeClip(clipId(i, true), i.wedge)
                : floorClip(clipId(i, true), i.half)}
            </g>
          ))}
        </defs>
        <Surface art={getArt("linen")} />
        <g data-part="stage">
          <BowlPhoto art={getArt("bowl")} clipId={`${uid}-rim`} />
          {floors.map((i) => renderItem(i, false))}
          {leaving.filter((i) => i.kind === "floor").map((i) => renderItem(i, true))}
          {wedges.map((i) => renderItem(i, false))}
          {leaving.filter((i) => i.kind === "wedge").map((i) => renderItem(i, true))}
          {p.live.sauces.slice(0, 2).map((s, i) => {
            const key = `sauce:${String(i)}`;
            return (
              <g
                key={key}
                data-layer={`sauce-${String(i)}`}
                className={styles["item"]}
                {...buttonProps(key, `${s.name} sauce`)}
              >
                <SauceStrokes
                  index={i}
                  style={s.style}
                  color={s.color}
                  bothDollops={dollops === 2}
                  glossId={glossId}
                />
              </g>
            );
          })}
          <Steam />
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
