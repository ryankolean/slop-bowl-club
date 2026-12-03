// Admin GET /api/stats (C11): today's event counts and quota usage, for curl. Fails closed.
import type { Stats } from "../../src/contracts/api.ts";
import { CAPS, EVENT_NAMES, type EventName } from "../../src/contracts/constants.ts";
import type { Env } from "../env.ts";
import { apiError, json } from "../headers.ts";
import { checkAdmin } from "./admin-img.ts";

type QuotaRow = { day: string; rows_written: number; images_count: number; images_bytes: number };

export async function getStats(request: Request, env: Env): Promise<Response> {
  const admin = await checkAdmin(request, env);
  if (admin === "unset") return apiError(503, "internal", "Admin key is not configured.");
  if (admin === "unauthorized") return apiError(401, "unauthorized", "Missing or wrong admin key.");

  const day = new Date().toISOString().slice(0, 10);
  const [events, quota] = await env.DB.batch([
    env.DB.prepare("SELECT name, count FROM events WHERE day = ?").bind(day),
    // Image totals are running totals copied forward, so the newest row holds them.
    env.DB.prepare(
      "SELECT day, rows_written, images_count, images_bytes FROM quota ORDER BY day DESC LIMIT 1",
    ),
  ]);

  const counts = Object.fromEntries(EVENT_NAMES.client.map((n) => [n, 0])) as Record<
    EventName,
    number
  >;
  for (const row of (events?.results ?? []) as { name: string; count: number }[]) {
    if (row.name in counts) counts[row.name as EventName] = row.count;
  }
  const latest = (quota?.results ?? [])[0] as QuotaRow | undefined;
  const body: Stats = {
    day,
    events: counts,
    rowsWritten: latest?.day === day ? latest.rows_written : 0,
    images: { count: latest?.images_count ?? 0, bytes: latest?.images_bytes ?? 0 },
    caps: CAPS,
  };
  return json(body);
}
