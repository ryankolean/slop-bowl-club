// Gallery entry for the primitives harness (dev only). Wired like every real caller: useOverlay
// opens it and onClose pops the history entry.
import { useRef } from "react";
import { useOverlay } from "../../state/ui.ts";
import { Popover } from "./Popover.tsx";

export default function PopoverDemo() {
  const [overlay, setOverlay] = useOverlay();
  const anchor = useRef<HTMLButtonElement>(null);

  return (
    <>
      <button
        ref={anchor}
        type="button"
        data-testid="popover-demo-open"
        onClick={() => {
          setOverlay("popover");
        }}
      >
        Open popover
      </button>
      <Popover
        id="demo"
        label="Demo popover"
        anchor={anchor}
        open={overlay === "popover"}
        onClose={() => {
          setOverlay(null);
        }}
      >
        <p>Chicken thigh, regular, 150 g</p>
        <button
          type="button"
          onClick={() => {
            setOverlay(null);
          }}
        >
          Done
        </button>
      </Popover>
    </>
  );
}
