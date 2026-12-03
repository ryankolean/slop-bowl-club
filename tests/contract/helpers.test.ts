import { describe } from "vitest";
import { contractIt } from "./helpers";

describe("contractIt", () => {
  contractIt({ __STUB__: true }, "expects failure while the module is a stub", () => {
    throw new Error("stub behavior");
  });
  contractIt({}, "expects success once the stub flag is gone", () => {});
  // A real module has other exports and no flag; this must typecheck.
  contractIt({ encode: () => "" }, "accepts an implemented module", () => {});
});
