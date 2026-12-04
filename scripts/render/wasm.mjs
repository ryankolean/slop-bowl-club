// @ts-check
// jsquash codecs fetch their .wasm by URL, which only works in a browser. In Node each one is
// compiled from the package's file and handed to the codec's `init`, which takes a compiled module
// in place of its Emscripten options.
import { readFile } from "node:fs/promises";
import { createRequire } from "node:module";

const require = createRequire(import.meta.url);

/** Node's WebAssembly global: the scripts' tsconfig libs leave out its value side. */
const WASM = /** @type {{ compile(bytes: Uint8Array): Promise<object> }} */ (
  Reflect.get(globalThis, "WebAssembly")
);

/** @param {(module: never) => Promise<void>} init @param {string} specifier the .wasm file */
export async function initCodec(init, specifier) {
  const bytes = await readFile(require.resolve(specifier));
  await init(/** @type {never} */ (await WASM.compile(bytes)));
}
