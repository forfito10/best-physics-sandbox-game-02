// Collapse Lab — Playwright playtest + screenshots.
// Serves game/ on :8901 (already running via `node serve.ts --port 8901`),
// loads each staged shot, captures real-render screenshots, then plays the
// game for real: build a beam, drop a ball, detonate a bomb, switch
// challenges, and checks for console/page errors and network requests.
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { chromium } = require('/home/hatch/workspace/hsk/video/node_modules/playwright');

const BASE = 'http://localhost:8901';
const OUT = '/home/hatch/workspace/makefun/best-physics-sandbox-game-01';
const SHOTS = [
  { name: '1-start.jpg', query: '?shot=start&seed=1' },
  { name: '2-build.jpg', query: '?shot=build&seed=1' },
  { name: '3-collapse.jpg', query: '?shot=collapse&seed=1' },
  { name: '4-score.jpg', query: '?shot=score&seed=1' },
];

const results = [];
function check(name, ok, detail) {
  results.push({ name, ok: !!ok, detail: detail ?? '' });
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' — ' + detail : ''}`);
}

(async () => {
  const browser = await chromium.launch();
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 } });
  const errors = [];
  const requests = [];
  page.on('console', (m) => { if (m.type() === 'error') errors.push('console: ' + m.text()); });
  page.on('pageerror', (e) => errors.push('pageerror: ' + e.message));
  page.on('request', (r) => requests.push(r.url()));

  // ---- staged screenshots (real renders) ----
  for (const shot of SHOTS) {
    await page.goto(BASE + '/' + shot.query, { waitUntil: 'networkidle' });
    await page.waitForTimeout(900);
    const state = await page.evaluate(() => {
      const g = window.__collapseLab;
      if (!g) return { loaded: false };
      return {
        loaded: true,
        mode: g.world.mode,
        score: g.world.score,
        destruction: g.world.destruction,
        sticks: g.physics.sticks.length,
        circles: g.physics.circles.length,
        paused: g.world.paused,
      };
    });
    check(`shot ${shot.name} loads`, state.loaded, JSON.stringify(state));
    await page.screenshot({ path: `${OUT}/screenshots/${shot.name}`, type: 'jpeg', quality: 82 });
  }

  // ---- interactive playtest ----
  await page.goto(BASE + '/', { waitUntil: 'networkidle' });
  await page.waitForTimeout(800);
  const before = await page.evaluate(() => {
    const g = window.__collapseLab;
    return { sticks: g.physics.sticks.filter((s) => !s.broken).length, score: g.world.score, destruction: g.world.destruction };
  });

  // Build a beam: select Beam tool, drag across the canvas.
  await page.click('[data-tool="beam"]');
  const box = await page.locator('#game').boundingBox();
  const cx = box.x + box.width / 2;
  const cy = box.y + box.height / 2;
  await page.mouse.move(cx - 150, cy - 60);
  await page.mouse.down();
  await page.mouse.move(cx + 150, cy - 60, { steps: 12 });
  await page.mouse.up();
  await page.waitForTimeout(400);
  const afterBeam = await page.evaluate(() => {
    const g = window.__collapseLab;
    return { sticks: g.physics.sticks.filter((s) => !s.broken).length };
  });
  check('build a beam with mouse drag', afterBeam.sticks > before.sticks, `${before.sticks} -> ${afterBeam.sticks} sticks`);

  // Drop a ball.
  await page.click('[data-tool="ball"]');
  await page.mouse.click(cx, cy - 150);
  await page.waitForTimeout(400);
  const afterBall = await page.evaluate(() => window.__collapseLab.physics.circles.length);
  check('drop a ball', afterBall > 0, `${afterBall} circles`);

  // Detonate a bomb on the tower and watch destruction climb.
  await page.click('[data-tool="bomb"]');
  await page.mouse.click(cx - 200, cy + 80);
  await page.waitForTimeout(2500);
  const afterBomb = await page.evaluate(() => {
    const g = window.__collapseLab;
    return { score: g.world.score, destruction: g.world.destruction, broken: g.world.sticksBroken };
  });
  check('bomb raises destruction/score', afterBomb.destruction > 0 || afterBomb.score > before.score,
    `destruction ${afterBomb.destruction}%, score ${afterBomb.score}, broken ${afterBomb.broken}`);

  // Wrecking ball: spawn and drag.
  await page.click('#btn-wreck');
  await page.waitForTimeout(600);
  const wreck = await page.evaluate(() => !!window.__collapseLab.world.wreck);
  check('wrecking ball spawns', wreck);

  // Challenge switching.
  await page.click('[data-challenge="tower"]');
  await page.waitForTimeout(400);
  const mode = await page.evaluate(() => window.__collapseLab.world.mode);
  check('challenge switch to tower', mode === 'tower', mode);
  await page.click('[data-challenge="bridge"]');
  await page.waitForTimeout(400);
  const mode2 = await page.evaluate(() => window.__collapseLab.world.mode);
  check('challenge switch to bridge', mode2 === 'bridge', mode2);
  await page.click('[data-challenge="gem"]');
  await page.waitForTimeout(1500);
  const gem = await page.evaluate(() => {
    const g = window.__collapseLab;
    return { mode: g.world.mode, gem: !!g.world.gem, timeLeft: g.world.timeLeft };
  });
  check('gem challenge runs (meteors, timer)', gem.mode === 'gem' && gem.gem && gem.timeLeft < 20, JSON.stringify(gem));

  // Pause / clear.
  await page.click('#btn-pause');
  const paused = await page.evaluate(() => window.__collapseLab.world.paused);
  check('pause toggles', paused === true);
  await page.click('#btn-pause');
  await page.click('#btn-clear');
  await page.waitForTimeout(300);

  // No console/page errors, no network requests.
  check('no console/page errors', errors.length === 0, errors.slice(0, 3).join(' | '));
  const external = requests.filter((u) => !u.startsWith('http://localhost:8901') && !u.startsWith('data:'));
  check('no network requests (all local)', external.length === 0, external.slice(0, 3).join(', '));

  // Canvas actually renders (non-blank pixels).
  const pixels = await page.evaluate(() => {
    const c = document.getElementById('game');
    const ctx = c.getContext('2d');
    const d = ctx.getImageData(0, 0, c.width, c.height).data;
    let sum = 0;
    for (let i = 0; i + 2 < d.length; i += 401) sum += d[i] + d[i + 1] + d[i + 2];
    return sum;
  });
  check('canvas renders non-blank', pixels > 100000, `pixel sum ${pixels}`);

  await browser.close();

  // ---- phone layout ----
  const browser2 = await chromium.launch();
  const mob = await browser2.newPage({ viewport: { width: 390, height: 844 } });
  const mobErrors = [];
  mob.on('pageerror', (e) => mobErrors.push(e.message));
  await mob.goto(BASE + '/', { waitUntil: 'networkidle' });
  await mob.waitForTimeout(800);
  const overflow = await mob.evaluate(() => document.documentElement.scrollWidth - document.documentElement.clientWidth);
  check('phone 390px: no horizontal overflow', overflow <= 0, `overflow ${overflow}px`);
  check('phone: no page errors', mobErrors.length === 0, mobErrors.join(' | '));
  await browser2.close();

  const passed = results.filter((r) => r.ok).length;
  console.log(`\n${passed}/${results.length} checks passed`);
  if (passed !== results.length) process.exitCode = 1;
})().catch((e) => { console.error('playtest crashed:', e); process.exit(1); });
