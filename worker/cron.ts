// Daily cron (wrangler.jsonc triggers): rate-limit rows are kept 48 hours (spec, Retention).
const HOUR_MS = 3_600_000;
const KEEP_HOURS = 48;

export async function cleanLimits(db: D1Database, now: number): Promise<void> {
  const cutoff = Math.floor(now / HOUR_MS) - KEEP_HOURS;
  await db.prepare("DELETE FROM limits WHERE hour < ?1").bind(cutoff).run();
}
