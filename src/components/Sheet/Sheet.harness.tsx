// Gallery entry for the primitives harness (dev only). Wired like every real caller: useOverlay
// opens it and onClose pops the history entry. The `primitives-sheet` fixture shows it open.
import { useEffect } from "react";
import { DEV_FIXTURE_PREFIX } from "../../dev/routes.ts";
import { useOverlay } from "../../state/ui.ts";
import { Sheet } from "./Sheet.tsx";

const OPEN_FIXTURE = `${DEV_FIXTURE_PREFIX}primitives-sheet`;

export default function SheetDemo() {
  const [overlay, setOverlay] = useOverlay();

  useEffect(() => {
    if (location.pathname === OPEN_FIXTURE) setOverlay("filters");
  }, [setOverlay]);

  return (
    <>
      <button
        type="button"
        data-testid="sheet-demo-open"
        onClick={() => {
          setOverlay("filters");
        }}
      >
        Open sheet
      </button>
      <Sheet
        id="demo"
        label="Demo sheet"
        open={overlay === "filters"}
        onClose={() => {
          setOverlay(null);
        }}
      >
        <h2>Filters</h2>
        <p>Drag the handle down, tap outside, press Esc or go Back to close.</p>
        <button
          type="button"
          data-testid="sheet-demo-close"
          onClick={() => {
            setOverlay(null);
          }}
        >
          Done
        </button>
      </Sheet>
    </>
  );
}
