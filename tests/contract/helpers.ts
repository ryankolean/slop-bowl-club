import { it } from "vitest";

/** A module that may still be a stub (see docs/factory/contracts.md, Stubs and hand-off). */
export interface MaybeStub {
  readonly __STUB__?: boolean;
}

/**
 * Contract test that is expected to fail while `mod` still exports `__STUB__`,
 * and must pass once the implementer removes the flag. The implementer never
 * edits the test itself.
 */
export function contractIt(
  // `object`, not `MaybeStub`: an implemented module exports no `__STUB__`, and
  // TypeScript's weak-type check would reject it against an all-optional type.
  mod: object,
  name: string,
  fn: () => unknown,
): void {
  if ((mod as MaybeStub).__STUB__ === true) {
    it.fails(name, fn);
  } else {
    it(name, fn);
  }
}
