// `/build` and `/s/:code` (C9): the builder composed from its parts (spec, Layout; Steps and
// selection rules; Sauce station; Reveal), the shared-link load and the broken-link screen. It also
// mounts the toasts, the offline banner and the polite live region for the whole page.
import { useCallback, useEffect, useRef, useState } from "react";
import { unlockOnFirstGesture } from "../audio/unlock.ts";
import { Bowl } from "../components/Bowl/index.ts";
import { FilterBar } from "../components/FilterBar/index.ts";
import { FiltersSheet, useRemoveFiltered } from "../components/FiltersSheet/index.ts";
import { Legend, LegendButton, useLegendLayout } from "../components/Legend/index.ts";
import { OfflineBanner } from "../components/OfflineBanner/index.ts";
import { ProteinMeter } from "../components/ProteinMeter/index.ts";
import { SaucePad, SauceStation } from "../components/SauceStation/index.ts";
import { ShareSheet } from "../components/ShareSheet/index.ts";
import { BuilderLayout, useFlags, type BowlZoneState } from "../components/Shell/index.ts";
import { stepTabId } from "../components/StepTabs/index.ts";
import { ToastHost, toast, useLimitToast } from "../components/Toast/index.ts";
import { ROUTES } from "../contracts/constants.ts";
import type { Bowl as BowlData, Step } from "../contracts/domain.ts";
import { PRESETS, SAUCE_COMPONENTS } from "../data/index.ts";
import { encode } from "../lib/codec.ts";
import { filterConflicts, itemAllowed, presetAllowed } from "../lib/filters.ts";
import { getPlatform } from "../platform/index.ts";
import { useNavigate, useRoute } from "../router.ts";
import { useFilters } from "../state/filters.ts";
import { saveBowl } from "../state/myBowls.ts";
import { useBowl } from "../state/store.tsx";
import { useOverlay } from "../state/ui.ts";
import { BP } from "../styles/tokens.ts";
import { ActionBar } from "./build/ActionBar.tsx";
import { BowlNotFound } from "./build/BowlNotFound.tsx";
import { CardGrid } from "./build/CardGrid.tsx";
import { LiveRegion } from "./build/LiveRegion.tsx";
import { RevealView } from "./build/RevealView.tsx";
import { useMinWidth } from "./build/useMinWidth.ts";
import { useSharedCode } from "./build/useSharedCode.ts";
import styles from "./build/Build.module.css";

function isEmptyBowl(b: BowlData): boolean {
  return !b.base.length && !b.protein.length && !b.veg.length && !b.sauces.length;
}

function Builder({ replay, onReplayed }: { replay: boolean; onReplayed: () => void }) {
  const { state, dispatch, derived, live } = useBowl();
  const [filters, setFilters] = useFilters();
  const [overlay, setOverlay] = useOverlay();
  const desktop = useMinWidth(BP.desktop);
  const tablet = useMinWidth(BP.tablet);
  const legendLayout = useLegendLayout();
  // The legend popover points at whichever "?" opened it: the step row's or the Reveal's.
  const legendAnchor = useRef<HTMLElement | null>(null);
  const stepLegend = useRef<HTMLButtonElement>(null);
  const removeFiltered = useRemoveFiltered();
  const revealed = state.revealed && derived !== null;
  const wasRevealed = useRef(revealed);

  useLimitToast(state.rejection);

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
      highlight={null}
      filteredIds={filteredIds}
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

  return (
    <>
      <BuilderLayout
        reveal={revealed}
        {...(pane ? { pane } : {})}
        bowl={bowlArt}
        meter={<ProteinMeter macros={live.macros} />}
        stepTools={
          <>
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
        {derived && state.revealed ? (
          <RevealView
            replay={replay}
            onReplayed={onReplayed}
            bowl={state.bowl}
            derived={derived}
            code={code}
            servings={state.servings}
            source={state.source}
            edited={state.edited}
            saved={state.saved}
            art={bowlArt("open")}
            onOpenLegend={openLegend}
            onShareAction={() => {
              setOverlay("share");
            }}
            onShare={() => {
              setOverlay("share");
            }}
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
            // T30b (SUMMIT-521) wires Surprise me with Undo through useSurprise.
            onSurprise={() => undefined}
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
            {state.step === "sauce" ? (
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
          onClose={closeOverlay}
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
  const onReplayed = useCallback(() => {
    setReplayed(code ?? null);
  }, [code]);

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
          <Builder replay={link === "valid" && replayed !== code} onReplayed={onReplayed} />
        )}
      </div>
      <LiveRegion state={state} />
      <ToastHost />
    </div>
  );
}
