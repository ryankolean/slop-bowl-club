// Dev-only routes (contract C9). main.tsx imports this only when VITE_FIXTURES is true, so
// production builds drop it with the rest of src/dev.
import type { FixtureId } from "../contracts/ui.ts";

export const DEV_FIXTURE_PREFIX = "/dev/fixture/";

export type DevRoute = { kind: "fixture"; id: FixtureId };

// A wireframe id plus optional `-<variant>` parts: lowercase letters, digits and single hyphens.
const FIXTURE_ID = /^[a-z0-9]+(?:-[a-z0-9]+)*$/;

export function matchDevRoute(pathname: string): DevRoute | null {
  if (!pathname.startsWith(DEV_FIXTURE_PREFIX)) return null;
  const id = pathname.slice(DEV_FIXTURE_PREFIX.length).replace(/\/$/, "");
  return FIXTURE_ID.test(id) ? { kind: "fixture", id } : null;
}
