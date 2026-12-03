// Contract C4 (docs/factory/contracts.md). Pure and integer-exact, so the browser, the Worker and
// Node scripts draw the same numbers from the same code.

const encoder = new TextEncoder();

// FNV-1a 32-bit over the UTF-8 bytes, unsigned. A salt hashes `code:salt`; ":" is outside the
// base64url alphabet, so a salted seed never equals a bare code's seed by construction.
export function seedFrom(code: string, salt?: string): number {
  const bytes = encoder.encode(salt === undefined ? code : `${code}:${salt}`);
  let h = 0x811c9dc5;
  for (const b of bytes) h = Math.imul(h ^ b, 0x01000193);
  return h >>> 0;
}

// The standard mulberry32 generator: values in [0, 1).
export function mulberry32(seed: number): () => number {
  let a = seed | 0;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
