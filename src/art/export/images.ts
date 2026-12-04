// Photos for the export SVG as data URIs (spec: Sharing > Export render): an SVG drawn as an image
// cannot fetch external files. Each asset is fetched once (normally straight from the HTTP cache,
// since the live bowl already decoded it) and its data URI is kept for the session.

const cache = new Map<string, Promise<string>>();

function toDataUri(blob: Blob): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === "string") resolve(reader.result);
      else reject(new Error("inlineImages: unreadable image"));
    };
    reader.onerror = () => {
      reject(reader.error ?? new Error("inlineImages: unreadable image"));
    };
    reader.readAsDataURL(blob);
  });
}

async function load(src: string): Promise<string> {
  const res = await fetch(src);
  if (!res.ok) throw new Error(`inlineImages: ${String(res.status)} for ${src}`);
  const blob = await res.blob();
  // A missing asset can come back as the SPA's index.html with a 200: that would paint a hole.
  if (!blob.type.startsWith("image/")) throw new Error(`inlineImages: not an image: ${src}`);
  return toDataUri(blob);
}

/** Data URIs keyed by `src`, ready for renderBowlSvg's `imageData`. A failed fetch is retried next time. */
export async function inlineImages(srcs: readonly string[]): Promise<Record<string, string>> {
  const entries = await Promise.all(
    srcs.map(async (src) => {
      if (src.startsWith("data:")) return [src, src] as const;
      let p = cache.get(src);
      if (!p) {
        p = load(src);
        cache.set(src, p);
        p.catch(() => cache.delete(src));
      }
      return [src, await p] as const;
    }),
  );
  return Object.fromEntries(entries);
}
