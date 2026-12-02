import { describe } from "vitest";
import { contractIt } from "./helpers";

describe("contractIt", () => {
  contractIt({ __STUB__: true }, "runs as it.fails while the module is a stub", () => {
    throw new Error("stub behavior");
  });
  contractIt({}, "runs as it once the stub flag is gone", () => {});
});
