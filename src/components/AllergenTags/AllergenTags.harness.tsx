// Gallery entry for the primitives harness (dev only): full tags, compact card tags and the empty
// row. The standalone row that opens the legend lives in the Legend entry.
import { ALLERGENS } from "../../contracts/constants.ts";
import { AllergenTags } from "./AllergenTags.tsx";

export default function AllergenTagsDemo() {
  return (
    <div style={{ display: "grid", gap: "var(--s-3)" }} data-testid="tags-demo">
      <AllergenTags allergens={[...ALLERGENS]} />
      <AllergenTags allergens={[...ALLERGENS]} compact />
      <AllergenTags allergens={[]} />
    </div>
  );
}
