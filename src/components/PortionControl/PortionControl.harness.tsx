// Gallery entry for the primitives harness (dev only): a portion control at card width.
import { useState } from "react";
import type { Portion } from "../../contracts/domain.ts";
import { PortionControl } from "./PortionControl.tsx";

export default function PortionControlDemo() {
  const [value, setValue] = useState<Portion>("regular");
  return (
    <div style={{ maxWidth: "calc(var(--s-6) * 5)" }} data-testid="portion-demo">
      <PortionControl label="Portion for Chicken thigh" value={value} onChange={setValue} />
    </div>
  );
}
