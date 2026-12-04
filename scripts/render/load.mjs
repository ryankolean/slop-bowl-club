// @ts-check
// The renders in ./og.mjs import the app's art module, whose manifest imports photos with Vite's
// `?url`, so plain Node cannot import them. Plain Node scripts (the postbuild steps, the seed and
// T41's prerender) load them through Vite's module runner instead:
//   const { renderOgImage } = await loadRenders();
import { fileURLToPath } from "node:url";
import { runnerImport } from "vite";

const ROOT = fileURLToPath(new URL("../../", import.meta.url));

/** @returns {Promise<typeof import("./og.mjs")>} */
export async function loadRenders() {
  const { module } = await runnerImport(fileURLToPath(new URL("./og.mjs", import.meta.url)), {
    root: ROOT,
    configFile: false,
    logLevel: "error",
  });
  return /** @type {typeof import("./og.mjs")} */ (module);
}
