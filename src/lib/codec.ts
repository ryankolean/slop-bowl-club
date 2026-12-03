// Contract C3 share codec (docs/factory/contracts.md, wire format pinned there): an MSB-first bit
// stream of version, picks with portions and sorted sauce components, zero-padded to a byte and
// written as base64url without padding. The Worker decodes on every share request within a 10 ms
// CPU budget, so both directions work on one small byte buffer and read the string in place.
import type { Bowl, Pick, Portion, Sauce, Step } from "../contracts/domain.ts";
import { componentById, ingredientById, itemByCode } from "../data/index.ts";
import { type RuleViolation, validateBowl } from "./rules.ts";

// Implemented: contractIt runs these tests as plain `it`. The flag stays as `false` because
// tests/contract/helpers.ts types the module as MaybeStub, which TypeScript rejects (TS2559) for
// a module with no __STUB__ export at all.
export const __STUB__ = false;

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

const STEPS: readonly Step[] = ["base", "protein", "veg"];
const PORTIONS: readonly Portion[] = ["light", "regular", "extra"];
const B64URL = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789-_";
// Char code to 6-bit value, -1 outside the base64url alphabet.
const SEXTET = new Int8Array(128).fill(-1);
for (let i = 0; i < B64URL.length; i++) SEXTET[B64URL.charCodeAt(i)] = i;

// The worst valid bowl is 256 bits (C3), so a valid bowl always fits.
const MAX_BYTES = 32;

// Throws CodecError when validateBowl fails.
export function encode(bowl: Bowl): string {
  const violations = validateBowl(bowl);
  if (violations.length > 0) throw new CodecError(violations);

  const bytes = new Uint8Array(MAX_BYTES);
  let pos = 0;
  const put = (value: number, n: number): void => {
    for (let i = n - 1; i >= 0; i--) {
      if ((value >> i) & 1) bytes[pos >> 3] = (bytes[pos >> 3] ?? 0) | (0x80 >> (pos & 7));
      pos++;
    }
  };

  put(CODEC_VERSION, 8);
  for (const step of STEPS) {
    const picks = bowl[step];
    put(picks.length, 4);
    for (const p of picks) {
      // validateBowl guarantees each id is an ingredient of this step.
      put(ingredientById(p.id)?.code ?? 0, 8);
      put(PORTIONS.indexOf(p.portion), 2);
    }
  }
  put(bowl.sauces.length, 4);
  for (const sauce of bowl.sauces) {
    put(sauce.length, 4);
    const codes = sauce.map((id) => componentById(id)?.code ?? 0).sort((a, b) => a - b);
    for (const c of codes) put(c, 8);
  }

  const byteLen = (pos + 7) >> 3;
  const bitLen = byteLen * 8;
  let out = "";
  for (let bit = 0; bit < bitLen; bit += 6) {
    let v = 0;
    for (let k = 0; k < 6; k++) {
      const b = bit + k;
      v = (v << 1) | (b < bitLen ? ((bytes[b >> 3] ?? 0) >> (7 - (b & 7))) & 1 : 0);
    }
    out += B64URL.charAt(v);
  }
  return out;
}

// Thrown inside decode to stop at the first bad field; never escapes it.
class Fail extends Error {
  readonly error: DecodeError;

  constructor(error: DecodeError) {
    super(error);
    this.error = error;
  }
}

export function decode(code: string): { ok: true; bowl: Bowl } | { ok: false; error: DecodeError } {
  if (code.length > MAX_CODE_LEN) return { ok: false, error: "too_long" };
  for (let i = 0; i < code.length; i++) {
    const ch = code.charCodeAt(i);
    if (ch >= 128 || (SEXTET[ch] ?? -1) < 0) return { ok: false, error: "bad_alphabet" };
  }

  const totalBits = code.length * 6;
  let pos = 0;
  const bitAt = (p: number): number =>
    ((SEXTET[code.charCodeAt((p / 6) | 0)] ?? 0) >> (5 - (p % 6))) & 1;
  const take = (n: number): number => {
    if (pos + n > totalBits) throw new Fail("truncated");
    let v = 0;
    for (let i = 0; i < n; i++) v = (v << 1) | bitAt(pos++);
    return v;
  };

  try {
    const version = take(8);
    if (version !== CODEC_VERSION) return { ok: false, error: "bad_version" };

    const bowl: Bowl = { base: [], protein: [], veg: [], sauces: [] };
    for (const step of STEPS) {
      const n = take(4);
      const picks: Pick[] = bowl[step];
      for (let i = 0; i < n; i++) {
        const item = itemByCode(take(8));
        // A component, or an ingredient of another step, is not a valid pick here (C3).
        if (!item || !("step" in item) || item.step !== step) throw new Fail("unknown_code");
        const portion = PORTIONS[take(2)];
        if (!portion) throw new Fail("bad_portion");
        picks.push({ id: item.id, portion });
      }
    }
    const sauceCount = take(4);
    for (let s = 0; s < sauceCount; s++) {
      const n = take(4);
      const sauce: Sauce = [];
      for (let i = 0; i < n; i++) {
        const item = itemByCode(take(8));
        if (!item || !("slot" in item)) throw new Fail("unknown_code");
        sauce.push(item.id);
      }
      bowl.sauces.push(sauce);
    }

    // The fields need ceil(pos / 8) bytes, which base64url writes as exactly this many chars.
    const expectedLen = Math.ceil((Math.ceil(pos / 8) * 8) / 6);
    if (code.length < expectedLen) return { ok: false, error: "truncated" };
    if (code.length > expectedLen) return { ok: false, error: "trailing_bits" };
    for (let p = pos; p < totalBits; p++) {
      if (bitAt(p)) return { ok: false, error: "trailing_bits" };
    }

    if (validateBowl(bowl).length > 0) return { ok: false, error: "rules" };
    return { ok: true, bowl };
  } catch (e) {
    if (e instanceof Fail) return { ok: false, error: e.error };
    throw e;
  }
}

// decode ok && encode(decoded) === code. Decode accepts unsorted sauce components; this rejects
// them, since encode sorts.
export function isCanonical(code: string): boolean {
  const r = decode(code);
  return r.ok && encode(r.bowl) === code;
}
