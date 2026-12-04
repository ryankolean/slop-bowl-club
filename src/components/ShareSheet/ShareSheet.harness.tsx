// Gallery entry for the primitives harness (dev only). On the w09 fixture path it covers the gallery
// with the three share outputs (W09): the story and square cards and the 1200x630 link preview,
// rendered by the real export (T35 renderCard) and shown as images. Elsewhere it offers the share
// sheet behind a button, so the gallery never renders cards for other fixtures.
import { useEffect, useState } from "react";
import type { CardKind } from "../../art/export/card.ts";
import { renderCard } from "../../art/export/card.ts";
import type { Fixture } from "../../contracts/ui.ts";
import { matchDevRoute } from "../../dev/routes.ts";
import { encode } from "../../lib/codec.ts";
import { deriveBowl } from "../../lib/derive.ts";
import { ShareSheet } from "./ShareSheet.tsx";
import styles from "./ShareSheet.module.css";

const modules = import.meta.glob<{ default: Fixture }>("../../dev/fixtures/w09.ts", {
  eager: true,
});
const W09 = Object.values(modules)[0]?.default;

const KINDS: readonly CardKind[] = ["story", "square", "preview"];
const LABEL: Record<CardKind, string> = {
  story: "Story 1080x1920",
  square: "Square 1080x1080",
  preview: "Link preview 1200x630",
};

/**
 * The visual harness waits for network idle before it measures and captures. The cards render on
 * canvases after their photos arrive, which is not network, so a tiny same-origin request every
 * 250 ms keeps the page busy until all three are shown.
 */
function useBusyUntil(done: boolean) {
  useEffect(() => {
    if (done) return;
    const id = setInterval(() => {
      void fetch(`${location.pathname}?busy`, { cache: "no-store" }).catch(() => undefined);
    }, 250);
    return () => {
      clearInterval(id);
    };
  }, [done]);
}

function Outputs({ fixture }: { fixture: Fixture }) {
  const [urls, setUrls] = useState<Partial<Record<CardKind, string>>>({});
  const [failed, setFailed] = useState(false);
  const done = failed || KINDS.every((k) => urls[k]);
  useBusyUntil(done);

  useEffect(() => {
    const bowl = fixture.state.bowl;
    const derived = deriveBowl(bowl);
    const made: string[] = [];
    const run: { live: boolean } = { live: true };
    void (async () => {
      try {
        for (const kind of KINDS) {
          const blob = await renderCard(kind, bowl, derived);
          // StrictMode runs this twice in dev: the first run stops once it is cleaned up.
          if (!run.live) return;
          const url = URL.createObjectURL(blob);
          made.push(url);
          setUrls((u) => ({ ...u, [kind]: url }));
        }
      } catch (err) {
        console.warn("w09: card render failed", err);
        if (run.live) setFailed(true);
      }
    })();
    return () => {
      run.live = false;
      for (const u of made) URL.revokeObjectURL(u);
    };
  }, [fixture]);

  return (
    <div className={styles["outputs"]} data-testid="share-outputs">
      {KINDS.map((kind) => (
        <figure key={kind} className={styles["output"]} data-kind={kind}>
          <figcaption className={styles["caption"]}>{LABEL[kind]}</figcaption>
          {urls[kind] && (
            <img
              className={styles["card"]}
              src={urls[kind]}
              alt={`${LABEL[kind]} for ${deriveBowl(fixture.state.bowl).name}`}
              data-testid={`share-outputs-${kind}`}
            />
          )}
        </figure>
      ))}
    </div>
  );
}

function SheetDemo() {
  const [open, setOpen] = useState(false);
  const bowl = W09?.state.bowl;
  if (!bowl) return null;
  return (
    <>
      <button
        type="button"
        data-testid="share-sheet-demo-open"
        onClick={() => {
          setOpen(true);
        }}
      >
        Open the share sheet
      </button>
      <ShareSheet
        open={open}
        code={encode(bowl)}
        bowl={bowl}
        derived={deriveBowl(bowl)}
        onClose={() => {
          setOpen(false);
        }}
      />
    </>
  );
}

export default function ShareSheetHarness() {
  const route = matchDevRoute(location.pathname);
  if (W09 && route?.id === W09.id) {
    return (
      <div className={styles["outputsFixture"]} data-testid="share-outputs-fixture">
        <Outputs fixture={W09} />
      </div>
    );
  }
  return <SheetDemo />;
}
