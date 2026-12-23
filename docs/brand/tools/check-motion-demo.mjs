/* global window, document, location, Image */
// The page.evaluate bodies run in the browser, hence the globals above.
// Checks the set-down demos on docs/brand/examples/index.html against the
// motion rules in brand-guidelines.md section 6. Run: node docs/brand/tools/check-motion-demo.mjs
import { chromium } from 'playwright';
import { fileURLToPath, pathToFileURL } from 'node:url';
import path from 'node:path';
import { registerHooks } from 'node:module';
import { BOWL, CAMERA, MOTION_UNIT, RING } from '../../../src/art/types.ts';

// The site's geometry reaches the generated art manifest, whose image imports Node cannot load.
registerHooks({
  load: (url, context, next) =>
    /\.(webp|png|svg)(\?|$)/.test(url) ? { format: 'module', source: 'export default "";', shortCircuit: true } : next(url, context),
});
const site = await import('../../../src/art/geometry.ts');
const { pileScale, placePortion, spotLayout } = await import('../../../src/art/placement.ts');

const here = path.dirname(fileURLToPath(import.meta.url));
const url = pathToFileURL(path.join(here, '../examples/index.html')).href;
const FORMS = ['grain', 'chicken-thigh', 'tofu', 'eggs', 'avocado', 'cabbage-red', 'beans-black', 'broccoli'];
const EXTRA = 1.15 * 1.04; // Extra portion at maximum jitter scale
// Where each form's first drawing starts, in guide units from its resting point, with its base turn
// and scale (the guide's Durations table; src/motion/entrances). One topping sits at the middle, so
// a round one comes from the right.
const STARTS = {
  'chicken-thigh': { x: 0, y: -8, turn: 0, scale: 1.12 },
  avocado: { x: 0, y: -8, turn: -6, scale: 1 },
  'cabbage-red': { x: 0, y: -8, turn: 0, scale: 1.08 },
  'beans-black': { x: 20, y: 0, turn: -10, scale: 1 },
  broccoli: { x: 0, y: 0, turn: 0, scale: 0.01 },
};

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
      .filter((a) => a.effect?.target?.closest?.(`#bowl [data-id="${id}"]`));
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

await check('spots are the site\'s', async () => {
  for (let n = 1; n <= RING.radius.length; n++) {
    const got = await page.evaluate((n) => window.__demo.spots(n), n);
    for (const [i, s] of got.entries()) {
      const t = ((180 + i * 360) / n) * (Math.PI / 180);
      const x = RING.cx + RING.radius[n - 1] * Math.sin(t);
      const y = RING.cy - CAMERA.tilt * RING.radius[n - 1] * Math.cos(t);
      if (Math.hypot(s.x - x, s.y - y) > 0.02 || s.size !== RING.size[n - 1]) return `n=${n} spot ${i}: ${JSON.stringify(s)}`;
    }
  }
});

// The page copies these numbers by hand, so a change on the site must fail here until it is copied.
const PORTIONS = ['light', 'regular', 'extra'];
const near = (a, b) => Object.keys(b).every((k) => Math.abs(a[k] - b[k]) <= 0.01);

await check('rim, food and shadow numbers are the site\'s', async () => {
  const { copied, rest, strip } = await page.evaluate(() => {
    const { copied, restShadow, frontStrip } = window.__demo;
    return { copied, rest: restShadow(400), strip: frontStrip(400) };
  });
  const { rx, ry } = site.VECTOR_BOWL.rim;
  if (!near(copied.rim, { cx: BOWL.cx, ...BOWL.rim })) return `rim ${JSON.stringify(copied.rim)}`;
  if (!near(copied.lip, { rx, ry })) return `lip ${JSON.stringify(copied.lip)}`;
  if (!near(copied.food, site.SURFACE_BOX)) return `food box ${JSON.stringify(copied.food)}`;
  if (copied.foodClip !== site.foodClipPath()) return `food clip ${copied.foodClip}`;
  if (copied.line !== site.CONTACT_SHADOW_FILL) return `shadow color ${copied.line}`;
  if (!near(rest, site.restShadow(400))) return `contact shadow ${JSON.stringify(rest)}`;
  if (strip !== site.frontStrip(400)) return `front strip ${strip}`;
  for (const p of PORTIONS) {
    if (copied.scale[p] !== pileScale(p)) return `${p} scale ${copied.scale[p]}`;
    if (copied.shade[p] !== site.contactOpacity(p)) return `${p} shadow opacity ${copied.shade[p]}`;
  }
});

await check('table shadow and bowl are drawn where the site\'s are', async () => {
  const [shadow, image] = await page.evaluate(() =>
    ['ellipse', 'image'].map((tag) => {
      const node = document.querySelector(`#bowl > ${tag}`);
      return Object.fromEntries([...node.attributes].map((a) => [a.name, a.value]));
    }),
  );
  const { x, w, foot } = BOWL.image;
  if (!near(shadow, { ...BOWL.shadow, opacity: site.TABLE_SHADOW_OPACITY })) return `shadow ${JSON.stringify(shadow)}`;
  if (!near(image, { x, width: w }) || Math.abs(Number(image.y) + Number(image.height) - foot) > 0.02) return `bowl ${JSON.stringify(image)}`;
});

await check('each portion\'s jitter is the site\'s', async () => {
  for (let n = 1; n <= RING.radius.length; n++)
    for (const spot of spotLayout(n))
      for (const id of FORMS.slice(1)) {
        const got = await page.evaluate(({ id, spot }) => window.__demo.placed(id, spot), { id, spot });
        const want = placePortion({ itemId: id, spot });
        if (!near(got, { x: want.x, y: want.y, rot: want.rot, size: want.size })) return `${id} in spot ${spot.index} of ${n}: ${JSON.stringify(got)}, not ${JSON.stringify(want)}`;
      }
});

await check('every foot stays inside the lip at Extra', async () => {
  const { cx, rim } = BOWL;
  for (let n = 1; n <= RING.radius.length; n++) {
    const feet = await page.evaluate(
      ({ n, EXTRA }) => window.__demo.spots(n).map((s) => ({ ...s, foot: window.__demo.restShadow(s.size * EXTRA) })),
      { n, EXTRA },
    );
    for (const { x, y, foot } of feet)
      for (let d = 0; d < 360; d += 5) {
        const px = x + foot.cx + foot.rx * Math.cos((d * Math.PI) / 180);
        const py = y + foot.cy + foot.ry * Math.sin((d * Math.PI) / 180);
        const reach = Math.hypot((px - cx) / rim.rx, (py - rim.cy) / rim.ry);
        if (reach > 1) return `n=${n}: a contact shadow reaches ${reach.toFixed(2)} of the rim`;
      }
  }
});

await check('set-downs start where the site\'s do', async () => {
  for (const [id, want] of Object.entries(STARTS)) {
    const first = await page.evaluate((id) => {
      window.__demo.clear();
      window.__demo.place(id);
      return document
        .getAnimations()
        .filter((a) => a.id === 'move' && a.effect.target.closest(`#bowl [data-id="${id}"]`))
        .sort((a, b) => a.effect.getTiming().delay - b.effect.getTiming().delay)
        .map((a) => a.effect.getKeyframes()[0].transform)[0];
    }, id);
    const [x, y, turn, scale] = first.match(/-?[\d.]+/g).map(Number);
    const off = [Math.abs(x - want.x * MOTION_UNIT) > 0.1, Math.abs(y - want.y * MOTION_UNIT) > 0.1, Math.abs(turn - want.turn) > 4, Math.abs(scale - want.scale) > 0.001];
    if (off.some(Boolean)) return `${id}: starts at ${first}`;
  }
});

// What each drawing of a stepped effect shows, as [u above its start, opacity], from the curves in
// src/motion/effects.ts. Each is held for an equal share of the effect.
const curve = (p) => 1 - (1 - p) ** 2; // power1.out
const DRAWINGS = {
  puff: { ms: 300, show: [0.5, 1].map((p) => [6 * curve(p), 0.95 * (1 - curve(p))]) },
  // Rises on the first two drawings, fades (power1.in) on the last two.
  wisp: { ms: 500, show: [...[0.5, 1].map((p) => [10 * curve(p), 0.75 * curve(p)]), ...[0.5, 1].map((p) => [10, 0.75 * (1 - p ** 2)])] },
};

for (const [name, { ms, show }] of Object.entries(DRAWINGS))
  await check(`${name} drawings are the site's`, async () => {
    const got = await page.evaluate(({ name, ms, n }) => {
      window.__demo.clear();
      if (name === 'puff') window.__demo.place('grain');
      else document.querySelector('[data-play="full"]').click();
      const nodes = document.querySelectorAll(name === 'puff' ? '#bowl [data-fx="puff"] > g > g' : '#full-fx > g > path');
      return [...nodes].map((node) => {
        const [a] = node.getAnimations();
        const { delay, duration } = a.effect.getTiming();
        a.onfinish = null; // it removes the node
        a.pause();
        const at = (t) => {
          a.currentTime = delay + t;
          const c = window.getComputedStyle(node);
          return [-new window.DOMMatrix(c.transform).f, Number(c.opacity)];
        };
        // Just after each drawing appears, and just before the next.
        return { duration, seen: Array.from({ length: n }, (_, k) => [at((k * ms) / n + 1), at(((k + 1) * ms) / n - 1)]) };
      });
    }, { name, ms, n: show.length });
    if (!got.length) return 'nothing was drawn';
    for (const { duration, seen } of got) {
      if (duration !== ms) return `lasts ${duration} ms, not ${ms}`;
      for (const [k, both] of seen.entries())
        for (const [up, opacity] of both)
          if (Math.abs(up - show[k][0]) > 0.01 || Math.abs(opacity - show[k][1]) > 0.001)
            return `drawing ${k + 1} is ${up} u up at opacity ${opacity}, not ${show[k].join(' u at ')}`;
    }
  });

await check('reduced motion shows no effects', async () => {
  await page.check('#rm');
  await page.evaluate(() => {
    window.__demo.clear();
    window.__demo.place('grain');
    document.getAnimations().forEach((a) => a.effect.getComputedTiming().endTime !== Infinity && a.finish());
    window.__demo.place('eggs');
  });
  const t = await timingOf('eggs');
  const fx = await page.evaluate(() => document.querySelectorAll('#bowl [data-fx]').length);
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
