// Chrome fires `beforeinstallprompt` once the app is installable, often on the first page load and
// long before anyone opens My bowls. main.tsx imports this module first so the event is caught,
// its mini-infobar held back (never a popup, spec: Install and native apps), and kept for the
// install card's button. No service worker: Chrome 108+ no longer needs one for this event.

type InstallPromptEvent = Event & {
  prompt: () => Promise<void>;
  userChoice: Promise<{ outcome: "accepted" | "dismissed" }>;
};

export type InstallOutcome = "accepted" | "dismissed" | "unavailable";

let saved: InstallPromptEvent | null = null;
const listeners = new Set<() => void>();

function emit(): void {
  for (const l of listeners) l();
}

function isPromptEvent(e: Event): e is InstallPromptEvent {
  return typeof (e as Partial<InstallPromptEvent>).prompt === "function";
}

if (typeof window !== "undefined") {
  window.addEventListener("beforeinstallprompt", (e) => {
    if (!isPromptEvent(e)) return;
    e.preventDefault();
    saved = e;
    emit();
  });
  window.addEventListener("appinstalled", () => {
    saved = null;
    emit();
  });
}

export function canPromptInstall(): boolean {
  return saved !== null;
}

export function subscribeInstall(cb: () => void): () => void {
  listeners.add(cb);
  return () => listeners.delete(cb);
}

/** Shows the saved prompt. A prompt works once; Chrome fires a fresh event when it allows another. */
export async function promptInstall(): Promise<InstallOutcome> {
  const e = saved;
  if (!e) return "unavailable";
  saved = null;
  emit();
  try {
    await e.prompt();
    return (await e.userChoice).outcome;
  } catch {
    return "unavailable";
  }
}
