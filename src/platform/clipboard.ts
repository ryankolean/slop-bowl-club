// Clipboard adapter (T36; owner decision in SUMMIT-529: nothing calls navigator.clipboard
// directly). Not part of the C10 Platform object, so a native build swaps this module on its own.
// The async Clipboard API needs a secure context and can be denied, so a hidden textarea and
// execCommand("copy") is the fallback. Never throws: callers only learn whether it worked.

export interface ClipboardAdapter {
  copyText(text: string): Promise<boolean>;
}

export interface ClipboardEnv {
  navigator?: { clipboard?: { writeText?: (text: string) => Promise<void> } };
  document?: Document;
}

function legacyCopy(doc: Document | undefined, text: string): boolean {
  if (!doc?.body) return false;
  const area = doc.createElement("textarea");
  area.value = text;
  area.setAttribute("readonly", "");
  // Off screen but still selectable; a hidden or display:none field cannot be copied from.
  area.style.position = "fixed";
  area.style.top = "0";
  area.style.left = "-9999px";
  area.style.opacity = "0";
  const active = doc.activeElement instanceof HTMLElement ? doc.activeElement : null;
  doc.body.append(area);
  try {
    area.select();
    // iOS does not select a readonly field's text through select() alone.
    area.setSelectionRange(0, text.length);
    // eslint-disable-next-line @typescript-eslint/no-deprecated -- the only copy path without the Clipboard API
    return doc.execCommand("copy");
  } catch {
    return false;
  } finally {
    area.remove();
    active?.focus({ preventScroll: true });
  }
}

export function createClipboard(env: ClipboardEnv = globalThis): ClipboardAdapter {
  return {
    async copyText(text) {
      const clip = env.navigator?.clipboard;
      if (clip?.writeText) {
        try {
          await clip.writeText.call(clip, text);
          return true;
        } catch {
          // Denied or not focused: try the legacy path below.
        }
      }
      return legacyCopy(env.document, text);
    },
  };
}

let clipboard: ClipboardAdapter | undefined;

export function getClipboard(): ClipboardAdapter {
  clipboard ??= createClipboard();
  return clipboard;
}
