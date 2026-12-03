// Gallery entry for the primitives harness (dev only). Wired like the Build page will be: the "?"
// and a standalone tag row open the legend through useOverlay, and onClose pops the history
// entry. It opens itself on `/dev/fixture/w12` (sheet) and `w12-desktop` (popover).
import { useEffect, useRef, useState } from "react";
import type { Allergen } from "../../contracts/domain.ts";
import { DEV_FIXTURE_PREFIX } from "../../dev/routes.ts";
import { useOverlay } from "../../state/ui.ts";
import { AllergenTags } from "../AllergenTags/index.ts";
import { Legend, LegendButton, useLegendLayout } from "./Legend.tsx";

const OPEN_ON = new Set([`${DEV_FIXTURE_PREFIX}w12`, `${DEV_FIXTURE_PREFIX}w12-desktop`]);

export default function LegendDemo() {
  const [overlay, setOverlay] = useOverlay();
  const [highlight, setHighlight] = useState<Allergen | undefined>();
  const layout = useLegendLayout();
  const anchor = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (OPEN_ON.has(location.pathname.replace(/\/$/, ""))) setOverlay("legend");
  }, [setOverlay]);

  return (
    <div style={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: "var(--s-2)" }}>
      <AllergenTags
        allergens={["soy", "sesame", "gluten"]}
        onOpenLegend={(a) => {
          setHighlight(a);
          setOverlay("legend");
        }}
      />
      <LegendButton
        ref={anchor}
        onOpen={() => {
          setHighlight(undefined);
          setOverlay("legend");
        }}
      />
      <Legend
        open={overlay === "legend"}
        layout={layout}
        anchor={anchor}
        {...(highlight ? { highlight } : {})}
        onClose={() => {
          setOverlay(null);
        }}
      />
    </div>
  );
}
