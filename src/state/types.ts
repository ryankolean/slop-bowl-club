// Contract C5 (docs/factory/contracts.md). T09 owns this file; T17 implements the modules that use it.
import type {
  Bowl,
  BuilderStep,
  DerivedBowl,
  Macros,
  Portion,
  Slot,
  Step,
} from "../contracts/domain.ts";

// `at` is the state's `seq` when the rejection happened, so the UI can replay the shake.
export type Rejection = {
  target: { kind: "step"; step: BuilderStep } | { kind: "slot"; slot: Slot };
  reason: "full" | "filtered";
  at: number;
};

export type UndoEntry = { label: string; prev: BowlState };

export type BowlState = {
  bowl: Bowl;
  step: BuilderStep;
  servings: number;
  // Sauce station draft, kept when the scrim closes. `editing` is the sauce index, or null for a new one.
  draft: { components: string[]; editing: number | null } | null;
  source: "new" | "shared" | "archetype" | "surprise" | "saved";
  edited: boolean;
  saved: boolean;
  revealed: boolean;
  rejection: Rejection | null;
  undo: UndoEntry | null;
  seq: number;
};

export type BowlAction =
  | { type: "toggle"; step: Step; id: string }
  | { type: "portion"; step: Step; id: string; portion: Portion }
  | { type: "step"; step: BuilderStep }
  | { type: "draftOpen"; index: number | null }
  | { type: "draftToggle"; componentId: string }
  | { type: "draftPreset"; presetId: string }
  | { type: "draftCommit" }
  // Quick-pick preset from the Sauce step panel, without opening the station.
  | { type: "sauceAdd"; presetId: string }
  | { type: "sauceRemove"; index: number }
  // /s/:code loads with reveal: true, so it lands on the Reveal after the replay.
  | { type: "load"; bowl: Bowl; source: BowlState["source"]; reveal?: boolean }
  | { type: "reveal" }
  | { type: "edit" }
  | { type: "startOver" }
  | { type: "undo" }
  | { type: "servings"; n: number }
  | { type: "saved" };

// Mirrors C4 liveBowl(bowl) in src/lib/live.ts, declared here so state does not wait on T08.
export type LiveBowl = {
  macros: Macros;
  grams: Record<Step, number[]>;
  sauces: DerivedBowl["sauces"];
};

export type Overlay = "filters" | "legend" | "sauce" | "popover" | "share" | null;
