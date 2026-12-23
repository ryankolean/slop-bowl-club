// @ts-check
// Turns picked originals into kits (contract C6, brand guide section 7, Run plan step 5).
//
//   npm run art:pipeline -- [--run DIR] [--picks FILE] [--out DIR] [--only id,id]
//   npm run art:pipeline -- --rerun [--run DIR] [--out DIR] [--only id,id]
//
// --run    originals, one folder per id: <id>/seed-<n>.png with mflux's seed-<n>.metadata.json
//          (default ~/slop-bowl-art/run). Originals never enter the repo.
// --picks  JSON, id -> seed, or id -> { seed, ...choices } (default <run>/picks.json).
// --rerun  takes every pick from the kit.json records already in --out instead of a picks file. The
//          originals are still read, so give --run the folder that holds them.
// --out    kits folder (default src/art/kits).
// --only   build these ids, leave the other kits as they are.
//
// The choices a pick may hold, all recorded in the kit's generation.pipeline. Places and ellipses
// are in the original's pixels; an ellipse is [center x, center y, radius x, radius y].
//   crop   [left, top, right, bottom] of the original to use
//   drop   ["#rrggbb"] colors of painted shadow the ground's fill may cross as well as the ground
//   open   [[x, y]] one place in each gap of ground or shadow that the food closes in
//   gaps   [{ at: [x, y], drop: "#rrggbb" }] a gap whose shadow has a color the food's edges come
//          close to: opened like the others, crossing that color inside this gap only
//   tilt   portions: vertical scale, 1 for art painted at the drawn look's camera (default 0.8)
//   area   bases and sauces: the ellipse the food surface fills; without it the original was
//          painted from straight above
//   rim    the bowl: the ellipse where its inner wall meets the lip
//   empty  the bowl: painted full, cleared to bare glaze
//   round  gear: clip to the fitted rim circle
//
// Base and sauce heroes are set into the empty bowl and ramekin of vessels.json. Each such kit
// records which one (`vessel`), and --rerun stops when vessels.json has moved to another seed.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from "node:fs";
import { homedir } from "node:os";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { buildKit, kindOf, vessel } from "./kit.mjs";
import { readImage } from "./image.mjs";

/** @typedef {import("./kit.mjs").Generation} Generation */
/** @typedef {import("./kit.mjs").Pipeline} Pipeline */
/** @typedef {{ seed: number } & Omit<Partial<Pipeline>, "kind">} Pick */

// Art painted from straight above is squashed to this height for the bowl's lower camera.
const TILT = 0.8;
const VESSELS = fileURLToPath(new URL("./vessels.json", import.meta.url));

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
  if (pipeline.kind === "portion") pipeline.tilt = pick.tilt ?? TILT;
  if (pick.area) pipeline.area = pick.area;
  if (pick.rim) pipeline.rim = pick.rim;
  if (pick.empty) pipeline.empty = true;
  if (pick.drop) pipeline.drop = pick.drop;
  if (pick.open) pipeline.open = pick.open;
  if (pick.gaps) pipeline.gaps = pick.gaps;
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
export function picksFromKits(out) {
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
 *   vessels?: Record<string, import("./kit.mjs").VesselPick>, log?: (line: string) => void }} a
 */
export async function runPipeline({
  run,
  picks,
  out,
  only,
  vessels = readJson(VESSELS),
  log = console.log,
}) {
  const ids = [...picks.keys()].filter((id) => !only || only.includes(id));
  if (ids.length === 0) fail("nothing to do: no picks match");
  for (const id of ids) kindOf(id);
  ids.sort((a, b) => a.localeCompare(b));
  /** @type {Partial<Record<"bowl" | "ramekin", import("./kit.mjs").Vessel>>} */
  const empties = {};
  /** @param {"bowl" | "ramekin"} name */
  const empty = async (name) => {
    const v = vessels[name];
    if (!v) return fail(`vessels.json has no ${name}`);
    const path = join(run, name, `seed-${String(v.seed)}.png`);
    if (!existsSync(path)) fail(`${name}/seed-${String(v.seed)}.png is missing in ${run}`);
    return (empties[name] ??= vessel(await readImage(path), v));
  };
  for (const id of ids) {
    const generation = generationFor(run, id, /** @type {Pick} */ (picks.get(id)));
    const original = await readImage(join(run, generation.source));
    const { kind } = generation.pipeline;
    const name = kind === "base" ? "bowl" : kind === "ramekin" ? "ramekin" : undefined;
    let into;
    if (name) {
      const seed = vessels[name]?.seed ?? fail(`vessels.json has no ${name}`);
      const was = picks.get(id)?.vessel;
      if (was && (was.id !== name || was.seed !== seed))
        fail(
          `${id} was built with ${was.id} seed ${String(was.seed)}, vessels.json now has ${name} ` +
            `seed ${String(seed)}: build it from a picks file to accept the new one`,
        );
      generation.pipeline.vessel = { id: name, seed };
      into = await empty(name);
    }
    const kit = await buildKit({ id, original, generation, ...(into ? { into } : {}) });
    const dir = join(out, id);
    rmSync(dir, { recursive: true, force: true });
    mkdirSync(dir, { recursive: true });
    for (const [name, bytes] of kit.files) writeFileSync(join(dir, name), bytes);
    writeFileSync(join(dir, "kit.json"), `${JSON.stringify(kit.sidecar, null, 2)}\n`);
    const sizes = [...kit.files].map(([n, b]) => `${n} ${(b.length / 1024).toFixed(1)} KB`);
    log(
      `${id} (${generation.pipeline.kind}, seed ${String(generation.seed)}): ${sizes.join(", ")}`,
    );
    // A place put on pale food by mistake cuts a hole too, and only its size gives it away.
    if (kit.opened.length)
      log(
        `  opened: ${kit.opened.map(({ at, px }) => `[${at.join(", ")}] ${String(px)} px`).join(", ")}`,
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
