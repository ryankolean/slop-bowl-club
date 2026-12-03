// Contract C3 safe-fake stub (docs/factory/contracts.md). Ownership passes to T13, which
// implements it and deletes __STUB__. Behavior: the spec's Steps and selection rules and Sauce
// station tables, with limits from SELECTION and SLOT_LIMITS (C1).
import type { Bowl, BuilderStep, Sauce, Slot } from "../contracts/domain.ts";

export const __STUB__ = true;

export type RuleViolation =
  | { kind: "count"; step: BuilderStep; min: number; max: number; actual: number }
  | { kind: "slot"; sauce: number; slot: Slot; min: number; max: number; actual: number }
  | { kind: "duplicate"; step: BuilderStep | "component"; id: string }
  | { kind: "unknown"; id: string };

// [] means valid. The stub reports nothing, so it never blocks a consumer's flow.
export const validateBowl: (bowl: Bowl) => RuleViolation[] = () => [];

export const validateSauce: (sauce: Sauce) => RuleViolation[] = () => [];
