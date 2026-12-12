/* global window, document, location, Image */
// The page.evaluate bodies run in the browser, hence the globals above.
// Checks the set-down demos on docs/brand/examples/index.html against the
// motion rules in brand-guidelines.md section 6. Run: node docs/brand/tools/check-motion-demo.mjs
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';

const here = path.dirname(fileURLToPath(import.meta.url));
const url = pathToFileURL(path.join(here, '../examples/index.html')).href;
const FORMS = ['grain', 'chicken-thigh', 'tofu', 'eggs', 'avocado', 'cabbage-red', 'beans-black', 'broccoli'];
const FLOOR = 80 + 1.6; // food edge plus the allowed overhang, on the 200-unit bowl
const EXTRA = 1.15 * 1.04; // Extra portion at maximum jitter scale

const browser = await chromium.launch({ args: ['--mute-audio'] });
const page = await browser.newPage({ viewport: { width: 1280, height: 900 } });
const errors = [];
page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
page.on('pageerror', (e) => errors.push(String(e)));
await page.goto(url);
await page.waitForLoadState('load');

let failed = 0;
async function check(name, fn) {
  try {
    const problem = await fn();
    if (problem) throw new Error(problem);
    console.log('PASS', name);
  } catch (e) {
    failed++;
    console.log('FAIL', name, '-', e.message);
  }
}

// Timing of every animation belonging to one placed item, in ms from the pick.
const timingOf = (id) =>
  page.evaluate((id) => {
    const mine = document
      .getAnimations()
      .filter((a) => a.effect?.target?.closest?.(`[data-id="${id}"],[data-for="${id}"]`));
    return mine.map((a) => {
      const t = a.effect.getComputedTiming();
      return { id: a.id, start: t.delay, end: t.delay + t.activeDuration, easing: a.effect.getTiming().easing, state: a.playState };
    });
  }, id);

await check('every image loads', () =>
  page.evaluate(async () => {
    const srcs = [...document.querySelectorAll('img')].map((i) => i.currentSrc || i.src);
    for (const im of document.querySelectorAll('image')) srcs.push(new URL(im.getAttribute('href'), location.href).href);
    const bad = [];
    await Promise.all(
      [...new Set(srcs)].map(
        (src) =>
          new Promise((done) => {
            const i = new Image();
            i.onload = () => (i.naturalWidth ? done() : (bad.push(src), done()));
            i.onerror = () => (bad.push(src), done());
            i.src = src;
          }),
      ),
    );
    if (typeof window.__demo !== 'object') return 'window.__demo is missing';
    return bad.length ? `broken: ${bad.join(', ')}` : '';
  }),
);

await check('move and tail caps', async () => {
  for (const id of FORMS) {
    await page.evaluate((id) => {
      window.__demo.clear();
      if (id !== 'grain') window.__demo.place('grain');
      document.getAnimations().forEach((a) => a.effect.getComputedTiming().endTime !== Infinity && a.finish());
      window.__demo.place(id);
    }, id);
    const t = await timingOf(id);
    const move = t.filter((a) => a.id === 'move');
    const tail = t.filter((a) => a.id === 'tail');
    if (!move.length) return `${id}: no move animations`;
    const s = Math.min(...move.map((a) => a.start));
    const m = Math.max(...move.map((a) => a.end));
    if (m - s > 700) return `${id}: move ${Math.round(m - s)} ms > 700`;
    if (tail.length) {
      const e = Math.max(...tail.map((a) => a.end));
      if (e - m > 600) return `${id}: tail ${Math.round(e - m)} ms > 600`;
    }
    if (!move.some((a) => a.easing.startsWith('steps('))) return `${id}: no stepped drawing phase`;
  }
});

await check('rapid picks finish the earlier entrance', async () => {
  await page.evaluate(() => {
    window.__demo.clear();
    window.__demo.place('grain');
    document.getAnimations().forEach((a) => a.effect.getComputedTiming().endTime !== Infinity && a.finish());
    window.__demo.place('tofu');
  });
  await page.waitForTimeout(50);
  await page.evaluate(() => window.__demo.place('broccoli'));
  const t = await timingOf('tofu');
  const live = t.filter((a) => a.id !== 'reflow' && a.state !== 'finished');
  return live.length ? `${live.length} tofu animations still running` : '';
});

await check('plating stays inside the floor at Extra', () =>
  page.evaluate(
    ({ FLOOR, EXTRA }) => {
      for (let n = 1; n <= 6; n++)
        for (const s of window.__demo.spots(n)) {
          const reach = Math.hypot(s.x - 100, s.y - 100) + (s.size / 2) * EXTRA;
          if (reach > FLOOR) return `n=${n}: reaches ${reach.toFixed(1)} > ${FLOOR}`;
        }
      return '';
    },
    { FLOOR, EXTRA },
  ),
);

await check('reduced motion shows no effects', async () => {
  await page.check('#rm');
  await page.evaluate(() => {
    window.__demo.clear();
    window.__demo.place('grain');
    document.getAnimations().forEach((a) => a.effect.getComputedTiming().endTime !== Infinity && a.finish());
    window.__demo.place('eggs');
  });
  const t = await timingOf('eggs');
  const fx = await page.evaluate(() => document.querySelectorAll('#layer-fx path').length);
  await page.uncheck('#rm');
  if (fx) return `${fx} effect nodes on screen`;
  if (t.length !== 1 || t[0].end !== 150) return `expected one 150 ms fade, got ${JSON.stringify(t)}`;
});

await check('no horizontal scroll at 375', async () => {
  await page.setViewportSize({ width: 375, height: 800 });
  const [sw, cw] = await page.evaluate(() => [document.documentElement.scrollWidth, document.documentElement.clientWidth]);
  return sw === cw ? '' : `scrollWidth ${sw} > clientWidth ${cw}`;
});

await check('no console errors', () => (errors.length ? errors.join(' | ') : ''));

await browser.close();
console.log(failed ? `${failed} failed` : 'all passed');
process.exit(failed ? 1 : 0);
