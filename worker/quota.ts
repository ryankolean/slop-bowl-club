// Free-tier caps in the D1 `quota` table (spec, Security and abuse, Global caps). quotaLevel is
// read by /api/health and keeps its signature.
import { CAPS } from "../src/contracts/constants.ts";
import type { Env } from "./env.ts";

// Events drop at the soft cap; image uploads stop 20k rows later, leaving the rest of the 100k
// daily free writes for ratings and publishes.
export const IMAGE_ROWS_STOP = CAPS.d1RowsWrittenSoft + 20_000;

const byteCap = (env: Env): number => (env.IMAGES_DB ? CAPS.imageBytes.d1 : CAPS.imageBytes.r2);

// One atomic statement. A new day's row copies the image running totals forward from the newest
// row; the cap sits in both WHERE clauses, so a refused charge writes nothing. ?5 is the row stop
// for today, ?6 the object cap (or -1 for a rows-only charge), ?7 the byte cap.
const latest = (col: string): string =>
  `COALESCE((SELECT ${col} FROM quota ORDER BY day DESC LIMIT 1), 0)`;
const CHARGE = `
INSERT INTO quota (day, rows_written, images_count, images_bytes)
SELECT ?1, ?2, ${latest("images_count")} + ?3, ${latest("images_bytes")} + ?4
WHERE ?6 < 0 OR (${latest("images_count")} < ?6 AND ${latest("images_bytes")} + ?4 <= ?7)
ON CONFLICT (day) DO UPDATE SET
  rows_written = quota.rows_written + ?2,
  images_count = quota.images_count + ?3,
  images_bytes = quota.images_bytes + ?4
WHERE quota.rows_written < ?5
  AND (?6 < 0 OR (quota.images_count < ?6 AND quota.images_bytes + ?4 <= ?7))`;

// "ok" when charged, "drop" when a cap is reached (nothing is charged then).
export async function chargeQuota(
  env: Env,
  rows: number,
  image?: { bytes: number },
  now = Date.now(),
): Promise<"ok" | "drop"> {
  const day = new Date(now).toISOString().slice(0, 10);
  const res = await env.DB.prepare(CHARGE)
    .bind(
      day,
      rows,
      image ? 1 : 0,
      image?.bytes ?? 0,
      image ? IMAGE_ROWS_STOP : CAPS.d1RowsWrittenSoft,
      image ? CAPS.imageObjects : -1,
      byteCap(env),
    )
    .run();
  return res.meta.changes === 1 ? "ok" : "drop";
}

// Undoes a charge whose write did not happen (an upload that lost the first-write race). Pass the
// `now` used for the charge, so the same day's row is corrected.
export async function refundQuota(
  env: Env,
  rows: number,
  image?: { bytes: number },
  now = Date.now(),
): Promise<void> {
  const day = new Date(now).toISOString().slice(0, 10);
  await env.DB.prepare(
    `UPDATE quota SET rows_written = MAX(0, rows_written - ?2),
       images_count = MAX(0, images_count - ?3), images_bytes = MAX(0, images_bytes - ?4)
     WHERE day = ?1`,
  )
    .bind(day, rows, image ? 1 : 0, image?.bytes ?? 0)
    .run();
}

type QuotaRow = { day: string; rows_written: number; images_count: number; images_bytes: number };

// One read of the newest row. Image totals are running totals copied forward; row writes count
// only for today. Throws on a D1 error so health can report storage.
export async function quotaLevel(env: Env, now = Date.now()): Promise<"ok" | "near" | "full"> {
  const row = await env.DB.prepare(
    "SELECT day, rows_written, images_count, images_bytes FROM quota ORDER BY day DESC LIMIT 1",
  ).first<QuotaRow>();
  if (!row) return "ok";
  const today = new Date(now).toISOString().slice(0, 10);
  const worst = Math.max(
    (row.day === today ? row.rows_written : 0) / CAPS.d1RowsWrittenSoft,
    row.images_count / CAPS.imageObjects,
    row.images_bytes / byteCap(env),
  );
  return worst >= 1 ? "full" : worst > 0.8 ? "near" : "ok";
}
