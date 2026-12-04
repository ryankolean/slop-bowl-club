// Contract C10 share adapter on the Web Share API (spec: Sharing > Share actions). A link falls
// back to the clipboard adapter where Web Share is missing. A dismissed share sheet rejects with an
// AbortError, which is the user's choice and reads as "cancelled", never as a failure. Node (the
// contract tests) has no navigator, so every call answers without throwing.
import { createClipboard, type ClipboardAdapter } from "./clipboard.ts";
import type { ShareAdapter } from "./types.ts";

type ShareData = { files?: File[]; title?: string; text?: string; url?: string };

export interface ShareEnv {
  navigator?: {
    share?: (data: ShareData) => Promise<void>;
    canShare?: (data: ShareData) => boolean;
  };
}

function cancelled(err: unknown): boolean {
  return typeof err === "object" && err !== null && (err as { name?: unknown }).name === "AbortError";
}

export function createShare(
  env: ShareEnv = globalThis,
  clipboard: ClipboardAdapter = createClipboard(),
): ShareAdapter {
  const nav = () => env.navigator;
  return {
    canShareFiles(files) {
      const n = nav();
      if (!n?.share || !n.canShare || files.length === 0) return false;
      try {
        return n.canShare.call(n, { files });
      } catch {
        return false;
      }
    },
    async shareFiles({ files, title, text }) {
      const n = nav();
      if (!n?.share) return "failed";
      try {
        await n.share.call(n, { files, title, text });
        return "shared";
      } catch (err) {
        return cancelled(err) ? "cancelled" : "failed";
      }
    },
    async shareLink({ title, url }) {
      const n = nav();
      if (n?.share) {
        try {
          await n.share.call(n, { title, url });
          return "shared";
        } catch (err) {
          if (cancelled(err)) return "cancelled";
          // NotAllowedError (no user activation left) and friends: the clipboard still works.
        }
      }
      return (await clipboard.copyText(url)) ? "copied" : "failed";
    },
  };
}
