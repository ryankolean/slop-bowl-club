// Fixture flags (C9) for the whole tree: the App entry provides them, pieces read what they need.
import { createContext, use } from "react";
import type { FixtureFlags } from "../../contracts/ui.ts";

const NONE: FixtureFlags = {};

export const FlagsContext = createContext<FixtureFlags>(NONE);

export function useFlags(): FixtureFlags {
  return use(FlagsContext);
}
