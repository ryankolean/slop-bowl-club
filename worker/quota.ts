// Created by T31 and owned by T33 (plan hand-off table). chargeQuota is a safe stub; quotaLevel is
// real because /api/health reports it, and keeps its signature.
import { CAPS } from "../src/contracts/constants.ts";
import type { Env } from "./env.ts";

export const __STUB__ = true;

export const chargeQuota: (
  env: Env,
  rows: number,
  image?: { bytes: number },
) => Promise<"ok" | "drop"> = () => Promise.resolve("ok");

type QuotaRow = { day: string; rows_written: number; images_count: number; images_bytes: number };

// One read of the newest row. Image totals are running totals copied forward; row writes count
// only for today. Throws on a D1 error so health can report storage.
export async function quotaLevel(env: Env, now = Date.now()): Promise<"ok" | "near" | "full"> {
  const row = await env.DB.prepare(
    "SELECT day, rows_written, images_count, images_bytes FROM quota ORDER BY day DESC LIMIT 1",
  ).first<QuotaRow>();
  if (!row) return "ok";
  const today = new Date(now).toISOString().slice(0, 10);
  const byteCap = env.IMAGES_DB ? CAPS.imageBytes.d1 : CAPS.imageBytes.r2;
  const worst = Math.max(
    (row.day === today ? row.rows_written : 0) / CAPS.d1RowsWrittenSoft,
    row.images_count / CAPS.imageObjects,
    row.images_bytes / byteCap,
  );
  return worst >= 1 ? "full" : worst > 0.8 ? "near" : "ok";
}
