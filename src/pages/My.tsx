// `/my` (C9, T39): the bowls saved on this device (W11), the install card after the second saved
// bowl (N01 A) and the About link at the bottom (spec, Layout). Storage may be unavailable or
// corrupt (Review Focus 2): the store reads only well-formed entries, writes fall back to memory,
// and a code that no longer decodes shows greyed rather than crashing the list.
import { useMemo, useState, useSyncExternalStore } from "react";
import { InstallCard } from "../components/InstallCard/index.ts";
import { MyBowls } from "../components/MyBowls/index.ts";
import { useFlags } from "../components/Shell/index.ts";
import { ToastHost, toast } from "../components/Toast/index.ts";
import { ROUTES, STORAGE_KEYS } from "../contracts/constants.ts";
import type { SavedBowl } from "../contracts/domain.ts";
import {
  SNOOZE_MS,
  canPromptInstall,
  currentDeviceIsIos,
  installCardVisible,
  promptInstall,
  snoozeInstall,
  snoozedUntil,
  subscribeInstall,
} from "../install/index.ts";
import { decode } from "../lib/codec.ts";
import { getPlatform } from "../platform/index.ts";
import { Link, useNavigate } from "../router.ts";
import { listBowls, removeBowl } from "../state/myBowls.ts";
import { useBowl } from "../state/store.tsx";
// Page styles live beside MyBowls, inside this task's owned folders.
import styles from "../components/MyBowls/MyPage.module.css";

function shareUrl(code: string): string {
  return `${window.location.origin}${ROUTES.share.replace(":code", encodeURIComponent(code))}`;
}

function brokenCodes(bowls: SavedBowl[]): string[] {
  return bowls.filter((b) => !decode(b.code).ok).map((b) => b.code);
}

export default function MyPage() {
  const navigate = useNavigate();
  const { dispatch } = useBowl();
  const flags = useFlags();
  const [bowls, setBowls] = useState<SavedBowl[]>(listBowls);
  const [snooze, setSnooze] = useState(snoozedUntil);
  const canPrompt = useSyncExternalStore(subscribeInstall, canPromptInstall, () => false);
  const [now] = useState(Date.now);
  const standalone = flags.standalone ?? getPlatform().history.standalone();
  const ios = currentDeviceIsIos();

  const broken = useMemo(() => brokenCodes(bowls), [bowls]);

  // Only bowls that can still be rebuilt count toward "a second saved bowl".
  const showInstall = installCardVisible({
    saved: bowls.length - broken.length,
    standalone,
    snoozeUntil: snooze,
    now,
    canPrompt,
    ios,
  });

  const remove = (code: string) => {
    const current = listBowls();
    const index = current.findIndex((b) => b.code === code);
    const gone = current[index];
    removeBowl(code);
    setBowls(listBowls());
    if (!gone) return;
    toast({
      text: `Removed ${gone.name}`,
      hold: "long",
      undo: () => {
        // Back in its old place with its old date (saveBowl would re-date it to the top), and
        // without dropping anything saved since.
        const latest = listBowls();
        if (latest.some((b) => b.code === code)) return;
        latest.splice(Math.min(index, latest.length), 0, gone);
        getPlatform().storage.set("local", STORAGE_KEYS.local.myBowls, latest);
        setBowls(listBowls());
      },
    });
  };

  const rebuild = (code: string) => {
    const result = decode(code);
    if (!result.ok) return;
    dispatch({ type: "load", bowl: result.bowl, source: "saved", reveal: true });
    // It is already in My bowls, so the Reveal says so instead of offering to save it again.
    dispatch({ type: "saved" });
    navigate(ROUTES.build);
  };

  const copy = (code: string) => {
    const done = (ok: boolean) => {
      toast({ text: ok ? "Link copied" : "Couldn't copy the link" });
    };
    // C10 has no clipboard adapter, and Share (below) goes through the share adapter, which may
    // open the system sheet instead of copying. Copy link is the one plain clipboard write.
    try {
      navigator.clipboard.writeText(shareUrl(code)).then(
        () => {
          done(true);
        },
        () => {
          done(false);
        },
      );
    } catch {
      done(false);
    }
  };

  const share = (code: string) => {
    const name = bowls.find((b) => b.code === code)?.name ?? "My slop bowl";
    void getPlatform()
      .share.shareLink({ title: name, url: shareUrl(code) })
      .then((r) => {
        if (r === "copied") toast({ text: "Link copied" });
        else if (r === "failed") toast({ text: "Couldn't share the link" });
      });
  };

  return (
    <section className={styles["page"]} data-testid="page-my" aria-labelledby="my-title">
      <div className={styles["head"]}>
        <h2 id="my-title" className={styles["title"]}>
          My bowls
        </h2>
        {bowls.length > 0 && <p className={styles["lede"]}>Saved on this device only.</p>}
      </div>
      <MyBowls
        bowls={bowls}
        brokenCodes={broken}
        onOpen={rebuild}
        onRemove={remove}
        onCopy={copy}
        onShare={share}
        onBuild={() => {
          navigate(ROUTES.build);
        }}
      />
      {showInstall && (
        <InstallCard
          ios={ios && !canPrompt}
          onInstall={() => {
            void promptInstall();
          }}
          onNotNow={() => {
            const t = Date.now();
            snoozeInstall(t);
            setSnooze(t + SNOOZE_MS);
          }}
        />
      )}
      <footer className={styles["foot"]}>
        <Link to={ROUTES.about} className={styles["about"]} data-testid="my-about">
          About Slop Bowl Club
        </Link>
      </footer>
      <ToastHost />
    </section>
  );
}
