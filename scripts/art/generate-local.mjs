#!/usr/bin/env node
// Generates the painted art originals locally with FLUX.1-schnell q4 (mflux) on the owner's Mac.
// Brand guide section 7: Generator setup, Prompt template, Run plan. Unattended overnight job.
//
//   node scripts/art/generate-local.mjs --dry-run            print every prompt with its counts
//   node scripts/art/generate-local.mjs                      Run 1: every asset, its own seeds
//   node scripts/art/generate-local.mjs --seed 2 --only a,b  reroll a and b on seed 2
//
// Options: --out DIR (default ~/slop-bowl-art/run), --timeout-min N per image (default 15).
// Originals go to <out>/<id>/seed-<n>.png with mflux's seed-<n>.metadata.json, outside the repo.
// Existing outputs are skipped, so rerunning after a crash resumes. Stop a run between images
// with `touch <out>/STOP` (deleted at the next start). Log: <out>/run.log, per image timings in
// <out>/times.jsonl, the last run's outcome in <out>/last-run.json.
import { spawn, spawnSync } from "node:child_process";
import {
  appendFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  statfsSync,
  writeFileSync,
} from "node:fs";
import { homedir } from "node:os";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";

const HERE = dirname(fileURLToPath(import.meta.url));
const MFLUX = join(homedir(), ".local/bin/mflux-generate");
const MFLUX_PY = join(homedir(), ".local/share/uv/tools/mflux/bin/python");
// One 768 px image peaks near the M1 Pro's 16 GB; two at once would swap for hours.
const MIN_FREE_BYTES = 2 * 1024 ** 3;
const RETRY_DELAY_MS = 30_000;

function parseArgs(argv) {
  const opts = {
    dryRun: false,
    only: null,
    seed: null,
    out: join(homedir(), "slop-bowl-art/run"),
    timeoutMin: 15,
  };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    const next = () => {
      const v = argv[++i];
      if (v === undefined) fail(`${a} needs a value`);
      return v;
    };
    if (a === "--dry-run") opts.dryRun = true;
    else if (a === "--only")
      opts.only = next()
        .split(",")
        .map((s) => s.trim())
        .filter(Boolean);
    else if (a === "--seed") opts.seed = Number(next());
    else if (a === "--out") opts.out = next().replace(/^~(?=\/|$)/, homedir());
    else if (a === "--timeout-min") opts.timeoutMin = Number(next());
    else fail(`unknown option ${a}`);
  }
  if (opts.only?.length === 0) fail("--only needs at least one id");
  if (opts.seed !== null && !(Number.isInteger(opts.seed) && opts.seed >= 0))
    fail("--seed must be a whole number");
  if (!(opts.timeoutMin > 0)) fail("--timeout-min must be positive");
  return opts;
}

function fail(msg) {
  console.error(`generate-local: ${msg}`);
  process.exit(2);
}

function loadJobs(cfg, opts) {
  const ids = new Set(cfg.items.map((it) => it.id));
  const unknown = (opts.only ?? []).filter((id) => !ids.has(id));
  if (unknown.length) fail(`unknown id(s): ${unknown.join(", ")}`);
  const items = opts.only ? cfg.items.filter((it) => opts.only.includes(it.id)) : cfg.items;
  return items.flatMap((item) =>
    (opts.seed !== null ? [opts.seed] : item.seeds).map((seed) => ({
      item,
      seed,
      prompt: `${item.framing} ${cfg.style}`,
      dest: join(opts.out, item.id, `seed-${seed}.png`),
    })),
  );
}

function dryRun(cfg, jobs) {
  // Live count with the real T5 tokenizer, so a hand edit to prompts.json cannot hide a truncation.
  let live = null;
  if (existsSync(MFLUX_PY)) {
    const r = spawnSync(MFLUX_PY, ["-I", join(HERE, "count-tokens.py"), "--json"], {
      encoding: "utf8",
    });
    if (r.stderr) process.stderr.write(r.stderr);
    if (r.status !== 0) process.exitCode = 1;
    live = JSON.parse(r.stdout || "{}");
  } else {
    console.warn(`generate-local: ${MFLUX_PY} not found, showing recorded counts only`);
  }
  for (const job of jobs) {
    const { item } = job;
    const tokens = live?.[item.id] ?? item.t5Tokens;
    const done = existsSync(job.dest) ? " (exists, skip)" : "";
    console.log(
      `\n[${item.id}] ${item.kind} ${item.size}px seed ${job.seed}  words ${item.words}  T5 ${tokens}/${cfg.maxT5Tokens}${done}`,
    );
    console.log(job.prompt);
  }
  const todo = jobs.filter((j) => !existsSync(j.dest)).length;
  console.log(
    `\n${jobs.length} images (${new Set(jobs.map((j) => j.item.id)).size} prompts), ${todo} to generate, about ${Math.round((todo * 2) / 6) / 10} to ${Math.round((todo * 4) / 6) / 10} h at 2 to 4 min each`,
  );
}

function runOne(job, opts, log, state) {
  const dir = dirname(job.dest);
  mkdirSync(dir, { recursive: true });
  // mflux writes the PNG and its sidecar at the end; a partial name keeps a killed run from
  // leaving a file the resume check would take for a finished image.
  const partial = join(dir, `.seed-${job.seed}.partial.png`);
  for (const f of [partial, partial.replace(/\.png$/, ".metadata.json")])
    rmSync(f, { force: true });
  const args = [
    "--model",
    "mflux-community/flux-1-schnell-mflux-q4",
    "--base-model",
    "schnell",
    "--steps",
    "4",
    "--seed",
    String(job.seed),
    "--width",
    String(job.item.size),
    "--height",
    String(job.item.size),
    "--metadata",
    "--prompt",
    job.prompt,
    "--output",
    partial,
  ];
  return new Promise((resolve) => {
    const t0 = Date.now();
    const child = spawn(MFLUX, args, {
      stdio: ["ignore", "pipe", "pipe"],
      env: { ...process.env, HF_HUB_OFFLINE: "1", TRANSFORMERS_OFFLINE: "1" },
    });
    state.child = child;
    let tail = "";
    const keep = (b) => {
      tail = (tail + b.toString()).slice(-2000);
    };
    child.stdout.on("data", keep);
    child.stderr.on("data", keep);
    const timer = setTimeout(() => {
      log(`${job.item.id} seed ${job.seed}: timed out after ${opts.timeoutMin} min, killing`);
      child.kill("SIGKILL");
    }, opts.timeoutMin * 60_000);
    child.on("error", (err) => {
      tail += `\n${err.message}`;
    });
    child.on("close", (code, signal) => {
      clearTimeout(timer);
      state.child = null;
      const seconds = Math.round((Date.now() - t0) / 10) / 100;
      const ok = code === 0 && existsSync(partial);
      if (ok) {
        const sidecar = partial.replace(/\.png$/, ".metadata.json");
        if (existsSync(sidecar)) renameSync(sidecar, job.dest.replace(/\.png$/, ".metadata.json"));
        renameSync(partial, job.dest);
      }
      resolve({
        ok,
        seconds,
        detail: ok
          ? ""
          : `exit ${code ?? signal}: ${tail.trim().split("\n").slice(-3).join(" | ")}`,
      });
    });
  });
}

async function main() {
  const opts = parseArgs(process.argv.slice(2));
  const cfg = JSON.parse(readFileSync(join(HERE, "prompts.json"), "utf8"));
  const jobs = loadJobs(cfg, opts);
  if (opts.dryRun) return dryRun(cfg, jobs);

  if (!existsSync(MFLUX)) fail(`${MFLUX} not found; install mflux first`);
  mkdirSync(opts.out, { recursive: true });
  const { bavail, bsize } = statfsSync(opts.out);
  if (bavail * bsize < MIN_FREE_BYTES) fail(`less than 2 GB free under ${opts.out}`);

  const lock = join(opts.out, ".lock");
  if (existsSync(lock)) {
    const pid = Number(readFileSync(lock, "utf8"));
    let alive = false;
    try {
      process.kill(pid, 0);
      alive = true;
    } catch {
      // ESRCH: the run that held the lock is gone, so the lock is stale.
    }
    if (alive) fail(`another run (pid ${pid}) holds ${lock}`);
  }
  writeFileSync(lock, String(process.pid));
  rmSync(join(opts.out, "STOP"), { force: true });

  const logFile = join(opts.out, "run.log");
  const log = (msg) => {
    const line = `${new Date().toISOString()} ${msg}`;
    console.log(line);
    appendFileSync(logFile, `${line}\n`);
  };

  // Keep the Mac awake for exactly as long as this process lives.
  const awake = spawn("caffeinate", ["-i", "-w", String(process.pid)], {
    stdio: "ignore",
    detached: true,
  });
  awake.on("error", () => log("warning: caffeinate unavailable, the Mac may sleep"));
  awake.unref();

  const started = new Date();
  const state = { child: null, stopped: null };
  const results = { generated: [], skipped: 0, failed: [] };
  const finish = (outcome) => {
    const summary = {
      start: started.toISOString(),
      end: new Date().toISOString(),
      minutes: Math.round((Date.now() - started) / 600) / 100,
      outcome,
      planned: jobs.length,
      generated: results.generated.length,
      skipped: results.skipped,
      failed: results.failed,
      avgSeconds: results.generated.length
        ? Math.round(
            results.generated.reduce((s, r) => s + r.seconds, 0) / results.generated.length,
          )
        : null,
      args: process.argv.slice(2),
    };
    writeFileSync(join(opts.out, "last-run.json"), `${JSON.stringify(summary, null, 2)}\n`);
    log(
      `end ${outcome}: ${summary.generated} generated, ${summary.skipped} skipped, ${summary.failed.length} failed, ${summary.minutes} min, avg ${summary.avgSeconds ?? "-"} s`,
    );
    for (const f of results.failed) log(`  failed ${f.id} seed ${f.seed}: ${f.detail}`);
    spawnSync("osascript", [
      "-e",
      `display notification "${outcome}: ${summary.generated} ok, ${summary.failed.length} failed" with title "Slop Bowl art run"`,
    ]);
    rmSync(lock, { force: true });
    return summary;
  };
  for (const sig of ["SIGINT", "SIGTERM", "SIGHUP"]) {
    process.on(sig, () => {
      state.stopped = sig;
      state.child?.kill("SIGKILL");
    });
  }

  log(
    `start: ${jobs.length} images, out ${opts.out}, args ${JSON.stringify(process.argv.slice(2))}`,
  );
  for (const job of jobs) {
    if (state.stopped) break;
    if (existsSync(join(opts.out, "STOP"))) {
      state.stopped = "STOP file";
      break;
    }
    if (existsSync(job.dest)) {
      results.skipped++;
      continue;
    }
    let res = await runOne(job, opts, log, state);
    // One retry covers a transient MLX memory failure; a second failure is real.
    if (!res.ok && !state.stopped) {
      log(
        `${job.item.id} seed ${job.seed}: failed (${res.detail}), retrying once in ${RETRY_DELAY_MS / 1000} s`,
      );
      await new Promise((r) => setTimeout(r, RETRY_DELAY_MS));
      if (!state.stopped) res = await runOne(job, opts, log, state);
    }
    appendFileSync(
      join(opts.out, "times.jsonl"),
      `${JSON.stringify({ at: new Date().toISOString(), id: job.item.id, seed: job.seed, size: job.item.size, seconds: res.seconds, ok: res.ok })}\n`,
    );
    if (res.ok) {
      results.generated.push({ id: job.item.id, seed: job.seed, seconds: res.seconds });
      log(`${job.item.id} seed ${job.seed}: ${res.seconds} s`);
    } else if (!state.stopped) {
      results.failed.push({ id: job.item.id, seed: job.seed, detail: res.detail });
      log(`${job.item.id} seed ${job.seed}: FAILED ${res.detail}`);
    }
  }
  const outcome = state.stopped
    ? `stopped (${state.stopped})`
    : results.failed.length
      ? "failed"
      : "ok";
  finish(outcome);
  if (state.stopped) process.exitCode = 130;
  else if (results.failed.length) {
    console.error(
      `generate-local: ${results.failed.length} image(s) failed; rerun the same command to retry them`,
    );
    process.exitCode = 1;
  }
}

main().catch((err) => {
  console.error(`generate-local: ${err.stack ?? err}`);
  process.exitCode = 1;
});
