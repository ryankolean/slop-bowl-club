// Gallery entry (dev only): the Sauce step pad and the station, wired like the page will wire them
// (the real reducer holds the draft, the sheet opens through useOverlay). On the w06, w17,
// w17-empty and d01 fixture paths it starts in that fixture's state; d01 shows the desktop pane.
import { useEffect, useReducer, useState } from "react";
import type { Fixture } from "../../contracts/ui.ts";
import { PRESETS, SAUCE_COMPONENTS } from "../../data/index.ts";
import d01 from "../../dev/fixtures/d01.ts";
import w06 from "../../dev/fixtures/w06.ts";
import w17Empty from "../../dev/fixtures/w17-empty.ts";
import w17 from "../../dev/fixtures/w17.ts";
import { DEV_FIXTURE_PREFIX } from "../../dev/routes.ts";
import { reducer } from "../../state/reducer.ts";
import { useOverlay } from "../../state/ui.ts";
import { SaucePad } from "./SaucePad.tsx";
import { SauceStation } from "./SauceStation.tsx";

const BY_PATH = new Map<string, Fixture>(
  [w06, w17, w17Empty, d01].map((f) => [`${DEV_FIXTURE_PREFIX}${f.id}`, f]),
);

export default function SauceStationHarness() {
  const fixture = BY_PATH.get(location.pathname);
  const pane = fixture?.id === "d01";
  const [state, dispatch] = useReducer(reducer, fixture?.state ?? w17Empty.state);
  const [overlay, setOverlay] = useOverlay();
  const [paneOpen, setPaneOpen] = useState(pane);

  useEffect(() => {
    if (fixture?.overlay === "sauce") setOverlay("sauce");
  }, [fixture, setOverlay]);

  const open = (index: number | null) => {
    dispatch({ type: "draftOpen", index });
    if (pane) setPaneOpen(true);
    else setOverlay("sauce");
  };
  const close = () => {
    if (pane) setPaneOpen(false);
    else setOverlay(null);
  };

  const station = (
    <SauceStation
      open={overlay === "sauce"}
      draft={state.draft}
      components={[...SAUCE_COMPONENTS]}
      presets={[...PRESETS]}
      rejection={state.rejection}
      layout={pane ? "pane" : "sheet"}
      sauceNumber={(state.draft?.editing ?? state.bowl.sauces.length) + 1}
      onToggle={(componentId) => {
        dispatch({ type: "draftToggle", componentId });
      }}
      onPreset={(presetId) => {
        dispatch({ type: "draftPreset", presetId });
      }}
      onCommit={() => {
        dispatch({ type: "draftCommit" });
        close();
      }}
      onClose={close}
    />
  );

  if (pane && paneOpen) return station;

  return (
    <>
      <SaucePad
        sauces={state.bowl.sauces}
        presets={[...PRESETS]}
        onOpen={open}
        onQuickPick={(presetId) => {
          dispatch({ type: "sauceAdd", presetId });
        }}
        onEdit={open}
        onRemove={(index) => {
          dispatch({ type: "sauceRemove", index });
        }}
      />
      {!pane && station}
    </>
  );
}
