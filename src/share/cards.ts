// The image cards held as Blobs (spec: Sharing > Image cards): rendered once the Reveal is up, so
// a share action can hand the file over inside the user's gesture. Only the current bowl is kept;
// a failed render is forgotten, so the next ask renders it again.
import { renderCard, type CardKind } from "../art/export/card.ts";
import type { Bowl, DerivedBowl } from "../contracts/domain.ts";

export type ImageCard = Exclude<CardKind, "preview">;
export type RenderCard = (kind: CardKind, bowl: Bowl, derived: DerivedBowl) => Promise<Blob>;

type Slot = { promise: Promise<Blob>; blob: Blob | null };

let held: { code: string; slots: Map<ImageCard, Slot> } | null = null;
let render: RenderCard = renderCard;

/** Tests swap the renderer; production keeps T35's renderCard. */
export function setCardRenderer(r: RenderCard | null): void {
  render = r ?? renderCard;
  held = null;
}

function slotsFor(code: string): Map<ImageCard, Slot> {
  if (held?.code !== code) held = { code, slots: new Map() };
  return held.slots;
}

/** The card's Blob, rendering it now unless it is ready or on its way. */
export function card(
  code: string,
  bowl: Bowl,
  derived: DerivedBowl,
  kind: ImageCard,
): Promise<Blob> {
  const slots = slotsFor(code);
  const had = slots.get(kind);
  if (had) return had.promise;
  const slot: Slot = { promise: render(kind, bowl, derived), blob: null };
  slots.set(kind, slot);
  slot.promise.then(
    (blob) => {
      slot.blob = blob;
    },
    () => {
      if (slots.get(kind) === slot) slots.delete(kind);
    },
  );
  return slot.promise;
}

/** The finished Blob, or null while it renders (or after it failed). */
export function readyCard(code: string, kind: ImageCard): Blob | null {
  if (held?.code !== code) return null;
  return held.slots.get(kind)?.blob ?? null;
}

/**
 * Renders both cards one after the other, so the page never decodes two at once. A warm-up for a
 * bowl that is no longer the one held stops, so it never evicts the current bowl's cards.
 */
export async function warmCards(code: string, bowl: Bowl, derived: DerivedBowl): Promise<void> {
  for (const kind of ["story", "square"] as const) {
    if (kind !== "story" && held?.code !== code) return;
    try {
      await card(code, bowl, derived, kind);
    } catch (err) {
      // A share action asks again and shows its toast if that fails too.
      console.warn(`share: ${kind} card not ready`, err);
    }
  }
}
