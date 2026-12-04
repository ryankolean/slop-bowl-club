// `/build` and `/s/:code` (C9): the builder composed from its parts (spec, Layout; Steps and
// selection rules; Sauce station; Reveal), the shared-link load and the broken-link screen. It also
// mounts the toasts, the offline banner and the polite live region for the whole page.
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from "react";
import { unlockOnFirstGesture } from "../audio/unlock.ts";
import { Bowl } from "../components/Bowl/index.ts";
import {
  EmptyStep,
  FilterBar,
  NO_FILTERS,
  stepOptionCount,
} from "../components/FilterBar/index.ts";
import { FiltersSheet, useRemoveFiltered } from "../components/FiltersSheet/index.ts";
import { Legend, LegendButton, useLegendLayout } from "../components/Legend/index.ts";
import { OfflineBanner } from "../components/OfflineBanner/index.ts";
import { ProteinMeter } from "../components/ProteinMeter/index.ts";
import { SaucePad, SauceStation } from "../components/SauceStation/index.ts";
import { ShareSheet } from "../components/ShareSheet/index.ts";
import { BuilderLayout, useFlags, type BowlZoneState } from "../components/Shell/index.ts";
import { STEPS, stepTabId } from "../components/StepTabs/index.ts";
import { ToastHost, toast, useLimitToast } from "../components/Toast/index.ts";
import { VideoProgress } from "../components/VideoProgress/index.ts";
import { ROUTES } from "../contracts/constants.ts";
import type { Bowl as BowlData, Step } from "../contracts/domain.ts";
import { PRESETS, SAUCE_COMPONENTS } from "../data/index.ts";
import { encode } from "../lib/codec.ts";
import { filterConflicts, itemAllowed, presetAllowed } from "../lib/filters.ts";
import { getPlatform } from "../platform/index.ts";
import { useNavigate, useRoute } from "../router.ts";
import { useFilters } from "../state/filters.ts";
import { runShareAction } from "../share/actions.ts";
import { useCanExportVideo } from "../share/video/index.ts";
import { startVideo } from "../share/video/session.ts";
import { saveBowl } from "../state/myBowls.ts";
import { useBowl } from "../state/store.tsx";
import { canNext, canReveal } from "../state/selectors.ts";
import { useOverlay } from "../state/ui.ts";
import { BP } from "../styles/tokens.ts";
import { ActionBar } from "./build/ActionBar.tsx";
import { BowlNotFound } from "./build/BowlNotFound.tsx";
import { CardGrid } from "./build/CardGrid.tsx";
import { FirstVisit } from "./build/FirstVisit.tsx";
import { LiveRegion } from "./build/LiveRegion.tsx";
import { clearRebuild, rebuildPending } from "./build/rebuildReplay.ts";
import { RevealView } from "./build/RevealView.tsx";
import { ShortcutButton, ShortcutList } from "./build/ShortcutList.tsx";
import { useCrossHighlight } from "./build/useCrossHighlight.ts";
import { useMinWidth } from "./build/useMinWidth.ts";
import { useSharedCode } from "./build/useSharedCode.ts";
import { useShortcuts, type ShortcutCommand } from "./build/useShortcuts.ts";
import { useSurprise } from "./build/useSurprise.ts";
import styles from "./build/Build.module.css";

function isEmptyBowl(b: BowlData): boolean {
  return !b.base.length && !b.protein.length && !b.veg.length && !b.sauces.length;
}

function Builder({
  replay,
  onReplayed,
  holdReveal,
}: {
  replay: boolean;
  onReplayed: () => void;
  /** Leave the Reveal unmounted for this commit (a Rebuild's first, see BuildPage). */
  holdReveal: boolean;
}) {
  const { state, dispatch, derived, live } = useBowl();
  const [filters, setFilters] = useFilters();
  const [overlay, setOverlay] = useOverlay();
  const desktop = useMinWidth(BP.desktop);
  const tablet = useMinWidth(BP.tablet);
  const legendLayout = useLegendLayout();
  // The legend popover points at whichever "?" opened it: the step row's or the Reveal's.
  const legendAnchor = useRef<HTMLElement | null>(null);
  const stepLegend = useRef<HTMLButtonElement>(null);
  const shareAnchor = useRef<HTMLElement | null>(null);
  const flags = useFlags();
  const canVideo = useCanExportVideo();
  const removeFiltered = useRemoveFiltered();
  const revealed = state.revealed && derived !== null;
  const wasRevealed = useRef(revealed);

  useLimitToast(state.rejection);

  const cross = useCrossHighlight(state.bowl, state.step);
  const surprise = useSurprise(dispatch, filters);
  const [listOpen, setListOpen] = useState(false);
  const shortcutButton = useRef<HTMLButtonElement>(null);
  const onShortcut = (c: ShortcutCommand) => {
    if (c.type === "sound") {
      // The header owns the sound toggle and its pressed state, so the shortcut presses it.
      document.querySelector<HTMLButtonElement>('[data-testid="header-sound"]')?.click();
      return;
    }
    if (revealed) return;
    if (c.type === "list") {
      setListOpen(true);
      return;
    }
    if (c.type === "step") {
      const step = STEPS[c.index];
      if (step) dispatch({ type: "step", step });
      return;
    }
    // N does what the action bar's Next does: the next step, or the Reveal from the Sauce step.
    const next = STEPS[STEPS.indexOf(state.step) + 1];
    if (c.type === "next" && next) {
      if (canNext(state)) dispatch({ type: "step", step: next });
      return;
    }
    if (canReveal(state)) dispatch({ type: "reveal" });
  };
  const shortcuts = useShortcuts({
    // The desktop sauce pane sits beside the builder, so keys still work; sheets and popovers own them.
    active: (overlay === null || (desktop && overlay === "sauce")) && !listOpen,
    onCommand: onShortcut,
  });

  // Edit bowl returns focus to the last active tab (spec, Focus management).
  useEffect(() => {
    if (wasRevealed.current && !revealed) document.getElementById(stepTabId(state.step))?.focus();
    wasRevealed.current = revealed;
  }, [revealed, state.step]);

  const openLegend = () => {
    legendAnchor.current =
      document.activeElement instanceof HTMLElement ? document.activeElement : null;
    setOverlay("legend");
  };
  // From inside the filters sheet, which closes as the legend opens: point at the step row's "?".
  const openLegendFromSheet = () => {
    legendAnchor.current = stepLegend.current;
    setOverlay("legend");
  };
  const openStation = (index: number | null) => {
    dispatch({ type: "draftOpen", index });
    setOverlay("sauce");
  };
  const closeOverlay = () => {
    setOverlay(null);
  };
  const undoToast = (text: string) => {
    toast({
      text,
      hold: "long",
      undo: () => {
        dispatch({ type: "undo" });
      },
    });
  };

  const filteredIds = filterConflicts(state.bowl, filters).map((c) => c.id);
  const bowlArt = (zone: BowlZoneState) => (
    <Bowl
      bowl={state.bowl}
      live={live}
      zone={zone}
      rejection={state.rejection}
      highlight={revealed ? null : cross.wedge}
      filteredIds={filteredIds}
      onHover={cross.onWedgeHover}
      onWedge={(step: Step) => {
        // Swap from the Reveal's bowl goes back to the builder on that step.
        if (state.revealed) dispatch({ type: "edit" });
        dispatch({ type: "step", step });
      }}
    />
  );

  const stationOpen = overlay === "sauce";
  const station = (
    <SauceStation
      open={stationOpen}
      draft={state.draft}
      components={SAUCE_COMPONENTS.filter((c) => itemAllowed(c, filters))}
      presets={PRESETS.filter((p) => presetAllowed(p, filters))}
      rejection={state.rejection}
      layout={desktop ? "pane" : "sheet"}
      sauceNumber={(state.draft?.editing ?? state.bowl.sauces.length) + 1}
      onToggle={(componentId) => {
        dispatch({ type: "draftToggle", componentId });
      }}
      onPreset={(presetId) => {
        dispatch({ type: "draftPreset", presetId });
      }}
      onCommit={() => {
        dispatch({ type: "draftCommit" });
        closeOverlay();
      }}
      onClose={closeOverlay}
    />
  );
  const pane = desktop && stationOpen && !revealed ? station : undefined;

  // Only a bowl that meets every rule has a code (C3 throws otherwise), and `derived` says it does.
  const code = derived ? encode(state.bowl) : "";

  // The desktop share popover points at whichever share button opened it. Safari does not focus a
  // clicked button (focus stays on the body or the Reveal's name), so anything but a focused
  // button means "use the sheet's default anchor", Share image.
  const openShare = () => {
    const el = document.activeElement;
    shareAnchor.current = el instanceof HTMLButtonElement ? el : null;
    setOverlay("share");
  };
  // Video export (T45) is offered only where the browser can do it. Its progress ring
  // (VideoProgress) replaces the share sheet while it encodes.
  const saveVideo =
    canVideo && derived
      ? () => {
          if (overlay === "share") closeOverlay();
          void startVideo({
            code,
            bowl: state.bowl,
            derived,
            noWebShare: flags.noWebShare === true,
          });
        }
      : undefined;

  return (
    <>
      <BuilderLayout
        reveal={revealed}
        {...(pane ? { pane } : {})}
        bowl={(zone) => (
          <FirstVisit first={state.step === "base"} empty={isEmptyBowl(state.bowl)}>
            {bowlArt(zone)}
          </FirstVisit>
        )}
        meter={<ProteinMeter macros={live.macros} />}
        stepTools={
          <>
            {shortcuts.pressed && (
              <ShortcutButton
                ref={shortcutButton}
                onOpen={() => {
                  setListOpen(true);
                }}
              />
            )}
            <LegendButton ref={stepLegend} onOpen={openLegend} />
            {!tablet && (
              <FilterBar
                filters={filters}
                layout="button"
                onFilters={setFilters}
                onOpen={() => {
                  setOverlay("filters");
                }}
              />
            )}
          </>
        }
        actionBar={
          <ActionBar
            state={state}
            onStep={(step) => {
              dispatch({ type: "step", step });
            }}
            onReveal={() => {
              dispatch({ type: "reveal" });
            }}
          />
        }
      >
        {holdReveal ? null : derived && state.revealed ? (
          <RevealView
            key={surprise.revealKey}
            replay={replay || surprise.replay}
            onReplayed={surprise.replay ? surprise.onReplayed : onReplayed}
            bowl={state.bowl}
            derived={derived}
            code={code}
            servings={state.servings}
            source={state.source}
            edited={state.edited}
            saved={state.saved}
            art={bowlArt("open")}
            onOpenLegend={openLegend}
            onShareAction={(a) => {
              void runShareAction(a, {
                code,
                bowl: state.bowl,
                derived,
                noWebShare: flags.noWebShare === true,
                openSheet: openShare,
                saveVideo,
              });
            }}
            onShare={openShare}
            onServings={(n) => {
              dispatch({ type: "servings", n });
            }}
            onSave={() => {
              saveBowl(code, derived.name);
              dispatch({ type: "saved" });
              toast({ text: "Saved to My bowls" });
            }}
            onEdit={() => {
              dispatch({ type: "edit" });
            }}
            onSurprise={surprise.surprise}
            onStartOver={() => {
              dispatch({ type: "startOver" });
              undoToast("Started over");
            }}
            onRemix={() => {
              dispatch({ type: "edit" });
            }}
          />
        ) : (
          <>
            {/* Tablet and desktop: the chips wrap, so they get a full row above the cards rather
                than the 40 px step row (spec, Layout). */}
            {tablet && (
              <div className={styles["span"]}>
                <FilterBar
                  filters={filters}
                  layout="chips"
                  onFilters={setFilters}
                  onOpen={() => {
                    setOverlay("filters");
                  }}
                />
              </div>
            )}
            {/* Like a card step: an empty sauce step keeps a sauce already in the bowl (spec, Diet
                and allergens: "no sauce base" is the spec's own example of an empty step). */}
            {state.step === "sauce" &&
            stepOptionCount("sauce", filters) === 0 &&
            state.bowl.sauces.length === 0 ? (
              <div className={styles["span"]}>
                <EmptyStep
                  onClear={() => {
                    setFilters(NO_FILTERS);
                  }}
                />
              </div>
            ) : state.step === "sauce" ? (
              <div className={styles["pad"]}>
                <SaucePad
                  sauces={state.bowl.sauces}
                  presets={PRESETS.filter((p) => presetAllowed(p, filters))}
                  onOpen={openStation}
                  onQuickPick={(presetId) => {
                    dispatch({ type: "sauceAdd", presetId });
                  }}
                  onEdit={openStation}
                  onRemove={(index) => {
                    dispatch({ type: "sauceRemove", index });
                    undoToast("Removed sauce");
                  }}
                />
              </div>
            ) : (
              <CardGrid
                step={state.step}
                bowl={state.bowl}
                filters={filters}
                rejection={state.rejection}
                dispatch={dispatch}
                onFilters={setFilters}
                highlight={cross.card}
                onHover={cross.onCardHover}
              />
            )}
          </>
        )}
      </BuilderLayout>
      {!desktop && station}
      <FiltersSheet
        open={overlay === "filters"}
        bowl={state.bowl}
        step={state.step}
        filters={filters}
        onFilters={setFilters}
        onRemove={removeFiltered}
        onLegend={openLegendFromSheet}
        onClose={closeOverlay}
      />
      <ShortcutList
        open={listOpen}
        anchor={shortcutButton}
        enabled={shortcuts.enabled}
        onEnabled={shortcuts.setEnabled}
        onClose={() => {
          setListOpen(false);
        }}
      />
      <Legend
        open={overlay === "legend"}
        layout={legendLayout}
        anchor={legendAnchor}
        onClose={closeOverlay}
      />
      {derived && (
        <ShareSheet
          open={overlay === "share"}
          code={code}
          bowl={state.bowl}
          derived={derived}
          anchor={shareAnchor}
          onClose={closeOverlay}
          {...(saveVideo ? { onSaveVideo: saveVideo } : {})}
        />
      )}
    </>
  );
}

export default function BuildPage() {
  const { params } = useRoute();
  const navigate = useNavigate();
  const { state, dispatch } = useBowl();
  const flags = useFlags();
  const code = params["code"];
  const link = useSharedCode(code, dispatch);
  // The replay plays once per shared code, not every time its Reveal mounts again.
  const [replayed, setReplayed] = useState<string | null>(null);
  // Rebuild from My bowls (T39a) plays it once per Rebuild too. BuilderLayout's mount effect
  // replaces the history entry, and that navigation finishes running motion, so the Reveal waits out
  // the first commit and mounts on the next, before paint, as it does after a shared link's load.
  const pendingRebuild = state.revealed && rebuildPending(state.bowl);
  const [armed, setArmed] = useState(false);
  useLayoutEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect -- the second commit is the point: the Reveal mounts after BuilderLayout's mount effects
    if (pendingRebuild) setArmed(true);
  }, [pendingRebuild]);
  const bowl = state.bowl;
  const onReplayed = useCallback(() => {
    setReplayed(code ?? null);
    clearRebuild(bowl);
  }, [code, bowl]);

  useEffect(() => unlockOnFirstGesture(getPlatform().audio), []);

  return (
    <div className={styles["page"]} data-testid="page-build">
      <OfflineBanner offline={flags.offline === true} />
      <div className={styles["body"]}>
        {link === "broken" ? (
          <BowlNotFound
            onBuild={() => {
              // Starts fresh; a bowl already in progress can come back through Undo.
              if (!isEmptyBowl(state.bowl)) {
                dispatch({ type: "startOver" });
                toast({
                  text: "Started over",
                  hold: "long",
                  undo: () => {
                    dispatch({ type: "undo" });
                  },
                });
              }
              navigate(ROUTES.build);
            }}
          />
        ) : (
          <Builder
            replay={(link === "valid" && replayed !== code) || (pendingRebuild && armed)}
            onReplayed={onReplayed}
            holdReveal={pendingRebuild && !armed}
          />
        )}
      </div>
      <LiveRegion state={state} />
      <ToastHost />
      <VideoProgress />
    </div>
  );
}
