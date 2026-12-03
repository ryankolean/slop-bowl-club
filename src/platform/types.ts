// Contract C10 (docs/factory/contracts.md, "C10. Platform adapters"). Every browser feature the app
// uses goes through one of these, so a Capacitor build can swap src/platform/index.ts alone.
import type { EventName } from "../contracts/constants.ts";
import type { BuilderStep, SoundName } from "../contracts/domain.ts";

export type StorageArea = "local" | "session";

export interface StorageAdapter {
  // The caller names the stored shape; C10 fixes this signature.
  // eslint-disable-next-line @typescript-eslint/no-unnecessary-type-parameters
  get<T>(area: StorageArea, key: string): T | null;
  // false when the value could not be stored. Falls back to memory when Web Storage throws.
  set(area: StorageArea, key: string, v: unknown): boolean;
  remove(area: StorageArea, key: string): void;
}

export interface ShareAdapter {
  canShareFiles(files: File[]): boolean;
  shareFiles(o: {
    files: File[];
    title: string;
    text: string;
  }): Promise<"shared" | "cancelled" | "failed">;
  shareLink(o: {
    title: string;
    url: string;
  }): Promise<"shared" | "copied" | "cancelled" | "failed">;
}

export interface DownloadAdapter {
  save(blob: Blob, filename: string): Promise<"saved" | "failed">;
}

export interface HapticsAdapter {
  tap(): void;
}

export interface AudioAdapter {
  unlock(): Promise<void>;
  play(name: SoundName): void;
  muted(): boolean;
  setMuted(m: boolean): void;
}

export interface HistoryAdapter {
  push(kind: "sheet" | "reveal", onPop: () => void): void;
  // history.back() only if the top entry is ours (scrim, Esc, swipe close).
  pop(): void;
  replaceStep(step: BuilderStep): void;
  standalone(): boolean;
}

export interface AnalyticsAdapter {
  // Dedupes per page view; one sendBeacon("/api/events") on pagehide, max 20 names; failures silent.
  track(name: EventName): void;
}

export interface Platform {
  storage: StorageAdapter;
  share: ShareAdapter;
  download: DownloadAdapter;
  haptics: HapticsAdapter;
  audio: AudioAdapter;
  history: HistoryAdapter;
  analytics: AnalyticsAdapter;
}
