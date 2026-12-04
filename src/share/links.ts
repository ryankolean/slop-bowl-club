// The bowl's public link and the names of the files it is saved as (spec: Sharing > Link).
import { ROUTES, SITE_ORIGIN } from "../contracts/constants.ts";
import type { CardKind } from "../art/export/card.ts";

/** The site origin the link points at: the configured one, else this page's. */
export function siteOrigin(): string {
  // `||`: an empty VITE_SITE_ORIGIN must fall back too.
  const origin = SITE_ORIGIN || (typeof location === "undefined" ? "" : location.origin);
  return origin.replace(/\/$/, "");
}

export function shareUrl(code: string): string {
  return `${siteOrigin()}${ROUTES.share.replace(":code", code)}`;
}

/** "the-gochujang-goblin-story.png": readable in a downloads folder, safe on every file system. */
export function cardFilename(name: string, kind: Exclude<CardKind, "preview">): string {
  const slug = name
    .normalize("NFKD")
    .replace(/[̀-ͯ]/g, "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");
  return `${slug || "slop-bowl"}-${kind}.png`;
}
