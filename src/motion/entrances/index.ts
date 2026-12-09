import type { Form } from "../../contracts/domain.ts";
import type { EntranceFn, SauceEntranceFn, SauceStyle } from "../types.ts";
import { chunk, floret, grain, round, shred, slice } from "./forms.ts";
import { dollop, drizzle } from "./sauce.ts";

export const ENTRANCES: Record<Form, EntranceFn> = { grain, chunk, slice, shred, round, floret };

export const SAUCE_ENTRANCE: Record<SauceStyle, SauceEntranceFn> = { drizzle, dollop };

export { parts, recipeOf, type Recipe } from "./shared.ts";
