// Contract C10 download adapter: an object URL and an anchor with `download`. Safari and older
// Firefox read the URL some time after the click returns, so it is revoked only after
// REVOKE_AFTER_MS (FileSaver.js waits as long). Node (the contract tests) has no document, so it
// answers "failed" without throwing.
import type { DownloadAdapter } from "./types.ts";

export const REVOKE_AFTER_MS = 40_000;

export interface DownloadEnv {
  document?: Document;
  URL?: { createObjectURL(b: Blob): string; revokeObjectURL(u: string): void };
}

export function createDownload(env: DownloadEnv = globalThis): DownloadAdapter {
  return {
    save(blob, filename) {
      const doc = env.document;
      const urls = env.URL;
      if (!doc?.body || !urls) return Promise.resolve("failed");
      let url: string | null = null;
      try {
        url = urls.createObjectURL(blob);
        const a = doc.createElement("a");
        a.href = url;
        a.download = filename;
        a.rel = "noopener";
        a.hidden = true;
        doc.body.append(a);
        a.click();
        a.remove();
        const made = url;
        setTimeout(() => {
          urls.revokeObjectURL(made);
        }, REVOKE_AFTER_MS);
        return Promise.resolve("saved");
      } catch {
        if (url) urls.revokeObjectURL(url);
        return Promise.resolve("failed");
      }
    },
  };
}
