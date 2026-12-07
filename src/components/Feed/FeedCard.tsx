// One feed card (W15 item 4): the cached bowl image over a browser render, the generated name,
// kcal / P / C / F, diet, allergen tags, average spoons and the vote count. The whole card opens
// the bowl's page (W16) through its name link, stretched over the card. `GET /img` answers a family
// fallback for a bowl with no stored image, so a HEAD asks first (200 only when stored) and the
// browser render stays for every other bowl.
import { useEffect, useMemo, useState } from "react";
import { ART_VERSION } from "../../art/version.ts";
import { imageKey, type FeedItem } from "../../contracts/api.ts";
import { ROUTES } from "../../contracts/constants.ts";
import { decode } from "../../lib/codec.ts";
import { deriveBowl } from "../../lib/derive.ts";
import { Link } from "../../router.ts";
import { AllergenTags } from "../AllergenTags/index.ts";
import { BowlThumb } from "../MyBowls/BowlThumb.tsx";
import { DIET_LABEL } from "./labels.ts";
import styles from "./Feed.module.css";

export function bowlPath(id: string): string {
  return ROUTES.published.replace(":id", encodeURIComponent(id));
}

function thumbOf(code: string) {
  const r = decode(code);
  if (!r.ok) return { bowl: null, sauces: [] };
  try {
    return { bowl: r.bowl, sauces: deriveBowl(r.bowl).sauces };
  } catch {
    return { bowl: null, sauces: [] };
  }
}

const one = (n: number): string => n.toFixed(1);

export function spoonsLabel(avg: number, count: number): string {
  if (count === 0) return "No spoons yet";
  return `${one(avg)} of 5 spoons from ${String(count)} ${count === 1 ? "vote" : "votes"}`;
}

/** Five spoons, filled to the rounded average; the numbers beside them carry the exact value. */
export function SpoonScore({ avg, count }: { avg: number; count: number }) {
  const filled = Math.round(avg);
  return (
    <span className={styles["spoons"]} role="img" aria-label={spoonsLabel(avg, count)}>
      {count === 0 ? (
        <span className={styles["spoonsText"]}>No spoons yet</span>
      ) : (
        <>
          <span className={styles["spoonRow"]}>
            {[1, 2, 3, 4, 5].map((n) => (
              <span key={n} className={styles["spoon"]} data-filled={String(n <= filled)} />
            ))}
          </span>
          <span className={styles["spoonsText"]}>
            {one(avg)} ({String(count)})
          </span>
        </>
      )}
    </span>
  );
}

/** The stored image's URL once a HEAD says it exists, otherwise null. */
function useStoredImage(code: string | null): string | null {
  const [url, setUrl] = useState<string | null>(null);
  useEffect(() => {
    if (!code) return;
    const ctrl = new AbortController();
    const src = `/img/${imageKey(ART_VERSION, encodeURIComponent(code))}`;
    fetch(src, { method: "HEAD", signal: ctrl.signal }).then(
      (res) => {
        if (res.ok) setUrl(src);
      },
      () => undefined,
    );
    return () => {
      ctrl.abort();
    };
  }, [code]);
  return code ? url : null;
}

export function FeedCard({ item, image }: { item: FeedItem; image: boolean }) {
  const thumb = useMemo(() => thumbOf(item.code), [item.code]);
  const photo = useStoredImage(image ? item.code : null);
  const [shown, setShown] = useState(false);
  const { kcal, protein, carbs, fat } = item.macros;
  const r = Math.round;
  return (
    <li className={styles["card"]} data-testid={`feed-card-${item.id}`} data-feed-card="">
      <div className={styles["thumb"]} aria-hidden="true">
        <BowlThumb bowl={thumb.bowl} sauces={thumb.sauces} />
        {photo && (
          <img
            className={styles["photo"]}
            src={photo}
            alt=""
            decoding="async"
            data-shown={String(shown)}
            onLoad={() => {
              setShown(true);
            }}
          />
        )}
      </div>
      <div className={styles["body"]}>
        <h3 className={styles["name"]}>
          <Link
            to={bowlPath(item.id)}
            className={styles["link"]}
            data-testid={`feed-card-link-${item.id}`}
          >
            {item.name}
          </Link>
        </h3>
        <p className={styles["meta"]}>
          {`${String(r(kcal))} kcal · P${String(r(protein))} C${String(r(carbs))} F${String(r(fat))} · ${DIET_LABEL[item.diet]}`}
        </p>
        <div className={styles["foot"]}>
          <AllergenTags allergens={item.allergens} compact />
          <SpoonScore avg={item.avg} count={item.count} />
        </div>
      </div>
    </li>
  );
}
