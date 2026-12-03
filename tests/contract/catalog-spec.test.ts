// Contract C2 (docs/factory/contracts.md): the data matches the spec's Ingredient list tables
// tag for tag, in docs/superpowers/specs/2026-11-30-slop-bowl-club-design.md.
import { describe, expect, it } from "vitest";
import type { Ingredient, Step } from "../../src/contracts/domain.ts";
import {
  ARCHETYPES,
  INGREDIENTS,
  PRESETS,
  REGISTRY,
  SAUCE_COMPONENTS,
} from "../../src/data/index.ts";
import spec from "../../docs/superpowers/specs/2026-11-30-slop-bowl-club-design.md?raw";

function section(text: string, start: string, end: string): string {
  const from = text.indexOf(start);
  const to = text.indexOf(end, from + start.length);
  if (from < 0 || to < 0) throw new Error(`spec section not found: ${start}`);
  return text.slice(from, to);
}

// The first markdown table after `heading`, as rows of trimmed cells with backticks removed.
function table(text: string, heading: string): Record<string, string>[] {
  const at = text.indexOf(heading);
  if (at < 0) throw new Error(`spec table not found: ${heading}`);
  const lines = text.slice(at).split("\n");
  const first = lines.findIndex((l) => l.startsWith("|"));
  const rows: string[][] = [];
  for (const line of lines.slice(first)) {
    if (!line.startsWith("|")) break;
    rows.push(
      line
        .split("|")
        .slice(1, -1)
        .map((c) => c.trim().replaceAll("`", "")),
    );
  }
  const [header, , ...body] = rows;
  if (!header) throw new Error(`empty spec table: ${heading}`);
  return body.map((cells) => Object.fromEntries(header.map((h, i) => [h, cells[i] ?? ""])));
}

const list = (cell: string): string[] =>
  cell === "" || cell === "none" ? [] : cell.split(",").map((s) => s.trim());

const tagged = section(spec, "### Ingredient list (tagged)", "### Macro sanity");
const stepTables: [Step, string][] = [
  ["base", "**Bases**"],
  ["protein", "**Proteins**"],
  ["veg", "**Veggies**"],
];
const componentRows = table(tagged, "**Sauce components**");
const presetRows = table(tagged, "Preset recipes");
const archetypeRows = table(tagged, "Archetypes (12)");

describe("C2 data matches the spec's Ingredient list", () => {
  for (const [step, heading] of stepTables) {
    it(`matches every ${step} row tag for tag, in table order`, () => {
      const rows = table(tagged, heading);
      const data = INGREDIENTS.filter((i) => i.step === step);
      expect(data.map((i) => i.id)).toEqual(rows.map((r) => r["id"]));
      for (const [n, row] of rows.entries()) {
        const i = data[n] as Ingredient;
        expect(
          {
            name: i.name,
            family: i.family ?? "",
            foodType: i.foodType,
            prep: i.prep,
            form: i.form,
            diet: i.diet,
            allergens: i.allergens,
            aisle: i.grocerySection,
          },
          i.id,
        ).toEqual({
          name: row["Item"],
          family: row["Group"] ?? "",
          foodType: row["Food type"],
          prep: row["Prep"],
          form: row["Form"],
          diet: row["Diet"],
          allergens: list(row["Allergens"] ?? ""),
          aisle: row["Aisle"],
        });
      }
    });
  }

  it("matches every sauce component row, in table order", () => {
    expect(SAUCE_COMPONENTS.map((c) => c.id)).toEqual(componentRows.map((r) => r["id"]));
    for (const [n, row] of componentRows.entries()) {
      const c = SAUCE_COMPONENTS[n];
      if (!c) throw new Error(`missing component ${row["id"]}`);
      // The table disambiguates the two honeys with "(base)"; the slot already says which.
      expect(
        {
          name: c.name,
          slot: c.slot,
          style: c.style ?? "",
          diet: c.diet,
          allergens: c.allergens,
          aisle: c.grocerySection,
        },
        c.id,
      ).toEqual({
        name: (row["Component"] ?? "").replace(/ \(base\)$/, ""),
        slot: row["Slot"],
        style: row["Style"],
        diet: row["Diet"],
        allergens: list(row["Allergens"] ?? ""),
        aisle: row["Aisle"],
      });
    }
  });

  it("matches each component's 'Used by presets' column", () => {
    for (const row of componentRows) {
      const id = row["id"] ?? "";
      const users = PRESETS.filter((p) => p.components.includes(id)).map((p) =>
        p.name.toLowerCase(),
      );
      const cell = row["Used by presets"] ?? "";
      const count = /^(\d+) presets$/.exec(cell);
      if (count) expect(users, id).toHaveLength(Number(count[1]));
      else expect(users.sort(), id).toEqual(list(cell).sort());
    }
  });

  it("matches every preset recipe, in catalog order", () => {
    expect(PRESETS.map((p) => p.name)).toEqual(presetRows.map((r) => r["Preset"]));
    for (const [n, row] of presetRows.entries()) {
      const expected = list(row["Components"] ?? "").map((c) => `s-${c}`);
      expect(PRESETS[n]?.components, row["Preset"]).toEqual(expected);
    }
  });

  it("matches every archetype row, in table order", () => {
    expect(ARCHETYPES.map((a) => a.name)).toEqual(archetypeRows.map((r) => r["Archetype"]));
    // The table names items loosely ("fajita peppers", "carrot"); each term must pick out
    // exactly one item of its step.
    const resolve = (step: Step, term: string): string => {
      const hits = INGREDIENTS.filter(
        (i) => i.step === step && i.name.toLowerCase().includes(term.toLowerCase()),
      );
      expect(hits, `${step} ${term}`).toHaveLength(1);
      return hits[0]?.id ?? "";
    };
    const columns: [Step, string][] = [
      ["base", "Base"],
      ["protein", "Protein"],
      ["veg", "Veggies"],
    ];
    for (const [n, row] of archetypeRows.entries()) {
      const bowl = ARCHETYPES[n]?.bowl;
      for (const [step, column] of columns) {
        const ids = list(row[column] ?? "").map((t) => resolve(step, t));
        expect(
          bowl?.[step].map((p) => p.id),
          `${row["Archetype"]} ${step}`,
        ).toEqual(ids);
      }
      const preset = PRESETS.find((p) => p.name.toLowerCase() === row["Sauce"]?.toLowerCase());
      expect(preset, row["Archetype"]).toBeDefined();
      expect(bowl?.sauces, row["Archetype"]).toEqual([preset?.components]);
    }
  });

  it("assigns codes in table order: ingredients first, then sauce components", () => {
    const tableIds = [
      ...stepTables.flatMap(([, heading]) => table(tagged, heading).map((r) => r["id"])),
      ...componentRows.map((r) => r["id"]),
    ];
    expect(REGISTRY.map((r) => r.id)).toEqual(tableIds);
  });
});
