import type { Form } from "../../contracts/domain.ts";
import type { EntranceFn, SauceEntranceFn, SauceStyle } from "../types.ts";
import { chunk } from "./chunk.ts";
import { floret } from "./floret.ts";
import { grain } from "./grain.ts";
import { round } from "./round.ts";
import { dollop, drizzle } from "./sauce.ts";
import { shred } from "./shred.ts";
import { slice } from "./slice.ts";

export const ENTRANCES: Record<Form, EntranceFn> = { grain, chunk, slice, shred, round, floret };

export const SAUCE_ENTRANCE: Record<SauceStyle, SauceEntranceFn> = { drizzle, dollop };

export { parsePlacement, parts, recipeOf, type Recipe } from "./shared.ts";
