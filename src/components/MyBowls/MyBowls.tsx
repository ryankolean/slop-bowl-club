// W11: saved bowls with a thumbnail, name, date, kcal and protein, and Rebuild. A row whose code no
// longer decodes is greyed with "Can't rebuild this one" and Remove. Each valid row has a "..."
// menu with Copy link, Share and Remove. With nothing saved: the empty bowl, "Nothing yet" and
// "Build your bowl" (spec, Empty, loading and error states).
import { useMemo, useRef, useState } from "react";
import type { MyBowlsProps } from "../../contracts/ui.ts";
import type { SavedBowl } from "../../contracts/domain.ts";
import { decode } from "../../lib/codec.ts";
import { deriveBowl } from "../../lib/derive.ts";
import { useOverlay } from "../../state/ui.ts";
import { Popover } from "../Popover/index.ts";
import { BowlThumb } from "./BowlThumb.tsx";
import styles from "./MyBowls.module.css";

/** Component props beside the C9 contract: the row menu's link actions and the empty state's way out. */
export type MyBowlsExtraProps = {
  onCopy: (code: string) => void;
  onShare: (code: string) => void;
  onBuild: () => void;
};

const DATE = new Intl.DateTimeFormat(undefined, { month: "short", day: "numeric" });

type Details = { kcal: number; protein: number; bowl: ReturnType<typeof deriveBowl> } | null;

function details(code: string): { info: Details; bowl: ReturnType<typeof decode> } {
  const bowl = decode(code);
  if (!bowl.ok) return { info: null, bowl };
  try {
    const d = deriveBowl(bowl.bowl);
    return {
      info: { kcal: Math.round(d.macros.kcal), protein: Math.round(d.macros.protein), bowl: d },
      bowl,
    };
  } catch {
    return { info: null, bowl };
  }
}

function Row(p: {
  saved: SavedBowl;
  broken: boolean;
  onOpen: (code: string) => void;
  onRemove: (code: string) => void;
  onMenu: (code: string, anchor: HTMLElement) => void;
}) {
  const { code, name, savedAt } = p.saved;
  const { info, bowl } = useMemo(() => details(code), [code]);
  const broken = p.broken || !info;
  return (
    <li
      className={`${styles["row"]} frame-card`}
      data-testid={`my-bowls-row-${code}`}
      data-code={code}
      data-broken={String(broken)}
    >
      <BowlThumb bowl={!broken && bowl.ok ? bowl.bowl : null} sauces={info?.bowl.sauces ?? []} />
      <div className={styles["text"]}>
        <h3 className={styles["name"]}>{name}</h3>
        <p className={styles["meta"]}>
          {info && !p.broken
            ? `${DATE.format(savedAt)} · ${String(info.kcal)} kcal · ${String(info.protein)} g P`
            : "Can't rebuild this one"}
        </p>
      </div>
      {broken ? (
        <button
          type="button"
          className={`${styles["ghost"]} frame-pill`}
          data-testid={`my-bowls-remove-${code}`}
          aria-label={`Remove ${name}`}
          onClick={() => {
            p.onRemove(code);
          }}
        >
          Remove
        </button>
      ) : (
        <div className={styles["actions"]}>
          <button
            type="button"
            className={`${styles["primary"]} frame-pill`}
            data-testid={`my-bowls-rebuild-${code}`}
            aria-label={`Rebuild ${name}`}
            onClick={() => {
              p.onOpen(code);
            }}
          >
            Rebuild
          </button>
          <button
            type="button"
            className={styles["more"]}
            data-testid={`my-bowls-menu-${code}`}
            aria-label={`More for ${name}`}
            aria-haspopup="dialog"
            onClick={(e) => {
              p.onMenu(code, e.currentTarget);
            }}
          >
            <span aria-hidden="true">…</span>
          </button>
        </div>
      )}
    </li>
  );
}

export function MyBowls(p: MyBowlsProps & MyBowlsExtraProps) {
  const [overlay, setOverlay] = useOverlay();
  const [menu, setMenu] = useState<SavedBowl | null>(null);
  const anchor = useRef<HTMLElement | null>(null);
  const broken = new Set(p.brokenCodes);

  if (p.bowls.length === 0) {
    return (
      <section className={styles["empty"]} data-testid="my-bowls-empty" aria-labelledby="my-empty">
        <div className={styles["emptyBowl"]} aria-hidden="true">
          <BowlThumb bowl={null} sauces={[]} />
        </div>
        <h3 id="my-empty" className={styles["emptyTitle"]}>
          Nothing yet
        </h3>
        <button
          type="button"
          className={`${styles["primary"]} frame-pill`}
          data-testid="my-bowls-build"
          onClick={p.onBuild}
        >
          Build your bowl
        </button>
      </section>
    );
  }

  const close = () => {
    setOverlay(null);
  };
  const act = (fn: (code: string) => void) => () => {
    if (!menu) return;
    const { code } = menu;
    close();
    // The list may have changed under the open menu; act only on a bowl that is still there.
    if (p.bowls.some((b) => b.code === code)) fn(code);
  };

  return (
    <>
      <ul className={styles["list"]} data-testid="my-bowls">
        {p.bowls.map((b) => (
          <Row
            key={b.code}
            saved={b}
            broken={broken.has(b.code)}
            onOpen={p.onOpen}
            onRemove={p.onRemove}
            onMenu={(code, el) => {
              anchor.current = el;
              setMenu(p.bowls.find((x) => x.code === code) ?? null);
              setOverlay("popover");
            }}
          />
        ))}
      </ul>
      <Popover
        id="my-bowls-menu"
        open={overlay === "popover" && menu !== null}
        label={menu ? `${menu.name} options` : "Options"}
        anchor={anchor}
        onClose={close}
      >
        <div className={styles["menu"]}>
          <button
            type="button"
            className={styles["menuItem"]}
            data-testid={`my-bowls-menu-copy-${menu?.code ?? ""}`}
            onClick={act(p.onCopy)}
          >
            Copy link
          </button>
          <button
            type="button"
            className={styles["menuItem"]}
            data-testid={`my-bowls-menu-share-${menu?.code ?? ""}`}
            onClick={act(p.onShare)}
          >
            Share
          </button>
          <button
            type="button"
            className={styles["menuItem"]}
            data-testid={`my-bowls-menu-remove-${menu?.code ?? ""}`}
            onClick={act(p.onRemove)}
          >
            Remove
          </button>
        </div>
      </Popover>
    </>
  );
}
