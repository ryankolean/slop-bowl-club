// POST /api/events (C11): product events counted by day and name only, no per-user data.
// Check order keeps CPU-only work first: body shape, then the hourly limit, then the quota.
import { CAPS, EVENT_NAMES, type EventName } from "../../src/contracts/constants.ts";
import type { Env } from "../env.ts";
import { apiError } from "../headers.ts";
import { checkLimit } from "../limits.ts";
import { chargeQuota } from "../quota.ts";

const MAX_NAMES = 20;
// 20 of the longest name as JSON is well under 1 KB; anything bigger is not our client.
const MAX_BYTES = 2048;
const ALLOWED: ReadonlySet<string> = new Set(EVENT_NAMES.client);

const noContent = (): Response =>
  new Response(null, { status: 204, headers: { "cache-control": "no-store" } });

function parseNames(text: string): EventName[] | null {
  let body: unknown;
  try {
    body = JSON.parse(text);
  } catch {
    return null;
  }
  if (typeof body !== "object" || body === null || !("names" in body)) return null;
  const { names } = body;
  if (!Array.isArray(names) || names.length < 1 || names.length > MAX_NAMES) return null;
  if (!names.every((n): n is EventName => typeof n === "string" && ALLOWED.has(n))) return null;
  return names;
}

// Reads at most `max` bytes. A missing or lying Content-Length (chunked) must not let a client make
// the Worker buffer an unbounded body, so the stream is counted and cancelled past the cap.
async function readCapped(request: Request, max: number): Promise<string | null> {
  if (!request.body) return "";
  // Workers types the body as ReadableStream<any>; a request body is always bytes.
  const reader = (request.body as ReadableStream<Uint8Array>).getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  for (;;) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > max) {
      await reader.cancel();
      return null;
    }
    chunks.push(value);
  }
  const bytes = new Uint8Array(total);
  let at = 0;
  for (const c of chunks) {
    bytes.set(c, at);
    at += c.byteLength;
  }
  return new TextDecoder().decode(bytes);
}

export async function postEvents(request: Request, env: Env): Promise<Response> {
  const bad = () =>
    apiError(400, "bad_request", `Send { names } with 1 to ${MAX_NAMES} known events.`);
  if (Number(request.headers.get("content-length") ?? 0) > MAX_BYTES) return bad();
  const text = await readCapped(request, MAX_BYTES);
  if (text === null) return bad();
  const names = parseNames(text);
  if (!names) return bad();

  const ip = request.headers.get("cf-connecting-ip") ?? "";
  if (!(await checkLimit(env, ip, "events"))) {
    return apiError(429, "rate_limited", "Too many event batches, try later.");
  }

  const tally = new Map<EventName, number>();
  for (const n of names) tally.set(n, (tally.get(n) ?? 0) + 1);

  // Drop order (spec, Global caps): past the day's soft cap, events go first so image uploads,
  // publishes and ratings keep the headroom. A dropped batch still answers 204: analytics fail silently.
  const day = new Date().toISOString().slice(0, 10);
  const quota = await env.DB.prepare("SELECT rows_written FROM quota WHERE day = ?")
    .bind(day)
    .first<{ rows_written: number }>();
  if ((quota?.rows_written ?? 0) > CAPS.d1RowsWrittenSoft) return noContent();
  if ((await chargeQuota(env, tally.size)) === "drop") return noContent();

  const upsert = env.DB.prepare(
    "INSERT INTO events (day, name, count) VALUES (?, ?, ?) " +
      "ON CONFLICT (day, name) DO UPDATE SET count = count + excluded.count",
  );
  await env.DB.batch([...tally].map(([name, count]) => upsert.bind(day, name, count)));
  return noContent();
}
