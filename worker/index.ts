// Worker entry: routes requests (worker/router.ts) and runs the daily limits cleanup. Every
// response carries the spec's security headers.
import { cleanLimits } from "./cron.ts";
import type { Env } from "./env.ts";
import { apiError, withSecurityHeaders } from "./headers.ts";
import { route } from "./router.ts";

export default {
  async fetch(request, env, ctx): Promise<Response> {
    let res: Response;
    try {
      res = await route(request, env, ctx);
    } catch (err) {
      console.error("worker error", err);
      res = apiError(500, "internal", "Something went wrong.");
    }
    return withSecurityHeaders(res);
  },

  scheduled(controller, env, ctx): Promise<void> {
    const done = cleanLimits(env.DB, controller.scheduledTime);
    ctx.waitUntil(done);
    return done;
  },
} satisfies ExportedHandler<Env>;
