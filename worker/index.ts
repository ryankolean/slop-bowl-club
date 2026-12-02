// Health stub. T12 defines the full Env contract and T31 the real routing.
interface Env {
  ASSETS: Fetcher;
}

const json = (body: unknown, status = 200): Response =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store" },
  });

export default {
  fetch(request, env): Promise<Response> | Response {
    const { pathname } = new URL(request.url);
    if (pathname === "/api/health") {
      return request.method === "GET" || request.method === "HEAD"
        ? json({ ok: true })
        : json({ error: { code: "bad_request", message: "Use GET." } }, 405);
    }
    if (pathname.startsWith("/api/")) {
      return json({ error: { code: "bad_request", message: "Unknown endpoint." } }, 404);
    }
    return env.ASSETS.fetch(request);
  },
} satisfies ExportedHandler<Env>;
