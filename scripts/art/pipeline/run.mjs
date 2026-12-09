// @ts-check
// Turns picked originals into kits (contract C6, brand guide section 7, Run plan step 5).
//
//   npm run art:pipeline -- [--run DIR] [--picks FILE] [--out DIR] [--only id,id]
//   npm run art:pipeline -- --rerun [--run DIR] [--out DIR] [--only id,id]
//
// --run    originals, one folder per id: <id>/seed-<n>.png with mflux's seed-<n>.metadata.json
//          (default ~/slop-bowl-art/run). Originals never enter the repo.
// --picks  JSON, id -> seed, or id -> { seed, crop?, round?, normalize?, contrast? } for an item
//          that needs a crop, the rim clip (the sauce cup) or the linen's color target
//          (default <run>/picks.json).
// --rerun  takes every pick from the kit.json records already in --out, so the kits rebuild from
//          their recorded inputs alone.
// --out    kits folder (default src/art/kits).
// Linen is built first: portion and ramekin heroes sit on it. Without a linen pick, the linen kit
// in --out is used.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { buildKit, kindOf } from "./kit.mjs";
import { readImage } from "./image.mjs";

/** @typedef {import("./kit.mjs").Generation} Generation */
/** @typedef {import("./kit.mjs").Pipeline} Pipeline */
/** @typedef {{ seed: number } & Omit<Partial<Pipeline>, "kind">} Pick */

/** @param {string} message @returns {never} */
function fail(message) {
  throw new Error(`art:pipeline: ${message}`);
}

/** @param {string} path */
const readJson = (path) => JSON.parse(readFileSync(path, "utf8"));

/**
 * The recorded generation for one original: mflux's metadata plus the pipeline choices.
 * @param {string} run @param {string} id @param {Pick} pick @returns {Generation}
 */
export function generationFor(run, id, pick) {
  const source = `${id}/seed-${String(pick.seed)}.png`;
  const metaPath = [".metadata.json", ".json"]
    .map((ext) => join(run, id, `seed-${String(pick.seed)}${ext}`))
    .find((p) => existsSync(p));
  if (!existsSync(join(run, source))) fail(`${source} is missing in ${run}`);
  if (!metaPath) fail(`${id}/seed-${String(pick.seed)}.metadata.json is missing in ${run}`);
  const m = readJson(metaPath);
  const need = [
    "base_model",
    "quantize",
    "steps",
    "width",
    "height",
    "seed",
    "prompt",
    "created_at",
  ];
  const missing = need.filter((k) => m[k] === undefined || m[k] === null);
  if (!(m.model ?? m.model_path)) missing.push("model");
  if (missing.length) fail(`${metaPath} lacks ${missing.join(", ")}`);
  if (m.seed !== pick.seed)
    fail(`${metaPath} records seed ${String(m.seed)}, picked ${String(pick.seed)}`);
  /** @type {Pipeline} */
  const pipeline = { kind: kindOf(id) };
  if (pick.crop) pipeline.crop = pick.crop;
  if (pick.round) pipeline.round = true;
  if (pick.normalize) pipeline.normalize = pick.normalize;
  if (pick.contrast !== undefined) pipeline.contrast = pick.contrast;
  return {
    model: m.model ?? m.model_path,
    baseModel: m.base_model,
    quantize: m.quantize,
    steps: m.steps,
    width: m.width,
    height: m.height,
    seed: m.seed,
    prompt: m.prompt,
    date: String(m.created_at).slice(0, 10),
    source,
    pipeline,
  };
}

/** @param {string} out @returns {Map<string, Pick>} picks rebuilt from the kit records */
function picksFromKits(out) {
  /** @type {Map<string, Pick>} */
  const picks = new Map();
  if (!existsSync(out)) return picks;
  for (const id of readdirSync(out).sort()) {
    const path = join(out, id, "kit.json");
    if (!existsSync(path)) continue;
    const g = readJson(path).generation;
    if (!g) fail(`${path} has no generation record to rerun from`);
    // The kind comes from the catalog on every run, so it is not part of a pick.
    const rest = { ...g.pipeline };
    delete rest.kind;
    picks.set(id, { seed: g.seed, ...rest });
  }
  return picks;
}

/**
 * @param {{ run: string, picks: Map<string, Pick>, out: string, only?: string[],
 *   log?: (line: string) => void }} a
 */
export async function runPipeline({ run, picks, out, only, log = console.log }) {
  const ids = [...picks.keys()].filter((id) => !only || only.includes(id));
  if (ids.length === 0) fail("nothing to do: no picks match");
  for (const id of ids) kindOf(id);
  // Linen first: the heroes need it.
  ids.sort((a, b) => Number(b === "linen") - Number(a === "linen") || a.localeCompare(b));
  /** @type {import("./image.mjs").Image | null} */
  let linen = null;
  if (!ids.includes("linen") && picks.has("linen")) {
    // A partial run (--only) composites on the linen rebuilt from its original, as the full run
    // did, without rewriting the linen kit.
    const g = generationFor(run, "linen", /** @type {Pick} */ (picks.get("linen")));
    const tile = await buildKit({
      id: "linen",
      original: await readImage(join(run, g.source)),
      generation: g,
    });
    linen = tile.tile ?? null;
  } else if (!ids.includes("linen") && existsSync(join(out, "linen", "hero.webp")))
    linen = await readImage(join(out, "linen", "hero.webp"));
  for (const id of ids) {
    const generation = generationFor(run, id, /** @type {Pick} */ (picks.get(id)));
    const original = await readImage(join(run, generation.source));
    const kit = await buildKit({ id, original, generation, linen });
    if (kit.tile) linen = kit.tile;
    const dir = join(out, id);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    for (const [name, bytes] of kit.files) writeFileSync(join(dir, name), bytes);
    writeFileSync(join(dir, "kit.json"), `${JSON.stringify(kit.sidecar, null, 2)}\n`);
    const sizes = [...kit.files].map(([n, b]) => `${n} ${(b.length / 1024).toFixed(1)} KB`);
    log(
      `${id} (${generation.pipeline.kind}, seed ${String(generation.seed)}): ${sizes.join(", ")}`,
    );
  }
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      run: { type: "string", default: join(homedir(), "slop-bowl-art", "run") },
      picks: { type: "string" },
      out: {
        type: "string",
        default: fileURLToPath(new URL("../../../src/art/kits", import.meta.url)),
      },
      only: { type: "string" },
      rerun: { type: "boolean", default: false },
    },
  });
  const run = resolve(values.run);
  const out = resolve(values.out);
  try {
    /** @type {Map<string, Pick>} */
    let picks;
    if (values.rerun) picks = picksFromKits(out);
    else {
      const file = resolve(values.picks ?? join(run, "picks.json"));
      if (!existsSync(file)) fail(`no picks file at ${file}`);
      picks = new Map(
        Object.entries(readJson(file)).map(([id, p]) => [
          id,
          typeof p === "number" ? { seed: p } : p,
        ]),
      );
    }
    await runPipeline({
      run,
      picks,
      out,
      ...(values.only ? { only: values.only.split(",") } : {}),
    });
  } catch (e) {
    console.error(e instanceof Error ? e.message : String(e));
    process.exit(1);
  }
}
