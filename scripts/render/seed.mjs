// @ts-check
// Seeding (spec: "Archetype images are seeded"; C11 admin PUT /api/admin/img/:key): runs in the
// deploy job after `wrangler deploy`. It first waits until /api/health reports this build's
// ART_VERSION (so the new Worker, whose deny list uses that version, is the one answering), then
// writes each image. 5xx and network errors are retried. A 403 is retried on its own, slower
// budget: during a gradual rollout one health check can reach the new version while the next PUT
// still reaches the old one, whose seed keys carry the previous ART_VERSION. Any other 4xx fails
// the job. The admin
// key goes only into the request header, never into a log line or an error.

/** A stalled request counts as a network error, so the step fails in minutes, not at the job timeout. */
const TIMEOUT_MS = 15_000;

/** @param {number} ms */
const sleep = (ms) => new Promise((resolve) => setTimeout(resolve, ms));

/**
 * @typedef {object} SeedOptions
 * @property {string} origin the deployed site, such as https://example.com
 * @property {string} adminKey
 * @property {string} artVersion this build's ART_VERSION
 * @property {readonly { key: string; body: Uint8Array }[]} images
 * @property {typeof fetch} [fetch]
 * @property {(ms: number) => Promise<unknown>} [wait]
 * @property {(line: string) => void} [log]
 * @property {number} [healthTries] health polls, 5 s apart (default 24, two minutes)
 * @property {number} [putTries] attempts per image (default 4)
 * @property {number} [rolloutTries] attempts per image while it gets 403, 5 s apart (default 24, two minutes)
 */

/** @param {SeedOptions} o @returns {Promise<number>} the number of images written */
export async function seed(o) {
  const doFetch = o.fetch ?? globalThis.fetch;
  const wait = o.wait ?? sleep;
  const log = o.log ?? console.log;
  if (!o.origin) throw new Error("seed: SITE_ORIGIN is not set");
  if (!o.adminKey) throw new Error("seed: SBC_ADMIN_KEY is not set");
  const origin = o.origin.replace(/\/$/, "");

  const healthTries = o.healthTries ?? 24;
  let seen;
  for (let i = 0; ; i++) {
    try {
      const res = await doFetch(`${origin}/api/health`, {
        headers: { accept: "application/json" },
        signal: AbortSignal.timeout(TIMEOUT_MS),
      });
      /** @type {unknown} */
      const body = await res.json();
      const v =
        body && typeof body === "object" && "artVersion" in body ? body.artVersion : undefined;
      seen = typeof v === "string" ? v : `status ${String(res.status)}`;
    } catch (e) {
      seen = e instanceof Error ? e.message : "error";
    }
    if (seen === o.artVersion) break;
    if (i + 1 >= healthTries) {
      throw new Error(`seed: the site never served art version ${o.artVersion} (last: ${seen})`);
    }
    await wait(5000);
  }

  const putTries = o.putTries ?? 4;
  const rolloutTries = o.rolloutTries ?? 24;
  for (const img of o.images) {
    let forbidden = 0;
    for (let attempt = 1; ; attempt++) {
      let status = 0;
      let problem = "network error";
      try {
        const res = await doFetch(`${origin}/api/admin/img/${img.key}`, {
          method: "PUT",
          headers: { "x-admin-key": o.adminKey, "content-type": "image/jpeg" },
          body: img.body,
          signal: AbortSignal.timeout(TIMEOUT_MS),
        });
        status = res.status;
        problem = `HTTP ${String(status)}`;
      } catch (e) {
        if (e instanceof Error) problem = e.message;
      }
      if (status >= 200 && status < 300) break;
      if (status === 403) {
        if (++forbidden >= rolloutTries) throw new Error(`seed: ${img.key} failed with ${problem}`);
        log(`seed: ${img.key} ${problem}, waiting for the rollout`);
        await wait(5000);
        attempt--;
        continue;
      }
      // A 4xx (wrong key, a key off the deny list, too large) will not change on a retry.
      if ((status >= 400 && status < 500) || attempt >= putTries) {
        throw new Error(`seed: ${img.key} failed with ${problem}`);
      }
      log(`seed: ${img.key} ${problem}, retrying`);
      await wait(1000 * attempt);
    }
    log(`seed: ${img.key} (${String(img.body.byteLength)} bytes)`);
  }
  return o.images.length;
}
