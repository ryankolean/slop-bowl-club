// The picked family's leaderboard (W15 item 3; spec, Leaderboards): "Top Soy & Seitan bowls this
// week" and a disclosure for its top 10. Hidden while it loads, when it fails (the feed below still
// works) and when the family has no bowls yet.
import { useId, useState } from "react";
import type { ProteinFamily } from "../../contracts/domain.ts";
import { Link } from "../../router.ts";
import { bowlPath, spoonsLabel } from "./FeedCard.tsx";
import type { FeedWindow } from "./api.ts";
import { boardTitle } from "./labels.ts";
import type { BoardState } from "./useFeed.ts";
import styles from "./Feed.module.css";

export function Leaderboard(p: { family: ProteinFamily; window: FeedWindow; board: BoardState }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const { items, status } = p.board;
  if (status !== "ready" || items.length === 0) return null;
  const title = boardTitle(p.family, p.window);
  return (
    <section
      className={`${styles["board"]} frame-card`}
      data-testid="feed-board"
      aria-labelledby={`${id}-title`}
    >
      <div className={styles["boardHead"]}>
        <h3 id={`${id}-title`} className={styles["boardTitle"]}>
          {title}
        </h3>
        <button
          type="button"
          className={styles["boardToggle"]}
          aria-expanded={open}
          aria-controls={`${id}-list`}
          data-testid="feed-board-toggle"
          onClick={() => {
            setOpen((o) => !o);
          }}
        >
          {open ? "Hide" : `See ${String(items.length)}`}
        </button>
      </div>
      <ol
        id={`${id}-list`}
        className={styles["boardList"]}
        hidden={!open}
        data-testid="feed-board-list"
      >
        {items.map((it) => (
          <li key={it.id} className={styles["boardRow"]}>
            <Link to={bowlPath(it.id)} className={styles["boardLink"]}>
              {it.name}
            </Link>
            <span className={styles["boardScore"]}>
              <span aria-hidden="true">{it.count === 0 ? "New" : it.avg.toFixed(1)}</span>
              <span className={styles["sr"]}>{spoonsLabel(it.avg, it.count)}</span>
            </span>
          </li>
        ))}
      </ol>
    </section>
  );
}
