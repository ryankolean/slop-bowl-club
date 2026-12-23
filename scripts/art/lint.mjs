// @ts-check
// `npm run art:lint`: every kit in src/art/kits holds exactly the files its kind needs, each
// within its size budget, and a sidecar that records how it was made (contract C6, brand guide
// section 7). Usage: node scripts/art/lint.mjs [--kits <dir>]
import { existsSync, readdirSync, readFileSync, statSync } from "node:fs";
import { join, resolve } from "node:path";
import { fileURLToPath } from "node:url";
import { parseArgs } from "node:util";
import { BUDGETS, KIT_FILES } from "./pipeline/budgets.mjs";
import { lastRowAlpha, readImage, SOLID } from "./pipeline/image.mjs";
import { kindOf } from "./pipeline/kit.mjs";
import { validate } from "./schema.mjs";

// The choices a kit of each kind cannot be rebuilt, or checked, without.
/** @type {Partial<Record<import("./pipeline/budgets.mjs").Kind, "tilt" | "rim" | "vessel">>} */
const NEEDS = { portion: "tilt", bowl: "rim", base: "vessel", ramekin: "vessel" };

const schema = JSON.parse(
  readFileSync(fileURLToPath(new URL("../../src/art/kit.schema.json", import.meta.url)), "utf8"),
);

/** @param {import("./pipeline/image.mjs").Image} img @returns {number[]} alpha at the 4 corners */
const corners = (img) =>
  [0, img.w - 1, (img.h - 1) * img.w, img.h * img.w - 1].map((i) => img.data[i * 4 + 3] ?? 0);

/** @param {string} dir one kit folder @param {string} id @returns {Promise<string[]>} problems */
export async function lintKit(dir, id) {
  const path = join(dir, "kit.json");
  if (!existsSync(path)) return ["kit.json is missing"];
  /** @type {any} */
  let kit;
  try {
    kit = JSON.parse(readFileSync(path, "utf8"));
  } catch (e) {
    return [`kit.json is not valid JSON: ${String(e)}`];
  }
  const errors = validate(schema, kit, "kit", schema);
  if (errors.length) return errors;
  if (kit.id !== id) errors.push(`kit.id must equal the folder name "${id}"`);
  /** @type {import("./pipeline/budgets.mjs").Kind} */
  let kind;
  try {
    kind = kindOf(id);
  } catch (e) {
    return [...errors, e instanceof Error ? e.message : String(e)];
  }
  const g = kit.generation;
  if (kit.credit.kind === "generated") {
    if (!g)
      errors.push(
        "a generated kit needs kit.generation (model, quantization, steps, size, seed, prompt, date)",
      );
    else if (kit.credit.prompt !== g.prompt)
      errors.push("kit.credit.prompt must equal kit.generation.prompt");
  }
  if (g && g.pipeline.kind !== kind)
    errors.push(`generation.pipeline.kind is ${g.pipeline.kind}, ${id} is a ${kind}`);
  const need = NEEDS[kind];
  if (g && need && g.pipeline[need] === undefined)
    errors.push(`a ${kind} kit needs generation.pipeline.${need}`);
  if (g && g.source !== `${id}/seed-${String(g.seed)}.png`)
    errors.push(`generation.source must be ${id}/seed-${String(g.seed)}.png`);

  const want = KIT_FILES[kind];
  for (const field of ["portion", "base"])
    if (kit[field] && !want.some((f) => f.file === field))
      errors.push(`a ${kind} kit has no ${field}`);
  const expected = new Set([
    "kit.json",
    ...want.flatMap(({ file }) => [`${file}.webp`, `${file}@1x.webp`]),
  ]);
  for (const name of readdirSync(dir))
    if (!expected.has(name)) errors.push(`${name} does not belong in a ${kind} kit`);

  for (const { file, budget } of want) {
    const b = BUDGETS[budget];
    const record = kit[file];
    if (!record) {
      errors.push(`kit.${file} is required for a ${kind} kit`);
      continue;
    }
    for (const [name, scale] of /** @type {[string, number][]} */ ([
      [`${file}.webp`, 1],
      [`${file}@1x.webp`, 0.5],
    ])) {
      const at = join(dir, name);
      if (!existsSync(at)) {
        errors.push(`${name} is missing`);
        continue;
      }
      const bytes = statSync(at).size;
      if (bytes > b.kb * 1024)
        errors.push(
          `${name} is ${(bytes / 1024).toFixed(1)} KB, over the ${String(b.kb)} KB budget`,
        );
      const img = await readImage(at);
      const w = Math.max(1, Math.round(record.w * scale));
      const h = Math.max(1, Math.round(record.h * scale));
      if (img.w !== w || img.h !== h)
        errors.push(
          `${name} is ${String(img.w)}x${String(img.h)}, kit.json says ${String(w)}x${String(h)}`,
        );
      if (scale === 1 && Math.max(img.w, img.h) > b.px)
        errors.push(`${name} is ${String(Math.max(img.w, img.h))} px, over ${String(b.px)} px`);
      if (scale === 1 && b.h !== undefined && (img.w !== b.px || img.h !== b.h))
        errors.push(`${name} must be ${String(b.px)} by ${String(b.h)} px`);
      if (corners(img).some((a) => a > 0))
        errors.push(`${name} is a cutout: its corners must be clear`);
      if (file === "portion" && lastRowAlpha(img) < SOLID.lint)
        errors.push(`${name} must end on a solid row: a portion rests on it`);
    }
  }
  return errors;
}

/** @param {string} kits @returns {Promise<Map<string, string[]>>} problems by kit id */
export async function lintKits(kits) {
  /** @type {Map<string, string[]>} */
  const problems = new Map();
  if (!existsSync(kits)) return problems;
  for (const id of readdirSync(kits).sort()) {
    if (!statSync(join(kits, id)).isDirectory()) continue;
    const errors = await lintKit(join(kits, id), id);
    if (errors.length) problems.set(id, errors);
  }
  return problems;
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const { values } = parseArgs({
    options: {
      kits: {
        type: "string",
        default: fileURLToPath(new URL("../../src/art/kits", import.meta.url)),
      },
    },
  });
  const kits = resolve(values.kits);
  const problems = await lintKits(kits);
  const count = existsSync(kits)
    ? readdirSync(kits).filter((d) => statSync(join(kits, d)).isDirectory()).length
    : 0;
  for (const [id, errors] of problems) console.error(`art:lint: ${id}\n  ${errors.join("\n  ")}`);
  if (problems.size) process.exit(1);
  console.log(`art:lint: ${String(count)} kits pass`);
}
