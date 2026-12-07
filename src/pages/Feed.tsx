// `/feed` (C9, T52): the Slop Feed (W15). The page root keeps `data-testid="page-feed"`, which the
// fixture route waits on (Ownership rule 7).
import { SlopFeed } from "../components/Feed/index.ts";
// Page styles live beside the feed, inside this task's owned folders.
import styles from "../components/Feed/Feed.module.css";

export default function FeedPage() {
  return (
    <section className={styles["page"]} data-testid="page-feed" aria-labelledby="feed-title">
      <h2 id="feed-title" className={styles["title"]}>
        The Slop Feed
      </h2>
      <SlopFeed />
    </section>
  );
}
