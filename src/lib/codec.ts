// Contract C3 safe-fake stub (docs/factory/contracts.md, wire format pinned there). Ownership
// passes to T13, which implements it and deletes __STUB__.
import type { Bowl } from "../contracts/domain.ts";
import type { RuleViolation } from "./rules.ts";

export const __STUB__ = true;

export const CODEC_VERSION = 1;
export const MAX_CODE_LEN = 96;

export type DecodeError =
  | "too_long"
  | "bad_alphabet"
  | "truncated"
  | "bad_version"
  | "unknown_code"
  | "bad_portion"
  | "trailing_bits"
  | "rules";

export class CodecError extends Error {
  violations: RuleViolation[];

  constructor(violations: RuleViolation[]) {
    super("bowl breaks the selection rules");
    this.name = "CodecError";
    this.violations = violations;
  }
}

// Throws CodecError when validateBowl fails. The stub never throws and returns "", which is
// never canonical.
export const encode: (bowl: Bowl) => string = () => "";

// The stub returns an empty bowl. Consumers gate on isCanonical, which the stub keeps false, so
// every code shows as invalid until T13 lands.
export const decode: (
  code: string,
) => { ok: true; bowl: Bowl } | { ok: false; error: DecodeError } = () => ({
  ok: true,
  bowl: { base: [], protein: [], veg: [], sauces: [] },
});

// decode ok && encode(decoded) === code.
export const isCanonical: (code: string) => boolean = () => false;
